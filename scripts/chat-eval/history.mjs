/**
 * The chat function's code at each commit (task 41 step 3, ai/tasks/41-chat-eval-store/description-step-3.md,
 * item 9 of the suggestion): a run records its chat version but no git commit, so the commit behind a
 * run is found by its code hash, worked out here from git exactly as `codeHash` works it out on disk.
 * Read-only: it never touches the working tree or the index.
 */

import { execFileSync } from 'node:child_process';

import { CHAT_DIRS, codeHashOf, isChatSource } from './store.mjs';

/** Runs git in `root` and returns its output; `input` goes to its standard input. */
function git(root, args, input = '') {
  return execFileSync('git', args, { cwd: root, input, maxBuffer: 1 << 30 });
}

/**
 * The commits `git log` lists for `revs`, newest first.
 *
 * @param {string} root
 * @param {string[]} revs
 * @returns {{ sha: string, date: string, subject: string }[]}
 */
function log(root, revs) {
  return git(root, ['log', '--format=%H%x00%cs%x00%s', ...revs])
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, date, subject] = line.split('\0');
      return { sha, date, subject };
    });
}

/**
 * Every commit on a branch, a remote or a tag, newest first. The stash is left out: its code was
 * never committed, and restoring it isn't what the steps do.
 */
function commits(root) {
  return log(root, ['--exclude=refs/stash', '--all']);
}

/**
 * Each commit's tree id for every `CHAT_DIRS` folder, `null` where it has none, read in one call.
 *
 * @param {string[]} shas
 * @returns {(string | null)[][]}
 */
function treesOf(root, shas) {
  const asked = shas.flatMap((sha) => CHAT_DIRS.map((dir) => `${sha}:${dir}`));
  if (asked.length === 0) return [];
  const answers = git(root, ['cat-file', '--batch-check=%(objectname) %(objecttype)'], `${asked.join('\n')}\n`)
    .toString('utf8')
    .split('\n')
    .slice(0, asked.length)
    .map((line) => {
      const [id, type] = line.split(' ');
      return type === 'tree' ? id : null;
    });
  return shas.map((_, index) => answers.slice(index * CHAT_DIRS.length, (index + 1) * CHAT_DIRS.length));
}

/**
 * The files of one folder's tree that the code hash covers: each one's path from the repository root
 * and its blob id.
 */
function sourcesOf(root, dir, tree) {
  return git(root, ['ls-tree', '-r', '-z', tree])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .flatMap((entry) => {
      const [meta, file] = entry.split('\t');
      const [, type, blob] = meta.split(' ');
      const full = `${dir}/${file}`;
      return type === 'blob' && isChatSource(full) ? [{ path: full, blob }] : [];
    });
}

/** Reads every blob not yet in `blobs` in one call, and adds it. */
function readBlobs(root, ids, blobs) {
  const missing = [...new Set(ids)].filter((id) => !blobs.has(id));
  if (missing.length === 0) return;
  const out = git(root, ['cat-file', '--batch'], `${missing.join('\n')}\n`);
  let at = 0;
  for (const id of missing) {
    const end = out.indexOf(0x0a, at);
    const size = Number(out.subarray(at, end).toString('utf8').split(' ')[2]);
    blobs.set(id, out.subarray(end + 1, end + 1 + size));
    at = end + 1 + size + 1;
  }
}

/**
 * The code hash of one commit's chat function, from its `CHAT_DIRS` tree ids (`null` for a folder it
 * lacks). `blobs` caches file contents across commits.
 *
 * @param {string} root
 * @param {(string | null)[]} trees
 * @param {Map<string, Buffer>} [blobs]
 */
export function codeAt(root, trees, blobs = new Map()) {
  const files = CHAT_DIRS.flatMap((dir, index) => (trees[index] ? sourcesOf(root, dir, trees[index]) : []));
  readBlobs(
    root,
    files.map((file) => file.blob),
    blobs
  );
  return codeHashOf(files.map((file) => ({ path: file.path, content: /** @type {Buffer} */ (blobs.get(file.blob)) })));
}

/**
 * Every commit that has the chat function, newest first, with its code hash. Each distinct pair of
 * folder trees is hashed once: most commits leave the function alone.
 *
 * @param {string} root
 * @returns {{ sha: string, date: string, subject: string, code: string }[]}
 */
export function commitCodes(root) {
  const all = commits(root);
  const trees = treesOf(
    root,
    all.map((commit) => commit.sha)
  );
  const byTrees = new Map();
  const blobs = new Map();
  return all.flatMap((commit, index) => {
    const pair = trees[index];
    if (!pair[0]) return [];
    const key = pair.join(' ');
    if (!byTrees.has(key)) byTrees.set(key, codeAt(root, pair, blobs));
    return [{ ...commit, code: byTrees.get(key) }];
  });
}

/** The commits whose chat function hashes to `code`, newest first. */
export function commitsWithCode(root, code) {
  return commitCodes(root).filter((commit) => commit.code === code);
}

/**
 * The commit `ref` names (a commit id, whole or abbreviated, a branch, a tag or `HEAD~2`) with its code
 * hash, which is `null` for a commit without the chat function; `null` when git knows no such commit.
 *
 * @param {string} root
 * @param {string} ref
 * @returns {{ sha: string, date: string, subject: string, code: string | null } | null}
 */
export function commitOf(root, ref) {
  let sha;
  try {
    sha = execFileSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
  } catch {
    return null;
  }
  const [commit] = log(root, ['-1', sha]);
  const [trees] = treesOf(root, [sha]);
  return { ...commit, code: trees[0] ? codeAt(root, trees) : null };
}
