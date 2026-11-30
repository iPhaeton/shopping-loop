#!/usr/bin/env node
/**
 * Publishes an over-the-air update (EAS Update, task 50) to the iOS builds on one channel. It is the
 * only documented way to publish one; the README's "Over-the-air updates" says how to roll one back.
 *
 *   npm run update:staging -- --message "Fix the empty-list text"
 *   npm run update:production -- --message "…" [--dry-run] [--rollout <1–100>]
 *
 * Each channel is fixed to one EAS environment and one database:
 *
 *   channel `staging`     EAS environment `preview`     the staging project      TestFlight builds
 *   channel `production`  EAS environment `production`  the production project   App Store builds
 *
 * The bundle is exported here, checked, and only then uploaded with `eas update --skip-bundler`:
 *
 * - Metro inlines `EXPO_PUBLIC_SUPABASE_URL_CLOUD` and `…_ANON_KEY_CLOUD` into the bundle as text, so
 *   the bundle decides which database every installed app talks to. That is why an update is never
 *   republished from one channel to another with `eas update:republish`: staging's bundle on
 *   `production` would send every App Store user to the staging database.
 * - The export runs inside `eas env:exec <environment>` with every inherited `EXPO_PUBLIC_*` removed
 *   and `EXPO_NO_DOTENV=1`, so neither `.env` nor a value exported in the shell reaches it. A shell
 *   value would otherwise beat both `.env` and EAS's.
 * - `--clear` on every export, because Metro's cache can serve values inlined for the other
 *   environment.
 * - The bundle must hold its channel's Supabase ref and never `:54321`, the local stack's port. A
 *   production bundle must not hold staging's ref. Every bundle holds production's (`PRODUCTION_URL`
 *   in src/lib/supabaseTarget/constants.ts), so a staging bundle cannot be checked for its absence;
 *   staging's ref is in no source literal, so finding it proves the inlined address is staging's.
 *
 * Exits 2, with the usage line, on an unknown channel, a missing or empty `--message`, or a
 * `--rollout` outside 1–100. Exits 1, uploading nothing, without `eas` on PATH, on a production
 * publish from a tree with uncommitted changes, on a failed export or check, and on a production
 * publish not confirmed by typing `production` at a terminal. `--dry-run` stops after the check. The
 * refs come from `[remotes.staging]` and `[remotes.production]` in supabase/config.toml.
 */

import { spawnSync } from 'node:child_process';
import { accessSync, constants, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const USAGE =
  'Usage: node scripts/publish-update.mjs <staging|production> --message "<text>" [--dry-run] [--rollout <1–100>]';

/** Each channel's EAS environment (task 50, D3). */
const ENVIRONMENTS = { staging: 'preview', production: 'production' };

/** Re-enters this script inside `eas env:exec`, to run the export there. Not for typing. */
const INSIDE = '--export-inside-env-exec';

const OUT_DIR = 'dist';

/** What eas-cli 25.1.1's `buildBundlesAsync` (`build/project/publish.js`) runs with `--clear-cache`. */
const EXPORT_ARGS = ['expo', 'export', '--output-dir', OUT_DIR, '--dump-sourcemap', '--dump-assetmap', '--platform', 'ios', '--clear'];

/** The local stack's API port. A bundle holding it would point installed apps at a developer's Mac. */
const LOCAL_PORT = ':54321';

export class UsageError extends Error {}

/** The command line, minus `node` and the script, as `{ channel, environment, message, dryRun, rollout }`. */
export function parseArguments(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: {
        message: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
        rollout: { type: 'string' },
      },
    });
  } catch (error) {
    throw new UsageError(error.message);
  }
  const { positionals, values } = parsed;
  const [channel] = positionals;
  if (positionals.length !== 1 || !Object.hasOwn(ENVIRONMENTS, channel)) {
    throw new UsageError(`the channel is staging or production, not ${positionals.join(' ') || 'missing'}`);
  }
  const message = values.message?.trim() ?? '';
  if (!message) throw new UsageError('--message is required and cannot be empty');
  let rollout;
  if (values.rollout !== undefined) {
    rollout = /^\d+$/.test(values.rollout) ? Number(values.rollout) : NaN;
    if (!(rollout >= 1 && rollout <= 100)) throw new UsageError(`--rollout is a whole number from 1 to 100, not ${values.rollout}`);
  }
  return { channel, environment: ENVIRONMENTS[channel], message, dryRun: values['dry-run'], rollout };
}

/** The `project_id` under `[remotes.<remote>]` in supabase/config.toml's text. */
export function projectRef(configText, remote) {
  const lines = configText.split('\n');
  const start = lines.findIndex((line) => line.trim() === `[remotes.${remote}]`);
  if (start === -1) throw new Error(`supabase/config.toml has no [remotes.${remote}]`);
  for (const line of lines.slice(start + 1)) {
    if (line.trim().startsWith('[')) break;
    const match = /^\s*project_id\s*=\s*"([a-z0-9]+)"/.exec(line);
    if (match) return match[1];
  }
  throw new Error(`supabase/config.toml has no project_id under [remotes.${remote}]`);
}

/** The environment the export gets: nothing `EXPO_PUBLIC_*` inherited, and no `.env` read. */
export function strippedEnv(env) {
  const kept = Object.entries(env).filter(([name]) => !name.startsWith('EXPO_PUBLIC_'));
  return { ...Object.fromEntries(kept), EXPO_NO_DOTENV: '1' };
}

/** What is wrong with the environment inside `eas env:exec` for a bundle aimed at `ref`. */
export function exportEnvProblems(env, ref) {
  const problems = [];
  if (env.EXPO_NO_DOTENV !== '1') problems.push('EXPO_NO_DOTENV is not 1, so .env could reach the bundle');
  if (env.EXPO_PUBLIC_SUPABASE_TARGET !== 'cloud') {
    problems.push(`EXPO_PUBLIC_SUPABASE_TARGET is ${JSON.stringify(env.EXPO_PUBLIC_SUPABASE_TARGET)}, not "cloud"`);
  }
  const expected = `https://${ref}.supabase.co`;
  if (env.EXPO_PUBLIC_SUPABASE_URL_CLOUD?.replace(/\/+$/, '') !== expected) {
    problems.push(`EXPO_PUBLIC_SUPABASE_URL_CLOUD is ${JSON.stringify(env.EXPO_PUBLIC_SUPABASE_URL_CLOUD)}, not ${expected}`);
  }
  if (!env.EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD) problems.push('EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD is empty');
  return problems;
}

/** What is wrong with an exported bundle's text for `channel`, given both refs. */
export function bundleProblems(bundle, channel, refs) {
  const problems = [];
  if (!bundle.includes(refs[channel])) problems.push(`it does not hold ${channel}'s ref ${refs[channel]}`);
  if (channel === 'production' && bundle.includes(refs.staging)) problems.push(`it holds staging's ref ${refs.staging}`);
  if (bundle.includes(LOCAL_PORT)) problems.push(`it holds ${LOCAL_PORT}, the local stack's port`);
  return problems;
}

function fail(lines, code = 1) {
  for (const line of [lines].flat()) console.error(line);
  process.exit(code);
}

function readRefs() {
  const config = readFileSync('supabase/config.toml', 'utf8');
  const refs = { staging: projectRef(config, 'staging'), production: projectRef(config, 'production') };
  if (refs.staging === refs.production) fail(`publish-update: staging and production share the ref ${refs.staging}`);
  return refs;
}

function onPath(command) {
  return (process.env.PATH ?? '').split(path.delimiter).some((dir) => {
    try {
      accessSync(path.join(dir, command), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

function git(args) {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  if (result.status !== 0) fail([`publish-update: git ${args.join(' ')} failed:`, result.stderr]);
  return result.stdout.trimEnd();
}

/** Single-quoted for the shell `eas env:exec` runs the command in. */
function shellQuote(text) {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

function iosBundle() {
  let metadata;
  try {
    metadata = JSON.parse(readFileSync(path.join(OUT_DIR, 'metadata.json'), 'utf8'));
  } catch (error) {
    fail(`publish-update: cannot read ${OUT_DIR}/metadata.json (${error.message}); nothing was uploaded.`);
  }
  const bundle = metadata.fileMetadata?.ios?.bundle;
  if (!bundle) fail(`publish-update: ${OUT_DIR}/metadata.json names no iOS bundle; nothing was uploaded.`);
  return path.join(OUT_DIR, bundle);
}

/** Runs inside `eas env:exec`: checks the environment EAS gave it, then exports. */
function exportInside(channel) {
  if (!Object.hasOwn(ENVIRONMENTS, channel)) fail(`publish-update: ${INSIDE} takes staging or production, not ${channel}`, 2);
  const ref = readRefs()[channel];
  const problems = exportEnvProblems(process.env, ref);
  if (problems.length) {
    fail([
      `publish-update: EAS environment ${ENVIRONMENTS[channel]} does not hold the ${channel} pair; nothing was exported:`,
      ...problems.map((problem) => `  - ${problem}`),
    ]);
  }
  console.log(`publish-update: exporting the iOS bundle for ${channel}, against https://${ref}.supabase.co`);
  const result = spawnSync('npx', EXPORT_ARGS, { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

async function publish(argv) {
  let options;
  try {
    options = parseArguments(argv);
  } catch (error) {
    if (error instanceof UsageError) fail([`publish-§: ${error.message}`, USAGE], 2);
    throw error;
  }
  const { channel, environment, message, dryRun, rollout } = options;
  const refs = readRefs();

  if (!onPath('eas')) {
    fail("publish-update: eas is not on PATH. It is installed only under nvm's Node 24: put ~/.nvm/versions/node/v24.11.0/bin first on PATH.");
  }
  if (channel === 'production' && !dryRun) {
    const changes = git(['status', '--porcelain']);
    if (changes) fail(['publish-update: a production update is uploaded from a commit, and these files have changes:', changes]);
  }
  const commit = git(['rev-parse', '--short', 'HEAD']);

  rmSync(OUT_DIR, { recursive: true, force: true });
  const inner = `${shellQuote(process.execPath)} ${shellQuote(path.resolve(process.argv[1]))} ${INSIDE} ${channel}`;
  const exported = spawnSync('eas', ['env:exec', environment, inner, '--non-interactive'], {
    stdio: 'inherit',
    env: strippedEnv(process.env),
  });
  if (exported.status !== 0) fail(`publish-update: the export failed (exit ${exported.status ?? exported.signal}); nothing was uploaded.`);

  const bundlePath = iosBundle();
  const bundle = readFileSync(bundlePath, 'latin1');
  for (const name of ['staging', 'production']) {
    console.log(`publish-update: ${name} ref ${refs[name]}: ${bundle.includes(refs[name]) ? 'found' : 'absent'}`);
  }
  console.log(`publish-update: ${LOCAL_PORT}: ${bundle.includes(LOCAL_PORT) ? 'found' : 'absent'}`);
  const problems = bundleProblems(bundle, channel, refs);
  if (problems.length) {
    fail([`publish-update: ${bundlePath} failed the ${channel} check; nothing was uploaded:`, ...problems.map((problem) => `  - ${problem}`)]);
  }
  if (dryRun) {
    console.log(`publish-update: dry run passed for channel ${channel}, EAS environment ${environment}, ${bundlePath}. Nothing was uploaded.`);
    return;
  }

  const fullMessage = `${message} (${commit})`;
  if (channel === 'production') {
    console.log(['', '  channel      production', '  environment  production', `  commit       ${commit}`, `  message      ${fullMessage}`, ''].join('\n'));
    if (!process.stdin.isTTY) fail('publish-update: a production update needs the word production typed at a terminal, and there is none.');
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question('Type production to publish this to every App Store install: ');
    prompt.close();
    if (answer.trim() !== 'production') fail('publish-update: not confirmed; nothing was uploaded.');
  }

  const upload = ['update', '--skip-bundler', '--input-dir', OUT_DIR, '--channel', channel, '--environment', environment, '-p', 'ios'];
  upload.push('--message', fullMessage, '--non-interactive');
  if (rollout !== undefined) upload.push('--rollout-percentage', String(rollout));
  const uploaded = spawnSync('eas', upload, { stdio: 'inherit', env: strippedEnv(process.env) });
  process.exit(uploaded.status ?? 1);
}

async function main() {
  process.chdir(path.resolve(path.dirname(process.argv[1]), '..'));
  if (process.argv[2] === INSIDE) exportInside(process.argv[3]);
  else await publish(process.argv.slice(2));
}

if (path.basename(process.argv[1] ?? '') === 'publish-update.mjs') {
  main().catch((error) => fail(`publish-update: ${error.stack ?? error}`));
}
