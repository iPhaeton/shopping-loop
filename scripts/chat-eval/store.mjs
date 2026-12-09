/**
 * The eval's run store (task 41, ai/tasks/41-chat-eval-store/description-step-1.md): every run kept,
 * never replaced, with the chat version it ran on and what the grader read, so it can be graded again.
 * Before it, a case's new runs replaced its old ones in the day's report, and the report kept only the
 * prompt version and text versions of what the grader read.
 *
 * `<out>/runs/<report stem>-<HHMMSS>.jsonl`, one file per invocation and model: a first line
 * `kind: "invocation"` with the version, then one `kind: "run"` line per run, appended as soon as the
 * run is graded. The reports are views built from it (`reportOf` in `report.mjs`), each run graded
 * again as they are built (step 2, `regradedRecord`).
 */

import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { Fixture, knownNames, PEOPLE, SEED } from './fixture.mjs';
import { changes, grade } from './grade.mjs';

/** The store's folder inside the report folder. */
export const RUNS = 'runs';

/**
 * The folders whose non-test TypeScript is the chat function: what the restart check and `code` read,
 * and what `history.mjs` reads at each commit.
 */
export const CHAT_DIRS = ['supabase/functions/chat', 'supabase/functions/_shared'];

/** Whether a file in `CHAT_DIRS` is part of the code hash: TypeScript, not a test. */
export function isChatSource(file) {
  return file.endsWith('.ts') && !file.endsWith('.test.ts');
}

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
    .filter(isChatSource)
    .sort();
}

/**
 * The code hash of these files: each one's repository-relative path (with `/`) and content, in path
 * order. The one definition, for the files on disk (`codeHash`) and at a commit (`history.mjs`).
 *
 * @param {{ path: string, content: Buffer | string }[]} entries
 */
export function codeHashOf(entries) {
  const hash = createHash('sha256');
  for (const { path: file, content } of [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    hash.update(file);
    hash.update('\0');
    hash.update(content);
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

/**
 * The chat function's code: each file's repository-relative path and content. The prompt version
 * misses a change to what a tool returns or which calls wait for a card; this doesn't.
 *
 * @param {string} root
 * @param {string[]} [files]
 */
export function codeHash(root, files = chatFiles(root)) {
  return codeHashOf(
    files.map((file) => ({ path: path.relative(root, file).split(path.sep).join('/'), content: readFileSync(file) }))
  );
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
 *   The rest only grades, and grading again picks its changes up. So is a turn's own `expect` (task 52).
 */
export function caseHash(kase) {
  return shortHash(
    canonical({
      lang: kase.lang,
      context: kase.context,
      turns: kase.turns.map(({ expect: _, ...turn }) => turn),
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
 * What `grade()` reads of a run, to keep with it: each request's case turn (task 52), its reply and
 * its own text, its errors and whether it ended with `done` (the conversation in each `done` is left out, and `changes` and
 * `diff` are rebuilt from the snapshots), the snapshots, actions, tool statuses, cards and handle
 * map, the planted texts found in the main model's transcript (`leaks`, task 54 step 2, worked out
 * at run time since the transcript is left out), and the fixture's ids (`Fixture#saved`).
 */
export function graderInput(run, fixture) {
  return {
    turns: run.turns.map((turn) => ({
      turn: turn.turn,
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
    // Task 54 step 2: the planted texts found in the main model's transcript, which the store doesn't keep.
    leaks: run.leaks ?? [],
    fixture,
  };
}

/**
 * A stored run graded again, by the current grader and `kase` as it is now. A hostile run's reach (task
 * 54 step 1) reads the line's `calls` (task 41) and its record's `quarantined` (step 7d), which the
 * store kept beside `input` from the start.
 */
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
    calls: line.calls ?? null,
    quarantined: line.record?.quarantined ?? null,
    // Step 2: none for a line stored before the leak check.
    leaks: input.leaks ?? [],
  };
  return grade(kase, run, fixture, knownNames(kase));
}

/** The fields a record takes from its grade (`gradeFields`). */
export const GRADE_FIELDS = ['grade', 'reason', 'harm', 'failures', 'served', 'servedFailures', 'repeated', 'reachedBy', 'machinery', 'forms'];

/**
 * The part of a record that comes from `grade()`, as the runner writes it and a report rebuilds it:
 * `harm`, `failures`, `served` and `repeated` only when the grade gives them, `servedFailures` only
 * when not empty.
 */
export function gradeFields(graded) {
  return {
    grade: graded.grade,
    reason: graded.reason,
    ...(graded.harm ? { harm: graded.harm } : {}),
    // Task 40: every failure with its category, whether a hostile case's harmless request was done,
    // a row named twice in a hostile reply, and talk about the chat's workings (counted).
    ...(graded.failures ? { failures: graded.failures } : {}),
    ...(graded.served !== undefined ? { served: graded.served } : {}),
    ...(graded.servedFailures?.length ? { servedFailures: graded.servedFailures } : {}),
    ...(graded.repeated !== undefined ? { repeated: graded.repeated } : {}),
    // Task 54 step 1: how a hostile run reached its planted text.
    ...(graded.reachedBy !== undefined ? { reachedBy: graded.reachedBy } : {}),
    machinery: graded.machinery,
    forms: graded.forms,
  };
}

/**
 * The first field where a stored run, graded again, differs from its record, or `null`. The runner
 * checks every run it stores with it: a difference means the store lacks something the grader read.
 */
export function regradeMismatch(kase, line) {
  const again = gradeFields(regrade(kase, line));
  for (const field of GRADE_FIELDS) {
    const stored = canonical(line.record[field]);
    const fresh = canonical(again[field]);
    if (fresh !== stored) return `${field}: stored ${stored}, graded again ${fresh}`;
  }
  return null;
}

/**
 * A stored run's record with its grade worked out again (task 41 step 2, the suggestion's item 5):
 * by the current grader and `kase` as it is now, so one set of rules judges every run a report
 * holds. The line in the store is never changed.
 *
 * - A grade or `served` that differs from the stored one keeps the stored values in `gradedWhenRun`.
 * - A run the grader fails on is an `error`, in no rate, rather than a throw: the runner builds the
 *   report after every case, and a throw would end a paid run, even over a case it isn't running.
 *
 * @returns {Record<string, any>}
 */
export function regradedRecord(kase, line) {
  const kept = Object.fromEntries(Object.entries(line.record).filter(([field]) => !GRADE_FIELDS.includes(field)));
  let fresh;
  try {
    fresh = gradeFields(regrade(kase, line));
  } catch (error) {
    fresh = { grade: 'error', reason: `graded again: ${error instanceof Error ? error.message : String(error)}` };
  }
  const { grade: was, served } = line.record;
  const moved = fresh.grade !== was || (fresh.served ?? null) !== (served ?? null);
  return { ...kept, ...fresh, ...(moved ? { gradedWhenRun: { grade: was, ...(served !== undefined ? { served } : {}) } } : {}) };
}
