import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { commitCodes, commitOf, commitsWithCode } from './history.mjs';
import { codeHash } from './store.mjs';

// Each test starts a few dozen real git processes: about a second alone, more beside the other suites.
jest.setTimeout(30_000);

describe('the commit behind a code hash', () => {
  let root: string;
  let day: number;

  /** Git in the temporary repository, with an identity and no signing, whatever the machine's config. */
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=Eval', '-c', 'user.email=eval@example.com', '-c', 'commit.gpgsign=false', ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // One day apart, so the order newest first never rests on two commits in one second.
      env: { ...process.env, GIT_AUTHOR_DATE: `2026-11-${String(day).padStart(2, '0')}T12:00:00Z`, GIT_COMMITTER_DATE: `2026-11-${String(day).padStart(2, '0')}T12:00:00Z` },
    });
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  const commit = (message: string) => {
    day += 1;
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD').trim();
  };
  /** The chat version fixture of `store.test.ts`: two chat files, a test, notes and `_shared`. */
  const theFunction = () => {
    write('supabase/functions/chat/index.ts', 'export const a = 1;\n');
    write('supabase/functions/chat/tools/index.ts', 'export const b = 2;\n');
    write('supabase/functions/_shared/supabase.ts', 'export const c = 3;\n');
  };

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'history-'));
    day = 1;
    git('init', '-q');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('finds each commit by the code hash its files had on disk, newest first', () => {
    write('README.md', 'before the function\n');
    const before = commit('before the function');
    theFunction();
    const firstCode = codeHash(root);
    const first = commit('the function');
    write('supabase/functions/chat/tools/index.test.ts', 'test\n');
    write('supabase/functions/chat/notes.md', 'notes\n');
    write('README.md', 'a change elsewhere\n');
    const sameCode = commit('a test, notes and a change elsewhere');
    write('supabase/functions/chat/tools/index.ts', 'export const b = 3;\n');
    const secondCode = codeHash(root);
    const second = commit('a change to the function');

    expect(secondCode).not.toBe(firstCode);
    expect(commitsWithCode(root, secondCode).map((found) => found.sha)).toEqual([second]);
    // A test, notes or a file outside the function leave the code as it was.
    expect(commitsWithCode(root, firstCode).map((found) => found.sha)).toEqual([sameCode, first]);
    expect(commitsWithCode(root, firstCode)[0]).toMatchObject({ date: '2026-11-04', subject: 'a test, notes and a change elsewhere' });
    // A commit before the function existed has no code at all.
    expect(commitCodes(root).map((found) => found.sha)).toEqual([second, sameCode, first]);
    expect(commitCodes(root).map((found) => found.sha)).not.toContain(before);
  });

  it('finds no commit for code never committed, stashed or not', () => {
    theFunction();
    commit('the function');
    write('supabase/functions/chat/index.ts', 'export const a = 2;\n');
    const edited = codeHash(root);
    expect(commitsWithCode(root, edited)).toEqual([]);
    git('stash', '-q');
    expect(commitsWithCode(root, edited)).toEqual([]);
  });

  it('finds a commit on another branch', () => {
    theFunction();
    commit('the function');
    git('checkout', '-q', '-b', 'older');
    write('supabase/functions/_shared/supabase.ts', 'export const c = 4;\n');
    const elsewhere = codeHash(root);
    const onBranch = commit('a change on a branch');
    git('checkout', '-q', '-');
    expect(codeHash(root)).not.toBe(elsewhere);
    expect(commitsWithCode(root, elsewhere).map((found) => found.sha)).toEqual([onBranch]);
  });

  it('reads a commit by any name git gives it, with the code its files had on disk', () => {
    write('README.md', 'before the function\n');
    const before = commit('before the function');
    theFunction();
    const code = codeHash(root);
    const first = commit('the function');
    git('tag', 'v1');
    write('supabase/functions/chat/index.ts', 'export const a = 2;\n');
    const second = commit('a change to the function');

    // A whole id, a short one, one cut to a code hash's 16 digits, a tag, a path from HEAD.
    for (const name of [first, first.slice(0, 7), first.slice(0, 16), 'v1', 'HEAD~1']) {
      expect(commitOf(root, name)).toEqual({ sha: first, date: '2026-11-03', subject: 'the function', code });
    }
    expect(commitOf(root, 'HEAD')).toMatchObject({ sha: second, code: codeHash(root) });
    // A commit from before the function has no code; a name git doesn't know is no commit.
    expect(commitOf(root, before)).toMatchObject({ sha: before, code: null });
    expect(commitOf(root, 'nope')).toBeNull();
    expect(commitOf(root, '-x')).toBeNull();
  });
});
