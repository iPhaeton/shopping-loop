#!/usr/bin/env node
/**
 * The paid smoke of the `chat` function (`ai/tasks/36-ai-chat/description-step-1.md`, verification
 * 4): signs in a throwaway account, makes the list "Weekend", sends three messages as one
 * conversation, and prints what the spec asks to record — the rows, each turn's cost from
 * `ai_usage`, each model call's cache reads, the time to the first `text` event.
 *
 * It costs real money (well under 10 ¢ a run). Only the owner runs it, on their own go-ahead, in
 * their own terminal; an agent never does. Against the local stack only, started with the key:
 *
 *   npx supabase stop
 *   read -rs 'CHAT_ANTHROPIC_API_KEY?Anthropic key: '; echo
 *   CHAT_ANTHROPIC_API_KEY=$CHAT_ANTHROPIC_API_KEY npx supabase start
 *   unset CHAT_ANTHROPIC_API_KEY
 *   node scripts/chat-smoke.mjs
 *   npx supabase stop && npx supabase start      the key leaves the container only on this restart
 *
 * The key is the assistant workspace's, never in `.env` or any file; `CHAT_PROVIDER` stays unset.
 * Nothing is sent unless the running function has the key and the Anthropic provider. Addresses and
 * keys come from `npx supabase status`. It never prints a token or the key.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = 'supabase_edge_runtime_shopping-list';
const LIST = 'Weekend';
const MESSAGES = [`add milk and eggs to ${LIST}`, `co mam na liście ${LIST}?`, 'отметь молоко как купленное'];

const sh = (command, args) =>
  execFileSync(command, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const runtimeEnv = (name) => {
  try {
    return sh('docker', ['exec', RUNTIME, 'printenv', name]).trim() || null;
  } catch {
    return null;
  }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const usd = (micros) => `$${(micros / 1e6).toFixed(4)}`;
const stop = (why) => {
  console.error(`\nSTOPPED: ${why}`);
  process.exit(1);
};

// 1. The stack, and the guard: nothing is sent unless the function would really call Anthropic.
let status;
try {
  status = Object.fromEntries(
    sh('npx', ['supabase', 'status', '-o', 'env'])
      .split('\n')
      .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map((match) => [match[1], match[2]])
  );
} catch {
  stop('the local stack is not running: `npx supabase start` first.');
}
const API = status.API_URL;
const MAIL = status.MAILPIT_URL ?? status.INBUCKET_URL;
const ANON = status.ANON_KEY;
const SERVICE = status.SERVICE_ROLE_KEY;

const provider = runtimeEnv('CHAT_PROVIDER');
if (provider && provider !== 'anthropic') {
  stop(`the stack runs with CHAT_PROVIDER=${provider}. Restart it with CHAT_PROVIDER unset.`);
}
if (!runtimeEnv('CHAT_ANTHROPIC_API_KEY')) {
  stop('the stack has no CHAT_ANTHROPIC_API_KEY. Restart it with the key in the shell.');
}
console.log('Settings in the running function:');
console.log(`  provider  anthropic`);
console.log(`  model     ${runtimeEnv('CHAT_MODEL') ?? 'claude-sonnet-5-5 (default)'}`);
console.log(`  effort    ${runtimeEnv('CHAT_EFFORT') ?? 'low (default)'}`);
console.log(`  limit     ${runtimeEnv('CHAT_DAILY_LIMIT_USD') ?? '0.25 (default)'} USD a day`);
console.log('  key       set (not shown)');

// 2. A throwaway account, signed in through the code Mailpit catches, with the assistant turned on.
const email = `chat-paid-${Date.now().toString(36)}@example.com`;
const anonHeaders = { apikey: ANON, 'Content-Type': 'application/json' };

async function signIn() {
  const otp = await fetch(`${API}/auth/v1/otp`, {
    method: 'POST',
    headers: anonHeaders,
    body: JSON.stringify({ email, create_user: true }),
  });
  if (!otp.ok) stop(`sign-in code request failed: ${otp.status} ${await otp.text()}`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const search = `${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`;
    const { messages = [] } = await (await fetch(search)).json();
    if (messages.length) {
      const message = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
      const code = (message.Text || message.HTML).match(/\b(\d{6})\b/)[1];
      const verify = await fetch(`${API}/auth/v1/verify`, {
        method: 'POST',
        headers: anonHeaders,
        body: JSON.stringify({ type: 'email', email, token: code }),
      });
      const session = await verify.json();
      if (!verify.ok) stop(`sign-in failed: ${verify.status}`);
      return { token: session.access_token, id: session.user.id };
    }
    await sleep(500);
  }
  stop(`no sign-in code reached Mailpit for ${email}`);
}

const user = await signIn();
const userHeaders = { ...anonHeaders, Authorization: `Bearer ${user.token}` };
const serviceHeaders = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };

const consent = await fetch(`${API}/auth/v1/user`, {
  method: 'PUT',
  headers: userHeaders,
  body: JSON.stringify({ data: { ai_chat_consent: { version: 1, at: new Date().toISOString() } } }),
});
if (!consent.ok) stop(`turning the assistant on failed: ${consent.status}`);

const listId = randomUUID();
const created = await fetch(`${API}/rest/v1/lists`, {
  method: 'POST',
  headers: { ...userHeaders, Prefer: 'return=minimal' },
  body: JSON.stringify({ id: listId, name: LIST }),
});
if (!created.ok) stop(`creating the list failed: ${created.status} ${await created.text()}`);
console.log(`\nAccount ${email}, list "${LIST}" (${listId})`);

// 3. Three turns, one conversation, each answer streamed and timed.
async function usageRows() {
  const response = await fetch(`${API}/rest/v1/ai_usage?user_id=eq.${user.id}&select=*`, {
    headers: serviceHeaders,
  });
  if (!response.ok) stop(`reading ai_usage failed: ${response.status}`);
  return response.json();
}
const spentMicros = async () => (await usageRows()).reduce((sum, row) => sum + Number(row.cost_micros), 0);

async function turn(text, conversation) {
  const before = await spentMicros();
  const started = performance.now();
  const response = await fetch(`${API}/functions/v1/chat`, {
    method: 'POST',
    headers: userHeaders,
    body: JSON.stringify({
      v: 1,
      conversation,
      input: { type: 'message', text },
      context: {
        locale: 'en',
        timeZone: 'Europe/Warsaw',
        now: new Date().toISOString(),
        screen: 'Lists',
        openList: null,
        theme: 'auto',
        listSort: { az: null, date: 'asc' },
        itemSort: null,
      },
    }),
  });
  if (!(response.headers.get('content-type') ?? '').startsWith('text/event-stream')) {
    stop(`the function refused before streaming: ${response.status} ${await response.text()}`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const result = { firstTextMs: null, reply: '', tools: [], errors: [], done: null };
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    for (let cut; (cut = buffer.indexOf('\n\n')) !== -1; ) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const event = block.match(/^event: (.*)$/m)?.[1];
      if (!event) continue; // `: ping`
      const data = JSON.parse(block.match(/^data: (.*)$/m)[1]);
      if (event === 'text') {
        result.firstTextMs ??= Math.round(performance.now() - started);
        result.reply += data.delta;
      } else if (event === 'status') result.tools.push(data.tool);
      else if (event === 'error') result.errors.push(`${data.code}: ${data.message}`);
      else if (event === 'done') result.done = data;
    }
  }
  result.totalMs = Math.round(performance.now() - started);
  result.costMicros = (await spentMicros()) - before;
  return result;
}

const since = new Date(Date.now() - 1000).toISOString();
let conversation = null;
let total = 0;
for (const [index, text] of MESSAGES.entries()) {
  console.log(`\n--- Turn ${index + 1}: ${text}`);
  const result = await turn(text, conversation);
  total += result.costMicros;
  console.log(`tools called:     ${result.tools.join(', ') || 'none'}`);
  console.log(`first text after: ${result.firstTextMs ?? '-'} ms (whole turn ${result.totalMs} ms)`);
  console.log(`turn cost:        ${usd(result.costMicros)} (from ai_usage)`);
  console.log(`wrote:            ${result.done?.wrote}`);
  if (result.errors.length) console.log(`errors:           ${result.errors.join(' | ')}`);
  console.log(`reply:\n${result.reply}`);
  if (!result.done) stop('the stream ended without `done`');
  conversation = result.done.conversation;
}

// 4. What the spec asks to record: the rows, the usage row, each call's cache reads, the total.
const items = await (
  await fetch(
    `${API}/rest/v1/items?list_id=eq.${listId}&select=title,done_at,deleted_at&order=created_at.asc`,
    { headers: userHeaders }
  )
).json();
console.log(`\n=== Items in "${LIST}"`);
for (const item of items) {
  console.log(`  ${item.title}  done=${item.done_at ? 'yes' : 'no'}  deleted=${item.deleted_at ? 'yes' : 'no'}`);
}

console.log('\n=== ai_usage');
for (const row of await usageRows()) {
  const { user_id, ...rest } = row;
  console.log(`  ${JSON.stringify(rest)}`);
}

console.log('\n=== Function log (one line per model call, one per turn)');
const logs = spawnSync('docker', ['logs', '--since', since, RUNTIME], { encoding: 'utf8' });
for (const line of `${logs.stdout}\n${logs.stderr}`.split('\n')) {
  if (/chat (call|turn|usage|tool)/.test(line)) console.log(`  ${line.trim()}`);
}

console.log(`\n=== Total: ${usd(total)} — expected well under $0.10`);
