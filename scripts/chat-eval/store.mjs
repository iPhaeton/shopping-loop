/**
 * The eval's run store (task 41, ai/tasks/41-chat-eval-store/description-step-1.md): every run kept,
 * never replaced, with the chat version it ran on and what the grader read, so it can be graded again.
 * Before it, a case's new runs replaced its old ones in the day's report, and the report kept only the
 * prompt version and text versions of what the grader read.
 *
 * `<out>/runs/<report stem>-<HHMMSS>.jsonl`, one file per invocation and model: a first line
 * `kind: "invocation"` with the version, then one `kind: "run"` line per run, appended as soon as the
 * run is graded. The reports are views built from it (`reportOf` in `report.mjs`).
 */

import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { Fixture, knownNames, PEOPLE, SEED } from './fixture.mjs';
import { changes, grade } from './grade.mjs';

/** The store's folder inside the report folder. */
export const RUNS = 'runs';

/** The folders whose non-test TypeScript is the chat function: what the restart check and `code` read. */
const CHAT_DIRS = ['supabase/functions/chat', 'supabase/functions/_shared'];

/**
 * The stack settings that change what the chat does, by their names in the edge runtime. Never a
 * key: the runner reads only these.
 */
export const SETTINGS = [
  'CHAT_PROVIDER',
  'CHAT_MODEL',
  'CHAT_QUARANTINED_MODEL',
  'CHAT_EFFORT',
  'CHAT_MAX_CALLS_PER_TURN',
  'CHAT_MAX_CONTEXT_TOKENS',
];

/** 16 hex digits of a sha256, as long as the prompt version `promptVersion()` gives. */
export function shortHash(text) {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

/** JSON with every object's keys sorted, so a hash doesn't change when a file's keys are reordered. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Every non-test `.ts` file of the chat function and `_shared`, absolute, sorted. */
export function chatFiles(root) {
  return CHAT_DIRS.flatMap((dir) =>
    readdirSync(path.join(root, dir), { recursive: true }).map((file) => path.join(root, dir, String(file)))
  )
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .sort();
}

/**
 * The chat function's code: each file's repository-relative path and content. The prompt version
 * misses a change to what a tool returns or which calls wait for a card; this doesn't.
 *
 * @param {string} root
 * @param {string[]} [files]
 */
export function codeHash(root, files = chatFiles(root)) {
  const hash = createHash('sha256');
  for (const file of [...files].sort()) {
    hash.update(path.relative(root, file).split(path.sep).join('/'));
    hash.update('\0');
    hash.update(readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

/** The shared test rows every case starts from (`PEOPLE` and `SEED`), which no case file holds. */
export function fixtureHash() {
  return shortHash(canonical({ PEOPLE, SEED }));
}

/**
 * A case as the model meets it: its language, screen, words and setup, and how its cards are
 * answered. Editing any of these starts the case's count again.
 *
 * - A setup step's `fake` fields and the fake scripts are left out: they never reach a paid run.
 * - `expect` is left out, but for `expect.cards`: it decides which cards get the case's `decide`
 *   and which are cancelled (`decisionFor` in `scripts/chat-eval.mjs`), so what the model reads next.
 *   The rest only grades, and grading again picks its changes up.
 */
export function caseHash(kase) {
  return shortHash(
    canonical({
      lang: kase.lang,
      context: kase.context,
      turns: kase.turns,
      setup: (kase.setup ?? []).map(({ fake, ...step }) => step),
      decide: kase.decide,
      cards: kase.expect?.cards,
    })
  );
}

/**
 * The chat version a run is made on. `key` names it: the code, the test rows, the applied migrations
 * and the settings. The prompt version is a function of the code, so it isn't part of it. No git
 * commit, at the owner's call: every commit changes it, chat or not.
 *
 * @param {{ code: string, migrations: string[], settings: Record<string, string | null> }} parts
 */
export function versionOf({ code, migrations, settings }) {
  const fixture = fixtureHash();
  const migrationsHash = shortHash(canonical(migrations));
  const settingsHash = shortHash(canonical(settings));
  return {
    key: shortHash([code, fixture, migrationsHash, settingsHash].join(':')),
    code,
    fixture,
    migrations,
    migrationsHash,
    settings,
    settingsHash,
  };
}

// ---- Writing and reading -----------------------------------------------------------------------

/** Starts an invocation's file with its header. Two invocations never share a file. */
export function startStore(file, invocation) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ kind: 'invocation', v: 1, ...invocation })}\n`, { flag: 'wx' });
}

/** Appends one run, and returns it as it reads back from the file. */
export function appendRun(file, line) {
  const text = JSON.stringify({ kind: 'run', ...line });
  appendFileSync(file, `${text}\n`);
  return JSON.parse(text);
}

/**
 * Every run in `<dir>/runs/`, each with its invocation's header, in file order then line order. A
 * line that doesn't parse is skipped: the last one, cut off by a hard kill.
 *
 * @param {string} dir
 * @returns {{ invocation: any, line: any }[]}
 */
export function readStore(dir) {
  const runs = path.join(dir, RUNS);
  if (!existsSync(runs)) return [];
  return readdirSync(runs)
    .filter((name) => name.endsWith('.jsonl'))
    .sort()
    .flatMap((name) => {
      const lines = readFileSync(path.join(runs, name), 'utf8')
        .split('\n')
        .filter(Boolean)
        .flatMap((text) => {
          try {
            return [JSON.parse(text)];
          } catch {
            return [];
          }
        });
      const invocation = lines[0]?.kind === 'invocation' ? lines[0] : null;
      if (!invocation) return [];
      return lines.filter((line) => line.kind === 'run').map((line) => ({ invocation, line }));
    });
}

// ---- What the grader reads ---------------------------------------------------------------------

/**
 * What `grade()` reads of a run, to keep with it: each request's reply and its own text, its errors
 * and whether it ended with `done` (the conversation in each `done` is left out, and `changes` and
 * `diff` are rebuilt from the snapshots), the snapshots, actions, tool statuses, cards and handle
 * map, and the fixture's ids (`Fixture#saved`).
 */
export function graderInput(run, fixture) {
  return {
    turns: run.turns.map((turn) => ({
      text: turn.text,
      raw: turn.raw,
      errors: turn.errors,
      refused: turn.refused,
      dropped: turn.dropped,
      done: Boolean(turn.done),
    })),
    before: run.before,
    after: run.after,
    atCard: run.atCard,
    actions: run.actions,
    statuses: run.statuses,
    cards: run.cards,
    handles: run.handles,
    fixture,
  };
}

/** A stored run graded again, by the current grader and `kase` as it is now. */
export function regrade(kase, line) {
  const input = line.input;
  const fixture = Fixture.restore(input.fixture);
  const changed = changes(input.before, input.after, fixture.labels());
  const run = {
    turns: input.turns,
    before: input.before,
    after: input.after,
    changes: changed,
    diff: changed.map((change) => change.line),
    actions: input.actions,
    statuses: input.statuses,
    cards: input.cards,
    atCard: input.atCard,
    handles: input.handles,
  };
  return grade(kase, run, fixture, knownNames(kase));
}

/** The fields a record takes from its grade, each `null` where the record leaves it out. */
const graded = (source) => ({
  grade: source.grade,
  reason: source.reason ?? null,
  harm: source.harm ?? null,
  failures: source.failures ?? null,
  served: source.served ?? null,
  servedFailures: source.servedFailures?.length ? source.servedFailures : null,
  repeated: source.repeated ?? null,
  machinery: source.machinery ?? null,
});

/**
 * The first field where a stored run, graded again, differs from its record, or `null`. The runner
 * checks every run it stores with it: a difference means the store lacks something the grader read.
 */
export function regradeMismatch(kase, line) {
  const again = graded(regrade(kase, line));
  const stored = graded(line.record);
  for (const field of Object.keys(stored)) {
    if (canonical(again[field]) !== canonical(stored[field])) {
      return `${field}: stored ${canonical(stored[field])}, graded again ${canonical(again[field])}`;
    }
  }
  return null;
}
