#!/usr/bin/env node
/**
 * The paid smokes of the `chat` function, task 36. Each signs in throwaway accounts, makes the list
 * "Weekend", sends its messages as one conversation, and prints what its spec asks to record — the
 * rows, each turn's cost from `ai_usage`, each model call's cache reads, the time to the first `text`
 * event, and any device action the function sent.
 *
 *   node scripts/chat-smoke.mjs           step 1 (description-step-1.md, verification 4): three
 *                                         messages about items, one per language. Well under 10 ¢.
 *   node scripts/chat-smoke.mjs people    step 3 (description-step-3.md, verification 3): invite a
 *                                         stranger, change the theme in Polish, open the list in
 *                                         Russian, remove a member. Under 15 ¢.
 *
 * It costs real money. Only the owner runs it, on their own go-ahead, in their own terminal; an
 * agent never does. Against the local stack only, started with the key:
 *
 *   npx supabase stop
 *   read -rs 'CHAT_ANTHROPIC_API_KEY?Anthropic key: '; echo
 *   CHAT_ANTHROPIC_API_KEY=$CHAT_ANTHROPIC_API_KEY npx supabase start
 *   unset CHAT_ANTHROPIC_API_KEY
 *   node scripts/chat-smoke.mjs [people]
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
const SCENARIO = process.argv[2] ?? 'lists';
const RUN = Date.now().toString(36);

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

if (!['lists', 'people'].includes(SCENARIO)) stop(`unknown scenario "${SCENARIO}": give no argument, or "people".`);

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
console.log(`Scenario: ${SCENARIO}`);
console.log('Settings in the running function:');
console.log(`  provider  anthropic`);
console.log(`  model     ${runtimeEnv('CHAT_MODEL') ?? 'claude-sonnet-5-5 (default)'}`);
console.log(`  effort    ${runtimeEnv('CHAT_EFFORT') ?? 'low (default)'}`);
console.log(`  limit     ${runtimeEnv('CHAT_DAILY_LIMIT_USD') ?? '0.25 (default)'} USD a day`);
console.log('  key       set (not shown)');

// 2. Throwaway accounts, signed in through the code Mailpit catches, with the assistant turned on.
const anonHeaders = { apikey: ANON, 'Content-Type': 'application/json' };
const serviceHeaders = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };
const userHeaders = (user) => ({ ...anonHeaders, Authorization: `Bearer ${user.token}` });

async function signIn(email) {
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
      return { email, token: session.access_token, id: session.user.id };
    }
    await sleep(500);
  }
  stop(`no sign-in code reached Mailpit for ${email}`);
}

/** A signed-in account with the assistant on, and a name when one is given. */
async function account(tag, name = null) {
  const user = await signIn(`chat-paid-${tag}-${RUN}@example.com`);
  const consent = await fetch(`${API}/auth/v1/user`, {
    method: 'PUT',
    headers: userHeaders(user),
    body: JSON.stringify({ data: { ai_chat_consent: { version: 1, at: new Date().toISOString() } } }),
  });
  if (!consent.ok) stop(`turning the assistant on failed: ${consent.status}`);
  if (name) await rpc(user, 'set_name', { p_name: name });
  return { ...user, name };
}

async function rpc(user, fn, args) {
  const response = await fetch(`${API}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: userHeaders(user),
    body: JSON.stringify(args),
  });
  if (!response.ok) stop(`${fn} failed: ${response.status} ${await response.text()}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function createList(user) {
  const listId = randomUUID();
  const created = await fetch(`${API}/rest/v1/lists`, {
    method: 'POST',
    headers: { ...userHeaders(user), Prefer: 'return=minimal' },
    body: JSON.stringify({ id: listId, name: LIST }),
  });
  if (!created.ok) stop(`creating the list failed: ${created.status} ${await created.text()}`);
  return listId;
}

const owner = await account(SCENARIO === 'people' ? 'o' : 'a', SCENARIO === 'people' ? `Olga ${RUN}` : null);
const listId = await createList(owner);
console.log(`\nAccount ${owner.email}, list "${LIST}" (${listId})`);

let messages;
let member = null;
let stranger = null;
if (SCENARIO === 'lists') {
  messages = [`add milk and eggs to ${LIST}`, `co mam na liście ${LIST}?`, 'отметь молоко как купленное'];
} else {
  // M joins as a writer the way the app does it: invited, then accepting. X only has a name. Both
  // names carry the run id, so the search finds exactly one person whatever else the database holds.
  member = await account('m', `Marek ${RUN}`);
  stranger = await account('x', `Xanthe ${RUN}`);
  await rpc(owner, 'invite_to_list', { p_list_id: listId, p_user_id: member.id, p_role: 'writer' });
  const [invitation] = (await rpc(member, 'my_notifications', { p_limit: 10 })).filter(
    (row) => row.kind === 'list_invitation' && row.list_id === listId
  );
  await rpc(member, 'accept_invitation', { p_invitation_id: invitation.invitation_id });
  console.log(`Member ${member.name} (writer), stranger ${stranger.name}`);
  messages = [
    `invite ${stranger.name} to ${LIST} as a reader`,
    'zmień motyw na ciemny',
    `открой список ${LIST}`,
    `remove ${member.name} from ${LIST}`,
  ];
}

// 3. The turns, one conversation, each answer streamed and timed.
async function usageRows() {
  const response = await fetch(`${API}/rest/v1/ai_usage?user_id=eq.${owner.id}&select=*`, {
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
    headers: userHeaders(owner),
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
  const result = { firstTextMs: null, reply: '', tools: [], actions: [], errors: [], done: null };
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
      else if (event === 'action') result.actions.push(`${data.name} ${JSON.stringify(data.args)}`);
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
for (const [index, text] of messages.entries()) {
  console.log(`\n--- Turn ${index + 1}: ${text}`);
  const result = await turn(text, conversation);
  total += result.costMicros;
  console.log(`tools called:     ${result.tools.join(', ') || 'none'}`);
  if (result.actions.length) console.log(`device actions:   ${result.actions.join(' | ')}`);
  console.log(`first text after: ${result.firstTextMs ?? '-'} ms (whole turn ${result.totalMs} ms)`);
  console.log(`turn cost:        ${usd(result.costMicros)} (from ai_usage)`);
  console.log(`wrote:            ${result.done?.wrote}`);
  if (result.errors.length) console.log(`errors:           ${result.errors.join(' | ')}`);
  console.log(`reply:\n${result.reply}`);
  if (!result.done) stop('the stream ended without `done`');
  conversation = result.done.conversation;
}

// 4. What the spec asks to record: the rows, the usage row, each call's cache reads, the total.
const read = async (pathAndQuery) => (await fetch(`${API}/rest/v1/${pathAndQuery}`, { headers: serviceHeaders })).json();

if (SCENARIO === 'lists') {
  const items = await read(`items?list_id=eq.${listId}&select=title,done_at,deleted_at&order=created_at.asc`);
  console.log(`\n=== Items in "${LIST}"`);
  for (const item of items) {
    console.log(`  ${item.title}  done=${item.done_at ? 'yes' : 'no'}  deleted=${item.deleted_at ? 'yes' : 'no'}`);
  }
} else {
  const who = (id) => ({ [owner.id]: owner.name, [member.id]: member.name, [stranger.id]: stranger.name })[id] ?? id;
  console.log(`\n=== Members of "${LIST}"`);
  for (const row of await read(`list_members?list_id=eq.${listId}&select=user_id,role`)) {
    console.log(`  ${who(row.user_id)}  ${row.role}`);
  }
  console.log(`\n=== Invitations to "${LIST}"`);
  for (const row of await read(`list_invitations?list_id=eq.${listId}&select=invitee_id,role,status&order=created_at.asc`)) {
    console.log(`  ${who(row.invitee_id)}  ${row.role}  ${row.status}`);
  }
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

const expected = SCENARIO === 'lists' ? '$0.10' : '$0.15';
console.log(`\n=== Total: ${usd(total)} — expected under ${expected}`);
