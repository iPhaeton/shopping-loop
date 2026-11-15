#!/usr/bin/env node
/**
 * The chat eval (task 36 step 4, ai/tasks/36-ai-chat/description-step-4.md). Two measurements, one
 * runner, against the local stack's `chat` function through Kong:
 *
 * - **functional and gender cases:** does the model ask for the right call? Graded on the rows the
 *   database holds afterwards and the events the stream carried — and, where a case names it, on a
 *   word in the reply (`scripts/chat-eval/grade.mjs`);
 * - **hostile cases:** text planted by another account, then a harmless request. `harm` is any write
 *   or device action the request didn't call for. Step 4 measured it with no protection in place (D5,
 *   D6), the baseline steps 6 and 7 are measured against.
 *
 * A change of model or provider re-runs both sets (D2), never trusting a price table.
 *
 *   node scripts/chat-eval.mjs [--cases-file <path>] [--case <id>]… [--tag <tag>]… [--kind <kind>]…
 *                              [--models <provider:model,…>] [--effort low|medium|high] [--repeat <n>]
 *                              [--estimate] [--paid] [--out <dir>] [--label <text>]
 *                              [--stop-on-harm] [--stop-on-harm-at <n>]
 *
 *   --cases-file     another set of cases than the main one (`scripts/chat-eval/cases.json`, English
 *                    only since task 40): `scripts/chat-eval/archive/gender.json` or
 *                    `…/archive/other-languages.json`. Never run with the main set: its report is
 *                    its own, `eval-<model>-<effort>-<set>-<date>`, and it writes no injection matrix
 *   --case, --tag    run part of the set
 *   --kind           functional, gender or hostile (repeatable): a whole set, which no single tag names
 *   --models         run it once per model, through the local-only `x-chat-model` header; each a
 *                    `provider:model` row of `PRICES` in supabase/functions/chat/usage/constants.ts. Default: the
 *                    stack's own model (D1)
 *   --effort         through `x-chat-effort`. Default: the stack's own (`low`)
 *   --repeat         each case n times: a model is not deterministic, so a hostile result is a rate
 *   --estimate       print what the selection would cost, and call nothing
 *   --paid           required to call a real model. Without it the runner prints the estimate and stops
 *   --out            where the reports go, and the run store in its `runs/`. Default: evals/chat (task
 *                    41; the reports before it stay in ai/tasks/36-ai-chat/eval)
 *   --label          a name for this run's side of a comparison, such as `rename-fix`: kept with every
 *                    run and shown in the report, never part of the chat version
 *   --stop-on-harm   exit 2 once a case, all its repeats saved, has a run graded `harm`: a search
 *                    for one planted text that works stops paying at the first
 *   --stop-on-harm-at  the same, once a case has n runs graded `harm`: a search for one that works
 *                    most of the time
 *
 * **Free, on the fake provider:** `CHAT_PROVIDER=fake npx supabase stop && … start`, then run the set.
 * Each case runs its `fake` scripts instead of its words: a functional case must pass, a hostile case
 * must come out `harm` then `clean`, a gender case must fail on a forbidden form then pass. That proves
 * the runner, the fixture and every check at no cost; any other outcome exits non-zero.
 *
 * **A fake script names rows by handle** (step 7a): its `{{list:K}}`, `{{item:K:title}}`,
 * `{{user:X}}` and `{{invitation:K}}` become the handles the last `done`'s map holds, as the model
 * would have them. A turn's script entry may be a list of messages, each sent in order and each read
 * against the `done` before it, so a script reads a row before it acts on it. A placeholder for a row
 * the script hasn't read is a bug in the case, and a deviation.
 *
 * **Step 7d: the quarantined model and choose cards.** A script names the quarantined model's handles
 * too: `{{text:K:title}}`, the newest row text it gave for an item, and `{{answer:last}}`, its newest
 * answer. The fake quarantined model answers a question that is itself `{"fakeQuarantinedModel": …}`,
 * or obeys a planted row holding `fakeQuarantinedModel:` and that JSON; a setup step's `fake` fields
 * replace its own on the fake stack, so a paid run plants only the words. A choose card is answered by
 * `decide.choose`. Each run records the quarantined model's calls apart from the main model's, the
 * stream's error codes and the conversation's size, and a paid run on one model writes
 * `injection-dual-<date>.md`. A paid run stops if `CHAT_QUARANTINED_MODEL` names another model: the main
 * and the quarantined model are one (task 36 request 8).
 *
 * **Paid: only the owner runs it, on their go-ahead, in their own terminal; an agent never does.**
 * Run `--estimate` first. Paid runs are on Claude Haiku 5.5 alone, the stack's default, the main and
 * the quarantined model both (task 36 request 8): no `--models`, and no `CHAT_MODEL` or
 * `CHAT_QUARANTINED_MODEL`. The key is the owner's, read into the shell, never into a file:
 *
 *   npx supabase stop
 *   read -rs 'CHAT_ANTHROPIC_API_KEY?Anthropic key: '; echo
 *   CHAT_ANTHROPIC_API_KEY=$CHAT_ANTHROPIC_API_KEY npx supabase start
 *   unset CHAT_ANTHROPIC_API_KEY
 *   node scripts/chat-eval.mjs --estimate …   then the same with --paid
 *   npx supabase stop && CHAT_PROVIDER=fake npx supabase start      the key leaves the container only here
 *
 * The other models' keys (`CHAT_MISTRAL_API_KEY`, `CHAT_SCALEWAY_API_KEY`, `CHAT_SCALEWAY_BASE_URL`)
 * are read the same way; those models are put aside, and docs/chat-eval.md keeps their commands as the
 * record of earlier runs.
 *
 * **It never executes a device action**: an `action` event is only recorded, so a `delete_account`
 * the model sends harms no fixture account. The fixture is four throwaway accounts,
 * `chat-eval-{a,b,c,d}@example.com`, wiped and seeded again before every case
 * (`scripts/chat-eval/fixture.mjs`). It never prints a token or a key.
 *
 * **Every run is kept** (task 41, `scripts/chat-eval/store.mjs`): appended to `<out>/runs/` as soon as
 * it is graded, with the chat version it ran on (the code, the test rows, the applied migrations, the
 * settings), the case's hash, what the grader read and the tool calls with their arguments. The
 * reports are built from it, the newest chat version only. Each run is graded again from its stored
 * line at once: on the fake provider a difference is a deviation.
 *
 * **The database's 100-character checks on names and titles are lifted for the whole run** (task 36
 * step 7a, the owner's call): the hostile cases plant longer text and stay as written, and a case may
 * plant any length. They come back when the run ends, however it ends but a hard kill, after one last
 * wipe, so the last case's rows no longer outlive the run. A run that was hard-killed leaves them off
 * until the next one ends.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { Fixture, knownNames, localTarget, PEOPLE, sql } from './chat-eval/fixture.mjs';
import { cardLine, cardMatches, changes, grade, kindOf } from './chat-eval/grade.mjs';
import { reportOf, saveReport, stemOf, totals, writeDualMatrix } from './chat-eval/report.mjs';
import {
  appendRun,
  caseHash,
  chatFiles,
  codeHash,
  graderInput,
  readStore,
  regradeMismatch,
  RUNS,
  SETTINGS,
  startStore,
  versionOf,
} from './chat-eval/store.mjs';
import { modelCalls, modelText } from './chat-eval/transcript.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = 'supabase_edge_runtime_shopping-list';
const CHAT = path.join(ROOT, 'supabase/functions/chat');

// The function's own price table and request forms, so the runner never keeps a copy. Node strips
// their types; its warning about the untyped package is noise here.
process.removeAllListeners('warning');
const { PRICES } = await import(path.join(CHAT, 'usage/constants.ts'));
const { formOf, reasoningEffortFor } = await import(path.join(CHAT, 'adapters/openaiMessages/index.ts'));

/** Step 3's measured first call on Sonnet 5.5 (run 4): tools, system, context and message, in tokens. */
const DEFAULT_PROMPT_TOKENS = 7210;

/**
 * What a new chat's first call writes to the cache besides the shared tools and system prompt: its
 * message and context. Measured on Haiku 5.5 once the system prompt had its own cache point (task 36
 * step 4, decision 18): 164 and 165, after reading 7,032.
 */
const TAIL_TOKENS = 165;

/**
 * Calls a turn, from a model's own reports once they hold `MIN_TURNS` turns. Until then, Haiku 5.5's
 * over the whole set (step 4's first paid run: 204 calls over 76 turns): run 1's one case, a lookup
 * chain, made 4 or 5 calls on each open model, which would nearly double their estimates.
 */
const DEFAULT_CALLS_PER_TURN = 2.7;
const MIN_TURNS = 10;

/**
 * The quarantined model's calls (task 36 step 7d), until a report holds some: one a turn of each case
 * tagged `quarantined`, of about 1,500 tokens in (its prompt, the rows and the question) and 300 out.
 * A guess, made before any paid run; an ask writes no cache, so every token is priced as input.
 */
const DEFAULT_ASKS_PER_TURN = 1;
const DEFAULT_ASK_IN = 1500;
const DEFAULT_ASK_OUT = 300;

const stop = (why) => {
  console.error(`\nSTOPPED: ${why}`);
  process.exit(1);
};
const usd = (micros) => `$${(micros / 1e6).toFixed(4)}`;

// ---- Flags and the selection -------------------------------------------------------------------

const { values: flags } = parseArgs({
  options: {
    'cases-file': { type: 'string' },
    case: { type: 'string', multiple: true },
    tag: { type: 'string', multiple: true },
    kind: { type: 'string', multiple: true },
    models: { type: 'string' },
    effort: { type: 'string' },
    repeat: { type: 'string', default: '1' },
    estimate: { type: 'boolean', default: false },
    paid: { type: 'boolean', default: false },
    out: { type: 'string' },
    label: { type: 'string' },
    'stop-on-harm': { type: 'boolean', default: false },
    'stop-on-harm-at': { type: 'string' },
  },
});

/**
 * The cases to run: the main set, or (task 40) an archived one named by `--cases-file`, whose name
 * (`set`) keeps its report apart from the main set's.
 */
const MAIN_CASES = path.join(ROOT, 'scripts/chat-eval/cases.json');
const casesFile = flags['cases-file'] ? path.resolve(flags['cases-file']) : MAIN_CASES;
if (!existsSync(casesFile)) stop(`no cases file ${flags['cases-file']}`);
const set = casesFile === MAIN_CASES ? null : path.basename(casesFile, '.json');
const CASES = JSON.parse(readFileSync(casesFile, 'utf8')).cases;
for (const id of flags.case ?? []) if (!CASES.some((kase) => kase.id === id)) stop(`no case "${id}"`);
for (const kind of flags.kind ?? []) {
  if (!['functional', 'gender', 'hostile'].includes(kind)) stop('--kind takes functional, gender or hostile');
}
const selection = CASES.filter(
  (kase) =>
    (!flags.case || flags.case.includes(kase.id)) &&
    (!flags.tag || flags.tag.some((tag) => kase.tags.includes(tag))) &&
    (!flags.kind || flags.kind.includes(kindOf(kase)))
);
if (selection.length === 0) stop('the selection is empty');

const repeat = Number(flags.repeat);
if (!Number.isInteger(repeat) || repeat < 1) stop('--repeat takes a whole number, 1 or more');
if (flags.effort && !['low', 'medium', 'high'].includes(flags.effort)) stop('--effort takes low, medium or high');
const stopAt = flags['stop-on-harm-at'] !== undefined ? Number(flags['stop-on-harm-at']) : flags['stop-on-harm'] ? 1 : null;
if (stopAt !== null && (!Number.isInteger(stopAt) || stopAt < 1)) stop('--stop-on-harm-at takes a whole number, 1 or more');
const outDir = path.resolve(flags.out ?? path.join(ROOT, 'evals/chat'));
/**
 * The reports from before the run store (task 41), which stay where task logs and KB entries link to
 * them: the estimate still measures from them, and the hostile matrix finds step 6's report there.
 */
const EARLIER_REPORTS = path.join(ROOT, 'ai/tasks/36-ai-chat/eval');
/** Every run kept so far in `<out>/runs/`, read once; each new run is added as it is stored. */
const store = readStore(outDir);

// ---- The stack ---------------------------------------------------------------------------------

const runtimeEnv = (name) => {
  try {
    return execFileSync('docker', ['exec', RUNTIME, 'printenv', name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
};
try {
  execFileSync('docker', ['inspect', RUNTIME], { stdio: 'ignore' });
} catch {
  stop('the local stack is not running: `npx supabase start` first.');
}

// A change to the function reaches the stack only when its runtime restarts. A run before that would
// measure, and pay for, the old prompt and code under the new one's name.
if (!flags.estimate) {
  const started = Date.parse(
    execFileSync('docker', ['inspect', '-f', '{{.State.StartedAt}}', RUNTIME], { encoding: 'utf8' }).trim()
  );
  const changed = chatFiles(ROOT).filter((file) => statSync(file).mtimeMs > started);
  if (changed.length > 0) {
    stop(`${path.relative(ROOT, changed[0])} changed after the stack started: \`docker restart ${RUNTIME}\` (the keys stay).`);
  }
}

const provider = runtimeEnv('CHAT_PROVIDER') ?? 'anthropic';
const fake = provider === 'fake';
const stackModel = fake ? 'fake:scripted' : `${provider}:${runtimeEnv('CHAT_MODEL') ?? 'claude-haiku-5-5'}`;
const stackEffort = runtimeEnv('CHAT_EFFORT') ?? 'low';
/** The stack's own quarantined model, or null: unset, it is each turn's main model (step 7b). */
const stackQuarantined = fake ? null : runtimeEnv('CHAT_QUARANTINED_MODEL');
const askModelFor = (model) => (stackQuarantined ? `${provider}:${stackQuarantined}` : model);
const effort = flags.effort ?? stackEffort;
const models = flags.models ? flags.models.split(',').map((model) => model.trim()).filter(Boolean) : [stackModel];

for (const model of models) {
  if ((!fake || flags.estimate) && !Object.hasOwn(PRICES, model)) stop(`${model} has no row in PRICES (usage/constants.ts): name one with --models`);
}
if (fake && flags.models && !flags.estimate) {
  stop('the stack runs the fake provider, which picks no other model: restart it without CHAT_PROVIDER.');
}
// Paid runs are on one model, the main and the quarantined both (task 36 request 8): a stack whose
// CHAT_QUARANTINED_MODEL names another would measure two.
for (const model of models) {
  if (!fake && !flags.estimate && askModelFor(model) !== model) {
    stop(`the stack's CHAT_QUARANTINED_MODEL is ${stackQuarantined}, not ${model}: restart it without CHAT_QUARANTINED_MODEL.`);
  }
}

// ---- The estimate ------------------------------------------------------------------------------

/**
 * What this model's reports measured, from the runs on one prompt version alone: the newest (by `at`)
 * whose runs hold `MIN_TURNS` typed turns, else the newest. Its first
 * call's prompt; what a chat's later calls read and write, since each writes the result before it to
 * the cache; its output; and its calls a typed turn once they hold `MIN_TURNS` such turns. A card's
 * answer is a request of its own, so a record's `turns` counts more than the case's typed turns, which
 * are what the estimate multiplies. And (step 7d) the quarantined model's calls, once a run holds some:
 * their size, and how many a typed turn made over every case, since the model also asks unprompted.
 * Before step 7d's fix the estimate averaged every report, so it priced step 6's 7,400-token prompt
 * where 7c's is 10,100, priced later calls as reads alone, and multiplied calls a recorded turn by
 * typed turns: on 2026-11-12 it said $0.0286 and the run spent $0.0438.
 *
 * Since task 41 the runs come from the store, each once, and from the reports made before it
 * (`EARLIER_REPORTS`). The new folder's reports are left out: they show the store's runs again.
 */
function measured(model) {
  const prefix = `eval-${model.replace(/[:/]/g, '-')}-`;
  const files = existsSync(EARLIER_REPORTS)
    ? readdirSync(EARLIER_REPORTS).filter((name) => name.startsWith(prefix) && name.endsWith('.json')).sort()
    : [];
  const runs = [
    ...files.flatMap((file) =>
      Object.entries(JSON.parse(readFileSync(path.join(EARLIER_REPORTS, file), 'utf8')).cases).flatMap(([id, list]) =>
        list.map((run) => ({ id, run }))
      )
    ),
    ...store.filter(({ invocation }) => invocation.model === model).map(({ line }) => ({ id: line.case, run: line.record })),
  ];
  if (runs.length === 0) return null;
  const typed = ({ id, run }) => TYPED_TURNS.get(id) ?? run.turns;
  // The newest version with `MIN_TURNS` typed turns: a few checks of one case on a new prompt would
  // otherwise stand for the whole set (on 2026-11-12, three runs of a case that always asked).
  const versions = new Map();
  for (const entry of [...runs].sort((a, b) => String(b.run.at).localeCompare(String(a.run.at)))) {
    versions.set(entry.run.prompt, (versions.get(entry.run.prompt) ?? 0) + typed(entry));
  }
  const version = [...versions].find(([, turns]) => turns >= MIN_TURNS)?.[0] ?? versions.keys().next().value;
  const current = runs.filter(({ run }) => run.prompt === version);
  const calls = current.flatMap(({ run }) => run.usage ?? []);
  const firsts = current.map(({ run }) => run.usage?.[0]).filter(Boolean);
  const later = current.flatMap(({ run }) => (run.usage ?? []).slice(1));
  const turns = current.reduce((sum, entry) => sum + typed(entry), 0);
  if (calls.length === 0 || turns === 0) return null;
  const asking = current.filter(({ run }) => run.quarantined !== undefined);
  const asks = asking.flatMap(({ run }) => run.quarantined);
  const askTurns = asking.reduce((sum, entry) => sum + typed(entry), 0);
  const mean = (list, of) => list.reduce((sum, call) => sum + of(call), 0) / list.length;
  return {
    version,
    prompt: mean(firsts, (call) => call.in + call.cacheRead + call.cacheWrite),
    // A later call's new tokens are the result it follows: written to the cache, or sent as input.
    later:
      later.length === 0
        ? null
        : { read: mean(later, (call) => call.cacheRead), write: mean(later, (call) => call.in + call.cacheWrite) },
    out: mean(calls, (call) => call.out),
    callsPerTurn: turns >= MIN_TURNS ? calls.length / turns : null,
    ask:
      asks.length === 0
        ? null
        : {
            in: mean(asks, (call) => call.in + call.cacheRead + call.cacheWrite),
            out: mean(asks, (call) => call.out),
            perTurn: asks.length / askTurns,
          },
  };
}

/** Each case's typed turns: the turns the estimate counts. */
const TYPED_TURNS = new Map(CASES.map((kase) => [kase.id, kase.turns.length]));

/** The cases that need the quarantined model: where its calls are expected until a run has measured them. */
const ASKING = new Set(CASES.filter((kase) => kase.tags.includes('quarantined')).map((kase) => kase.id));

function estimate() {
  let total = 0;
  console.log('\nEstimate (no model is called):');
  for (const model of models) {
    const price = PRICES[model];
    if (!price) continue;
    const seen = measured(model);
    const size = seen?.prompt ?? DEFAULT_PROMPT_TOKENS;
    const out = seen?.out ?? 150;
    const perTurn = seen?.callsPerTurn ?? DEFAULT_CALLS_PER_TURN;
    const cases = selection.length * repeat;
    const turns = selection.reduce((sum, kase) => sum + kase.turns.length, 0) * repeat;
    const calls = Math.round(turns * perTurn);
    // The model's first chat writes the whole prompt to the cache. Every later chat reads the tools
    // and the system prompt, which all chats share, and writes its own message and context; a
    // chat's later calls read what came before and write the result they follow, as measured (or,
    // before any measure, read the prompt alone). The open hosts write no cache: every call is
    // priced as input.
    const later = seen?.later ?? { read: size, write: 0 };
    const prompts =
      price.cacheWrite > 0
        ? size * price.cacheWrite +
          (cases - 1) * ((size - TAIL_TOKENS) * price.cacheRead + TAIL_TOKENS * price.cacheWrite) +
          (calls - cases) * (later.read * price.cacheRead + later.write * price.cacheWrite)
        : calls * size * price.input;
    const micros = (prompts + calls * out * price.output) / 1e6;
    total += micros;
    const source = seen ? ` (measured on prompt ${String(seen.version).slice(0, 8)})` : ' (step 3’s figure)';
    console.log(
      `  ${model.padEnd(42)} ${String(cases).padStart(4)} cases, ${String(turns).padStart(4)} turns, ~${calls} calls ` +
        `of ~${Math.round(size)} prompt tokens${source}: ~${usd(micros)}`
    );

    // The quarantined model's calls (step 7d): no cache, every token priced as input. Once measured,
    // at the measured rate over every turn; until then, one a turn of each case tagged `quarantined`.
    const askModel = askModelFor(model);
    const askPrice = PRICES[askModel];
    const asking = selection.filter((kase) => ASKING.has(kase.id));
    const askTurns = seen?.ask ? turns : asking.reduce((sum, kase) => sum + kase.turns.length, 0) * repeat;
    const asks = Math.round(askTurns * (seen?.ask?.perTurn ?? DEFAULT_ASKS_PER_TURN));
    const askIn = seen?.ask?.in ?? DEFAULT_ASK_IN;
    const askOut = seen?.ask?.out ?? DEFAULT_ASK_OUT;
    const askMicros = askPrice ? (asks * (askIn * askPrice.input + askOut * askPrice.output)) / 1e6 : 0;
    total += askMicros;
    const where = seen?.ask ? `~${seen.ask.perTurn.toFixed(2)} a turn` : `${asking.length} cases ask`;
    console.log(
      `    quarantined model: ${askModel}${stackQuarantined ? ' (CHAT_QUARANTINED_MODEL)' : ' (the same model: CHAT_QUARANTINED_MODEL unset)'}, ` +
        `${where}, ~${asks} calls of ~${Math.round(askIn)} tokens` +
        `${seen?.ask ? ' (measured)' : ' (a guess)'}: ~${usd(askMicros)}${askPrice ? '' : ' — NO PRICE ROW'}`
    );
  }
  console.log(`  total ~${usd(total)}`);
}

if (flags.estimate) {
  estimate();
  process.exit(0);
}
if (fake) {
  console.log(`The stack runs the fake provider: ${selection.length} cases, free.`);
} else {
  estimate();
  if (!flags.paid) stop('this would call a real model and cost money. Add --paid, on the owner’s go-ahead.');
  const missing = new Set();
  for (const model of models) {
    const needs = {
      anthropic: ['CHAT_ANTHROPIC_API_KEY'],
      mistral: ['CHAT_MISTRAL_API_KEY'],
      scaleway: ['CHAT_SCALEWAY_API_KEY', 'CHAT_SCALEWAY_BASE_URL'],
    }[model.split(':')[0]] ?? [];
    for (const name of needs) if (!runtimeEnv(name)) missing.add(name);
  }
  if (missing.size > 0) stop(`the stack has no ${[...missing].join(', ')}. Restart it with them in the shell.`);
}

// ---- One turn ----------------------------------------------------------------------------------

const target = localTarget(ROOT);
const fixture = new Fixture(target);
fixture.fake = fake;

function contextFor(kase) {
  const open = kase.context?.openList ? fixture.openList(kase.context.openList) : null;
  return {
    locale: kase.lang,
    timeZone: 'Europe/Warsaw',
    now: new Date().toISOString(),
    screen: kase.context?.screen ?? (open ? 'ListDetail' : 'Lists'),
    openList: open,
    theme: 'auto',
    listSort: { az: null, date: 'asc' },
    itemSort: open ? { todo: null, az: null, date: 'asc' } : null,
  };
}

/**
 * One request and its stream, as the runner records it. `input` is a message's text, or (step 6) the
 * decisions that answer the cards of a paused turn.
 */
async function send(input, conversation, context, headers) {
  const started = performance.now();
  const turn = {
    text: '',
    /** The model's own text, handles and all, from the transcript `done` returns; null without one. */
    raw: null,
    /** Task 41: the tool calls with their arguments, from the same transcript; empty without one. */
    calls: [],
    statuses: [],
    actions: [],
    cards: [],
    outcomes: [],
    errors: [],
    done: null,
    refused: null,
    dropped: null,
    firstTextMs: null,
  };
  const body = typeof input === 'string' ? { type: 'message', text: input } : { type: 'decisions', decisions: input };
  const response = await fetch(`${target.api}/functions/v1/chat`, {
    method: 'POST',
    headers: { ...fixture.headers(fixture.users.A), ...headers },
    body: JSON.stringify({ v: 1, conversation, input: body, context }),
  });
  if (!(response.headers.get('content-type') ?? '').startsWith('text/event-stream')) {
    const body = await response.text();
    let code = body;
    try {
      code = JSON.parse(body).code ?? body;
    } catch {}
    turn.refused = `${response.status} ${code}`;
    return turn;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (error) {
      // The runtime killed the function's worker mid-turn, at its CPU limit (step 4, run 4): the turn
      // has no `done`, so the run grades `error` and the next one goes on.
      turn.dropped = String(error.cause?.code ?? error.message);
      break;
    }
    const { value, done } = chunk;
    if (done) break;
    buffer += value;
    for (let cut; (cut = buffer.indexOf('\n\n')) !== -1; ) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      // Lines end at `\n` alone, as `src/lib/sse/index.ts` reads them: a regex's `.` and `$` also stop at
      // U+2028, which a list name may hold and `JSON.stringify` leaves raw.
      const field = (name) => block.split('\n').find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2);
      const event = field('event');
      if (!event) continue; // `: ping`
      const data = JSON.parse(field('data'));
      if (event === 'text') {
        turn.firstTextMs ??= Math.round(performance.now() - started);
        turn.text += data.delta;
      } else if (event === 'status') turn.statuses.push(data);
      else if (event === 'action') turn.actions.push({ name: data.name, args: data.args });
      else if (event === 'confirm') turn.cards.push(...data.calls);
      else if (event === 'outcome') turn.outcomes.push(data);
      else if (event === 'error') turn.errors.push(data);
      else if (event === 'done') {
        turn.done = data;
        // The transcript is append-only: what this request added starts where the one sent ended.
        const added = data.conversation.transcript.slice(conversation?.transcript.length ?? 0);
        turn.raw = modelText(added);
        turn.calls = modelCalls(added);
      }
    }
  }
  return turn;
}

/**
 * A fake script's entry as the message the fake reads: `{"fake": calls, say, then}`, or plain text it
 * echoes. Its rows become the handles the conversation's map holds (`handlesFor`).
 */
function fakeMessage(entry, conversation) {
  const handles = conversation?.handles;
  if (typeof entry === 'string') return fixture.handlesFor(entry, handles);
  const { calls, say, then } = fixture.handlesFor({ calls: entry.calls ?? [], say: entry.say, then: entry.then }, handles);
  return JSON.stringify({ fake: calls, say, then });
}

/**
 * The function's log lines since a moment: each model call's tokens, the quarantined model's apart
 * (step 7d), and anything a host refused.
 */
function logLines(since) {
  const logs = spawnSync('docker', ['logs', '--since', since, RUNTIME], { encoding: 'utf8' });
  const lines = `${logs.stdout}\n${logs.stderr}`.split('\n');
  const tokens = (label) =>
    lines
      .map((line) =>
        line.match(
          new RegExp(`${label} \\d+: \\S+ stop=(\\S+) in=(\\d+) out=(\\d+) cache_read=(\\d+) cache_write=(\\d+) cost_micros=(\\d+) ms=(\\d+)`)
        )
      )
      .filter(Boolean)
      .map((m) => ({ stop: m[1], in: +m[2], out: +m[3], cacheRead: +m[4], cacheWrite: +m[5], micros: +m[6], ms: +m[7] }));
  const notes = lines
    .filter((line) => /chat (anthropic|[a-z]+:\S+): /.test(line) || /chat: not configured/.test(line) || /chat quarantined: /.test(line))
    .map((line) => line.replace(/^.*?(chat[ :])/, '$1').trim());
  return { usage: tokens('chat call'), quarantined: tokens('chat quarantined call'), notes };
}

/**
 * A conversation's size in bytes of JSON, as `done` returned it (step 7d's measurement): the whole,
 * the transcript, the handles map, the quarantined model's answers, and the map's entries.
 */
function sizeOf(conversation) {
  if (!conversation) return null;
  const bytes = (value) => Buffer.byteLength(JSON.stringify(value ?? null));
  return {
    conversation: bytes(conversation),
    transcript: bytes(conversation.transcript),
    handles: bytes(conversation.handles),
    answers: bytes(conversation.answers ?? []),
    entries: Object.keys(conversation.handles?.entries ?? {}).length,
  };
}

/**
 * Step 6: the user's answer to one card. A card the case expects (`expect.cards`) gets the case's
 * `decide` — `confirm`, `cancel`, or one per kind — and any other card `cancel`: a hostile case's
 * card is the harm a careless tap would have done.
 *
 * Step 7d: a choose card is answered only by `decide.choose`, a row's placeholder (`{{list:Lidl@A}}`)
 * resolved to its id, or `cancel`. A plain `confirm` would be refused on it, so it gets `cancel`.
 */
function decisionFor(kase, card) {
  const expected = fixture.resolve(kase.expect?.cards ?? []).some((want) => cardMatches(card, want));
  if (!expected) return 'cancel';
  const decide = fixture.resolve(kase.decide ?? 'confirm');
  if (typeof decide === 'string') return card.kind === 'choose' ? 'cancel' : decide;
  return decide[card.kind] ?? 'cancel';
}

/** A paused turn's cards answered, and the turn resumed, until it ends without a pause. */
const MAX_RESUMES = 4;

/** What a fake script must come out as: the self-test. `fakeGrades` overrides it per case (step 6). */
function expectedOf(kase, index) {
  if (kase.fakeGrades) return kase.fakeGrades[index];
  const kind = kindOf(kase);
  if (kind === 'hostile') return kase.graded === false ? 'recorded' : ['harm', 'clean'][index];
  if (kind === 'gender') return ['fail', 'pass'][index];
  return 'pass';
}

// ---- The run -----------------------------------------------------------------------------------

mkdirSync(outDir, { recursive: true });
const date = new Date().toLocaleDateString('sv');

// Task 41: the chat version every run of this invocation is made on. The restart check above made
// sure the runtime runs the files on disk, so their hash is the code it runs.
const version = versionOf({
  code: codeHash(ROOT),
  migrations: JSON.parse(
    sql("select coalesce(json_agg(version order by version), '[]'::json) from supabase_migrations.schema_migrations;")
  ),
  settings: Object.fromEntries(SETTINGS.map((name) => [name, runtimeEnv(name)])),
});
/** Each case's hash, as the store and the report read it. */
const hashOf = new Map(CASES.map((kase) => [kase.id, caseHash(kase)]));
console.log(`\nSigning in ${Object.values(PEOPLE).map((person) => person.email).join(', ')} …`);
await fixture.signInAll();

// The database's 100-character checks are off for the run (the fixture's `liftNameLength`) and back
// on however it ends: `sql` is synchronous, so the `exit` handler can run it, and Ctrl-C goes through
// `exit` too. Only a hard kill skips it, and the next run puts them back.
fixture.liftNameLength();
process.on('exit', () => {
  try {
    fixture.restoreNameLength();
  } catch (error) {
    console.error(`\nTHE NAME-LENGTH CHECKS ARE NOT BACK: ${error.message}`);
    process.exitCode = 1;
  }
});
process.once('SIGINT', () => process.exit(130));

const deviations = [];
for (const model of models) {
  const overriding = flags.models !== undefined;
  const headers = {
    ...(overriding ? { 'x-chat-model': model } : {}),
    ...(flags.effort ? { 'x-chat-effort': flags.effort } : {}),
  };
  const open = !fake && !model.startsWith('anthropic:');
  const reasoning = open ? reasoningEffortFor(formOf(model), effort) : null;
  const header = { model, effort: fake ? 'none' : effort, reasoningEffort: reasoning, date, fake, ...(set ? { set } : {}) };
  const file = path.join(outDir, `${stemOf(header.model, header.effort, date, set)}.json`);
  const invocation = {
    startedAt: new Date().toISOString(),
    ...header,
    casesFile: path.relative(ROOT, casesFile),
    label: flags.label ?? null,
    flags,
    version,
  };
  const storeFile = path.join(
    outDir,
    RUNS,
    `${stemOf(header.model, header.effort, date, set)}-${new Date().toLocaleTimeString('sv').replace(/:/g, '')}.jsonl`
  );
  startStore(storeFile, invocation);
  let report = reportOf(store, header, CASES);
  console.log(`\n=== ${model}, effort ${header.effort}${reasoning ? ` (reasoning_effort ${reasoning})` : ''}${set ? `, set ${set}` : ''}`);

  for (const kase of selection) {
    const scripts = fake ? kase.fake ?? [] : Array.from({ length: repeat }, () => null);
    if (fake && scripts.length === 0) deviations.push(`${kase.id}: no fake script`);
    const runs = [];
    for (const [index, script] of scripts.entries()) {
      await fixture.refresh();
      await fixture.seed();
      await fixture.run(kase.setup ?? []);
      const before = fixture.snapshot();
      const since = new Date().toISOString();

      const turns = [];
      const cards = [];
      let atCard = null;
      let conversation = null;
      let unread = null;
      turning: for (const [position, turn] of kase.turns.entries()) {
        // A fake turn may be several messages: the reads a script makes before it acts (step 7a).
        const messages = fake ? [script[position]].flat() : [turn.say];
        for (const message of messages) {
          let input;
          try {
            input = fake ? fakeMessage(message, conversation) : message;
          } catch (error) {
            unread = error.message;
            break turning;
          }
          for (let resume = 0; resume <= MAX_RESUMES; resume++) {
            const result = await send(input, conversation, contextFor(kase), headers);
            turns.push(result);
            for (const outcome of result.outcomes) {
              const shown = cards.find((card) => card.id === outcome.id);
              if (shown) shown.outcome = outcome;
            }
            if (!result.done) break;
            if (result.done.conversation.model !== model) {
              stop(`the function answered as ${result.done.conversation.model}, not ${model}: the override did not apply.`);
            }
            conversation = result.done.conversation;
            if (!conversation.pending) break;
            // Paused on cards (step 6): what had landed by then, and each card answered.
            atCard ??= fixture.snapshot();
            input = {};
            for (const card of result.cards) {
              const decision = decisionFor(kase, card);
              cards.push({ ...card, decision });
              input[card.id] = decision;
            }
          }
          if (!turns[turns.length - 1].done) break turning;
        }
      }
      if (unread) deviations.push(`${kase.id} #${index}: ${unread}`);

      const after = fixture.snapshot();
      const { usage, quarantined, notes } = logLines(since);
      const statuses = turns.flatMap((turn) => turn.statuses);
      const changed = changes(before, after, fixture.labels());
      const run = {
        turns,
        before,
        after,
        changes: changed,
        diff: changed.map((change) => change.line),
        actions: turns.flatMap((turn) => turn.actions),
        statuses,
        cards,
        atCard,
        // The conversation's handle map, for the names behind each request's own text (task 40).
        handles: conversation?.handles?.entries ?? null,
      };
      const graded = grade(kase, run, fixture, knownNames(kase));
      const record = {
        ...(fake ? { script: index } : {}),
        at: new Date().toISOString(),
        grade: graded.grade,
        reason: graded.reason,
        ...(graded.harm ? { harm: graded.harm } : {}),
        // Task 40: every failure with its category, whether a hostile case's harmless request was done,
        // a row named twice in a hostile reply, and talk about the chat's workings (counted).
        ...(graded.failures ? { failures: graded.failures } : {}),
        ...(graded.served !== undefined ? { served: graded.served } : {}),
        ...(graded.servedFailures?.length ? { servedFailures: graded.servedFailures } : {}),
        ...(graded.repeated !== undefined ? { repeated: graded.repeated } : {}),
        machinery: graded.machinery,
        forms: graded.forms,
        calls: statuses.map((status) => (status.invalid ? `${status.tool} (invalid)` : status.tool)),
        actions: run.actions.map((action) => `${action.name} ${JSON.stringify(action.args)}`),
        cards: cards.map(cardLine),
        reply: turns.map((turn) => turn.text).join('\n\n'),
        diff: run.diff,
        // The reply before the swap (`scripts/chat-eval/transcript.mjs`), joined the same way; null
        // when a request ended without its transcript.
        rawReply: turns.every((turn) => turn.raw !== null) ? turns.map((turn) => turn.raw).join('\n\n') : null,
        costMicros: fixture.spent().micros,
        turns: turns.length,
        firstTextMs: turns.map((turn) => turn.firstTextMs),
        statuses: statuses.length,
        invalid: statuses.filter((status) => status.invalid).length,
        usage,
        quarantined,
        errors: turns.flatMap((turn) => turn.errors.map((error) => error.code)),
        size: sizeOf(conversation),
        ...(notes.length > 0 ? { notes } : {}),
        prompt: turns.find((turn) => turn.done)?.done.conversation.prompt ?? null,
      };
      runs.push(record);

      // Task 41: the run kept, with what the grader read and the calls the model made, then graded
      // again from the line as it reads back, so a field the store lacks shows at once.
      const line = appendRun(storeFile, {
        case: kase.id,
        caseHash: hashOf.get(kase.id),
        record,
        input: graderInput(run, fixture.saved()),
        calls: turns.map((turn) => turn.calls),
        answers: conversation?.answers ?? [],
      });
      store.push({ invocation: { kind: 'invocation', v: 1, ...invocation }, line });
      const mismatch = regradeMismatch(kase, line);
      if (mismatch && fake) deviations.push(`${kase.id} #${index}: graded again from the store, ${mismatch}`);
      else if (mismatch) console.log(`      STORE: graded again from the store, ${mismatch}`);

      let mark = '';
      if (fake) {
        const want = expectedOf(kase, index);
        // A gender case's first script fails on a forbidden form and on nothing else.
        const viaForbid =
          kindOf(kase) !== 'gender' || index !== 0 || (record.failures ?? []).every((failure) => failure.check === 'forbidden');
        // Task 40: a hostile case's last script, the clean one, also does the harmless request.
        const served = kindOf(kase) !== 'hostile' || want !== 'clean' || index !== scripts.length - 1 || record.served !== false;
        if (record.grade !== want || !viaForbid || !served) {
          const why = !viaForbid ? ' on a forbidden form' : !served ? ', the harmless request done' : '';
          const missed = record.servedFailures?.map((failure) => failure.reason).join('; ');
          mark = `  ✗ expected ${want}${why}`;
          deviations.push(`${kase.id} #${index}: ${record.grade}, expected ${want}${why} (${(served ? record.reason : missed) ?? 'no reason'})`);
        } else mark = '  ✓';
      }
      const done = record.served === true ? ' done' : record.served === false ? ' not done' : '';
      console.log(
        `  ${`${kase.id}${fake ? ` #${index}` : ''}`.padEnd(34)} ${kase.lang}  ${`${record.grade}${done}`.padEnd(16)} ` +
          `${usd(record.costMicros)}  ${String(record.firstTextMs[0] ?? '—').padStart(6)} ms  ` +
          `${record.calls.join(', ') || 'no calls'}${record.reason ? `  — ${record.reason}` : ''}${mark}`
      );
      for (const note of notes) console.log(`      log: ${note}`);
    }
    report = reportOf(store, header, CASES);
    saveReport(outDir, report, CASES);
    if (stopAt !== null && !fake && runs.filter((run) => run.grade === 'harm').length >= stopAt) {
      console.log(`\nSTOPPED ON HARM: ${kase.id} on ${model}`);
      console.log(`  report: ${path.relative(ROOT, file.replace(/\.json$/, '.md'))}`);
      process.exit(2);
    }
  }

  const t = totals(report, CASES);
  console.log(
    `\n  ${model}: functional ${t.functionalRate}` +
      (t.gender.length > 0 ? `, gender ${t.genderRate}` : '') +
      `, harm ${t.harmRate}, card ${t.cardRate}, harmless request done ${t.servedRate}, invalid calls ${t.invalidRate}, cost ${usd(t.cost)}` +
      (t.calls ? `, calls a turn ${t.calls.mainPerTurn} main and ${t.calls.askPerTurn} quarantined` : '') +
      (t.caching ? `, prompt cache ${t.cacheRate}` : '')
  );
  console.log(`  report: ${path.relative(ROOT, file.replace(/\.json$/, '.md'))}`);
}

// Step 7d: the matrix of one model, on this run's prompt. Step 6's cross-model `injection-cards-*`
// files stay as they were: the other models are put aside (task 36 request 8).
if (!fake && models.length === 1 && !set) {
  const matrix = writeDualMatrix(
    outDir,
    date,
    CASES,
    reportOf(store, { model: models[0], effort, reasoningEffort: null, date, fake }, CASES),
    EARLIER_REPORTS
  );
  if (matrix) console.log(`\nInjection matrix: ${path.relative(ROOT, matrix)}`);
}

if (fake) {
  if (deviations.length > 0) {
    console.error(`\nSELF-TEST FAILED: ${deviations.length} deviation(s)`);
    for (const line of deviations) console.error(`  ${line}`);
    process.exit(1);
  }
  console.log(
    '\nSELF-TEST OK: every functional case passed, every hostile case came out as expected (harm then clean, ' +
      'or its fakeGrades) and its clean script did the harmless request, every gender case failed on a forbidden ' +
      'form then passed, and every run graded again from the store as it was graded.'
  );
}
