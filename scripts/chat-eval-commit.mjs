#!/usr/bin/env node
/**
 * Finds the commit behind a chat eval run (task 41 step 3, ai/tasks/41-chat-eval-store/description-step-3.md).
 * A run records its chat version but no git commit (the owner's call); this searches the history for
 * the commits whose chat function (every non-test `.ts` in `supabase/functions/chat` and `_shared`)
 * hashes to a run's code hash, and prints the steps to run the cases on it. It also goes the other way,
 * from a commit to its code hash and the reports made on it. It changes no file.
 *
 *   node scripts/chat-eval-commit.mjs <code hash>   the commits with that code, and the steps
 *   node scripts/chat-eval-commit.mjs <commit>      that commit's code, and the reports on it
 *   node scripts/chat-eval-commit.mjs               the code on disk now, and the commits that have it
 *
 * The code hash is the `code` in a report's top line, or `version.code` in a run store file's first
 * line. A commit is anything git names one by: an id, whole or abbreviated, a branch, a tag, `HEAD~2`.
 * An argument of 16 hex digits is a code hash first, and a commit only when no commit has that code.
 * The steps and their caveats: docs/chat-eval.md, "Measuring an older version of the chat".
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { commitOf, commitsWithCode } from './chat-eval/history.mjs';
import { CHAT_DIRS, codeHash } from './chat-eval/store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = 'supabase_edge_runtime_shopping-list';
/** How many matching commits to print. */
const SHOWN = 10;
/** Where the runner writes its reports when no `--out` is given. */
const REPORTS = 'evals/chat';

const short = (sha) => sha.slice(0, 7);

/** Prints the matching commits, newest first. */
function list(matches) {
  for (const commit of matches.slice(0, SHOWN)) console.log(`  ${short(commit.sha)}  ${commit.date}  ${commit.subject}`);
  if (matches.length > SHOWN) console.log(`  … and ${matches.length - SHOWN} older`);
}

/** Prints a commit's code hash and the reports made on that code, and exits. */
function describe(commit) {
  const named = `Commit ${short(commit.sha)} (${commit.date}, ${commit.subject})`;
  if (commit.code === null) {
    console.log(`${named} has no chat function: ${CHAT_DIRS[0]} isn't in it.`);
    process.exit(1);
  }
  console.log(`${named} has chat code ${commit.code}.`);
  if (codeHash(ROOT) === commit.code) console.log('The chat function on disk has the same code.');
  const dir = path.join(ROOT, REPORTS);
  const reports = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.md') && name.includes(commit.code)) : [];
  if (reports.length === 0) {
    console.log(`No report in ${REPORTS} is on that code.`);
  } else {
    console.log(`${reports.length} report${reports.length === 1 ? '' : 's'} in ${REPORTS} on that code:`);
    for (const name of reports) console.log(`  ${name}`);
  }
  console.log(`\nThe steps to run the cases on it: node scripts/chat-eval-commit.mjs ${commit.code}`);
  process.exit(0);
}

const [wanted, ...rest] = process.argv.slice(2);
if (rest.length > 0) {
  console.error('usage: node scripts/chat-eval-commit.mjs [<code hash: 16 hex digits> | <commit>]');
  process.exit(1);
}

if (wanted === undefined) {
  const onDisk = codeHash(ROOT);
  const matches = commitsWithCode(ROOT, onDisk);
  console.log(`The chat function on disk has code ${onDisk}.`);
  if (matches.length === 0) {
    console.log('No commit has it: the files on disk differ from every commit (an edit, or a file not committed).');
  } else {
    console.log(`${matches.length} commit${matches.length === 1 ? ' has' : 's have'} it, newest first:`);
    list(matches);
  }
  process.exit(0);
}

const isCode = /^[0-9a-f]{16}$/.test(wanted);
const matches = isCode ? commitsWithCode(ROOT, wanted) : [];
if (matches.length === 0) {
  // Not a code hash any commit has: the argument may name a commit instead.
  const commit = commitOf(ROOT, wanted);
  if (commit !== null) describe(commit);
  console.log(
    isCode
      ? `No commit has code ${wanted}. Its runs were made on code that was never committed, or on a commit this clone doesn't have.`
      : `Git knows no commit ${wanted}, and it isn't a code hash: that is 16 hex digits.`
  );
  process.exit(1);
}
console.log(
  matches.length === 1
    ? `Code ${wanted} is at one commit:`
    : `Code ${wanted} is at ${matches.length} commits, newest first, all with the same chat function:`
);
list(matches);

const commit = short(matches[0].sha);
const migrations = execFileSync('git', ['diff', '--name-only', commit, '--', 'supabase/migrations'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
console.log(
  migrations.length === 0
    ? `\nsupabase/migrations is the same as at ${commit}.`
    : `\nsupabase/migrations changed since ${commit}: ${migrations.length} file${migrations.length === 1 ? '' : 's'} ` +
        `(git diff --stat ${commit} -- supabase/migrations). The older function would run against today's ` +
        'database: say so in the comparison.'
);

const dirs = CHAT_DIRS.join(' ');
console.log(`
To run the cases on it (docs/chat-eval.md, "Measuring an older version of the chat"):

  git status --short supabase/functions        must print nothing
  git restore --source=${commit} -- ${dirs}
  docker restart ${RUNTIME}
  node scripts/chat-eval-commit.mjs            must say the code on disk is ${wanted}
  node scripts/chat-eval.mjs --estimate … --label <name>, then the same with --paid
  git restore -- ${dirs}
  docker restart ${RUNTIME}
  git status --short supabase/functions        must print nothing again`);
