#!/usr/bin/env node
/**
 * Compares two chat versions from the eval's run store (task 41 step 5, ai/tasks/41-chat-eval-store/description-step-5.md).
 * A side is one chat version with every run on it, named by a label, a version key or a code hash. It reads the
 * store, the cases and the grader only: no stack, no model, no cost.
 *
 *   node scripts/chat-eval-compare.mjs [--cases-file <path>] [--out <dir>]            the versions in the store
 *   node scripts/chat-eval-compare.mjs <A> <B> [--cases-file <path>] [--out <dir>]    A, the "before", against B
 *
 *   --cases-file   the set compared, as the runner takes it: the main set by default, or an archived one
 *   --out          the folder of the store and the reports, as the runner's: evals/chat by default
 *
 * Writes `<out>/compare-[<set>-]<A key>-vs-<B key>.md`, built again from the store each time. How to read it:
 * docs/chat-eval.md, "Comparing two versions".
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { compareMarkdown, compareStem, comparisonOf, describeVersion, sideOf, sideRecords, summaryLines, versionsIn } from './chat-eval/compare.mjs';
import { readStore } from './chat-eval/store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAIN_CASES = path.join(ROOT, 'scripts/chat-eval/cases.json');
const USAGE = 'usage: node scripts/chat-eval-compare.mjs [<A> <B>] [--cases-file <path>] [--out <dir>]';

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

let parsed;
try {
  parsed = parseArgs({ allowPositionals: true, options: { 'cases-file': { type: 'string' }, out: { type: 'string' } } });
} catch (error) {
  stop(`${error instanceof Error ? error.message : String(error)}\n${USAGE}`);
}
const { values: flags, positionals: names } = parsed;
if (names.length !== 0 && names.length !== 2) stop(USAGE);

// The set's name, as the runner works it out: none for the main set, the file's name for an archived one.
const casesFile = flags['cases-file'] ? path.resolve(flags['cases-file']) : MAIN_CASES;
if (!existsSync(casesFile)) stop(`no cases file ${flags['cases-file']}`);
const set = casesFile === MAIN_CASES ? null : path.basename(casesFile, '.json');
const cases = JSON.parse(readFileSync(casesFile, 'utf8')).cases;
const outDir = path.resolve(flags.out ?? path.join(ROOT, 'evals/chat'));

const entries = readStore(outDir);
const versions = versionsIn(entries, cases, set);

if (names.length === 0) {
  if (versions.length === 0) stop(`No run of ${set ? `the set ${set}` : 'the main set'} in ${path.join(outDir, 'runs')}.`);
  console.log(`Chat versions of ${set ? `the set ${set}` : 'the main set'} in the store, newest first:`);
  for (const found of versions) console.log(describeVersion(found));
  process.exit(0);
}

let a;
let b;
try {
  a = sideOf(versions, names[0]);
  b = sideOf(versions, names[1]);
} catch (error) {
  stop(error instanceof Error ? error.message : String(error));
}
if (a.key === b.key) stop(`"${names[0]}" and "${names[1]}" both name version ${a.key}: a comparison needs two versions.`);

const comparison = comparisonOf(sideRecords(entries, a, cases), sideRecords(entries, b, cases), cases);
const file = path.join(outDir, `${compareStem(comparison)}.md`);
writeFileSync(file, compareMarkdown(comparison));

console.log(`A ${a.key} against B ${b.key}, over the ${comparison.shared.length} cases both ran:`);
for (const line of summaryLines(comparison)) console.log(`  ${line}`);
const flagged = comparison.rows.filter((row) => row.measures.some((each) => each.flag)).length;
console.log(`  ${flagged} case${flagged === 1 ? '' : 's'} flagged as more than chance.`);
console.log(`\ncomparison: ${file.startsWith(`${ROOT}${path.sep}`) ? path.relative(ROOT, file) : file}`);
