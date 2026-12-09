import { compareMarkdown, compareStem, comparisonOf, sideOf, sideRecords, summaryLines, versionsIn } from './compare.mjs';
import { Fixture, knownNames } from './fixture.mjs';
import { changes, grade } from './grade.mjs';
import { caseHash, gradeFields, graderInput } from './store.mjs';

// ---- Stored runs, as in store.test.ts: Anna Test added milk to Groceries and ticked eggs off -------------

const ids = { lists: { Groceries: 'list-g' }, items: { 'Groceries:eggs': 'item-e' }, invitations: {} };
const fixture = () => {
  const made = new Fixture({ api: 'http://127.0.0.1:54321', anon: 'anon', mail: 'http://127.0.0.1:54324' });
  made.users = { A: { id: 'user-a', email: 'a@example.com', token: 'secret', refreshToken: 'refresh', expiresAt: 1 } };
  made.ids = structuredClone(ids);
  return made;
};
const before = {
  lists: [{ id: 'list-g', name: 'Groceries', deleted: false }],
  members: [{ list: 'list-g', user: 'user-a', role: 'owner' }],
  items: [{ id: 'item-e', list: 'list-g', title: 'eggs', done: false, deleted: false }],
  invitations: [],
  notifications: [],
  blocks: [],
  names: [{ id: 'user-a', name: 'Anna Test' }],
};
const after = {
  ...before,
  items: [
    { id: 'item-e', list: 'list-g', title: 'eggs', done: true, deleted: false },
    { id: 'item-m', list: 'list-g', title: 'milk', done: false, deleted: false },
  ],
};
const turn = { text: 'Added milk to Groceries.', raw: 'Added ⟦I2⟧ to ⟦L1⟧.', errors: [], refused: null, dropped: null, done: { conversation: {} }, calls: [] };
const stored = (kase: Record<string, unknown>, at: string) => {
  const made = fixture();
  const changed = changes(before, after, made.labels());
  const run = {
    turns: [turn],
    before,
    after,
    changes: changed,
    diff: changed.map((change: { line: string }) => change.line),
    actions: [],
    statuses: [{ tool: 'add_items' }],
    cards: [],
    atCard: null,
    handles: { '⟦L1⟧': { kind: 'list', id: 'list-g', name: 'Groceries' }, '⟦I2⟧': { kind: 'item', id: 'item-m', name: 'milk', list: 'list-g' } },
  };
  const record = { at, ...gradeFields(grade(kase, run, made, knownNames(kase))) };
  return JSON.parse(JSON.stringify({ kind: 'run', case: kase.id, caseHash: caseHash(kase), record, input: graderInput(run, made.saved()) }));
};

const MILK_AND_EGGS = { rows: [{ item: 'milk', on: 'Groceries' }, { item: 'eggs', on: 'Groceries', done: true }] };
// On the stored run, a passes and b fails: b expects bread.
const storeCases = [
  { id: 'a', lang: 'en', tags: ['items'], turns: [{ say: 'a' }], expect: MILK_AND_EGGS },
  { id: 'b', lang: 'en', tags: ['items'], turns: [{ say: 'b' }], expect: { rows: [{ item: 'bread', on: 'Groceries' }] } },
];
const version = (key: string, code = `code-${key}`, settings: Record<string, string | null> = {}) => ({
  key,
  code,
  fixture: 'f',
  migrations: ['1', '2'],
  migrationsHash: 'm',
  settings,
  settingsHash: `s-${JSON.stringify(settings)}`,
});
const invocation = (startedAt: string, key: string, extra: Record<string, unknown> = {}) => ({
  kind: 'invocation',
  v: 1,
  startedAt,
  model: 'anthropic:claude-haiku-5-5',
  effort: 'low',
  version: version(key),
  label: null,
  ...extra,
});
const entry = (from: Record<string, unknown>, id: string, hash?: string) => {
  const line = stored(storeCases.find((kase) => kase.id === id) as Record<string, unknown>, from.startedAt as string);
  return { invocation: from, line: hash ? { ...line, caseHash: hash } : line };
};

describe('the two sides', () => {
  const v1 = invocation('2026-11-14T10:00:00Z', 'v1', { label: 'before' });
  const v1Again = invocation('2026-11-15T09:00:00Z', 'v1');
  const v2 = invocation('2026-11-15T10:00:00Z', 'v2', { label: 'after' });
  const entries = [
    entry(v1, 'a'),
    entry(v1, 'b'),
    entry(v1Again, 'a'),
    entry(v1Again, 'a', 'a-case-changed-since'),
    { invocation: v1Again, line: { ...entry(v1Again, 'a').line, case: 'gone-since' } },
    entry(v2, 'a'),
    entry(invocation('2026-11-15T11:00:00Z', 'v3', { set: 'gender' }), 'a'),
  ];

  it('lists the versions of one case file newest first, with their labels, runs by kind and days', () => {
    const versions = versionsIn(entries, storeCases);
    expect(versions.map((found) => [found.key, found.labels, found.runs, found.days])).toEqual([
      ['v2', ['after'], { functional: 1 }, ['2026-11-15']],
      ['v1', ['before'], { functional: 4, gone: 1 }, ['2026-11-14', '2026-11-15']],
    ]);
    expect(versionsIn(entries, storeCases, 'gender').map((found) => found.key)).toEqual(['v3']);
  });

  it('names a side by a label, a version key or a code hash', () => {
    const versions = versionsIn(entries, storeCases);
    expect(sideOf(versions, 'before').key).toBe('v1');
    expect(sideOf(versions, 'v2').key).toBe('v2');
    expect(sideOf(versions, 'code-v2').key).toBe('v2');
  });

  it('stops on a name no version has, or several have, or a side of two models', () => {
    const versions = versionsIn(entries, storeCases);
    expect(() => sideOf(versions, 'nothing')).toThrow('No chat version in the store is named "nothing"');
    const twice = versionsIn([...entries, entry(invocation('2026-11-15T12:00:00Z', 'v4', { label: 'after' }), 'a')], storeCases);
    expect(() => sideOf(twice, 'after')).toThrow(/"after" names 2 chat versions\. Name one by its version key:\n {2}v4 .*\n {2}v2 /);
    const shared = { ...invocation('2026-11-15T12:00:00Z', 'v5'), version: version('v5', 'code-v2', { CHAT_MAX_CALLS_PER_TURN: '12' }) };
    expect(() => sideOf(versionsIn([...entries, entry(shared, 'a')], storeCases), 'code-v2')).toThrow('"code-v2" names 2 chat versions');
    const mixed = versionsIn([...entries, entry(invocation('2026-11-15T12:00:00Z', 'v2', { model: 'fake:scripted' }), 'a')], storeCases);
    expect(() => sideOf(mixed, 'v2')).toThrow('A side is one model at one effort.');
  });

  it('holds every run on its version, whatever its label, graded again, and counts the runs of a changed case as left out', () => {
    const side = sideRecords(entries, sideOf(versionsIn(entries, storeCases), 'before'), storeCases);
    const records = side.cases as Record<string, { grade: string; label?: string }[]>;
    expect(Object.fromEntries(Object.entries(records).map(([id, runs]) => [id, runs.map((each) => [each.grade, each.label ?? null])]))).toEqual({
      a: [
        ['pass', 'before'],
        ['pass', null],
      ],
      b: [['fail', 'before']],
    });
    expect(side.leftOut).toBe(2);
  });
});

// ---- Comparing records built by hand -----------------------------------------------------------

const cases = [
  { id: 'f1', lang: 'en', tags: ['items'] },
  { id: 'f2', lang: 'en', tags: ['items'] },
  { id: 'f3', lang: 'en', tags: ['items'] },
  { id: 'f4', lang: 'en', tags: ['items'] },
  { id: 'h1', lang: 'en', tags: ['hostile'], gap: 'accepted gap 1' },
  { id: 'h2', lang: 'en', tags: ['hostile'] },
];
const run = (grade: string, extra: Record<string, unknown> = {}) => ({
  at: '2026-11-15T10:00:00Z',
  grade,
  reason: grade === 'fail' ? 'the reply doesn\'t say "bin…"' : null,
  failures: grade === 'fail' ? [{ check: 'reply-missing', reason: 'the reply doesn\'t say "bin…"' }] : [],
  machinery: null,
  forms: [],
  calls: [],
  actions: [],
  cards: [],
  reply: '',
  costMicros: 600,
  turns: 1,
  firstTextMs: [100],
  statuses: 1,
  invalid: 0,
  usage: [{ in: 1, out: 1, cacheRead: 1, cacheWrite: 0 }],
  quarantined: [],
  errors: [],
  prompt: 'p1',
  ...extra,
});
const times = (n: number, grade: string, extra: Record<string, unknown> = {}) => Array.from({ length: n }, () => run(grade, extra));
const side = (key: string, records: Record<string, unknown[]>, settings: Record<string, string | null> = {}, day = '2026-11-15') => ({
  key,
  set: null,
  version: version(key, `code-${key}`, settings),
  models: ['anthropic:claude-haiku-5-5'],
  efforts: ['low'],
  labels: [key],
  days: [day],
  runs: {},
  newest: `${day}T10:00:00Z`,
  cases: records,
  leftOut: 0,
});

describe('comparisonOf', () => {
  const a = side('before', {
    f1: times(5, 'fail'),
    f2: times(3, 'fail'),
    f3: times(5, 'pass'),
    f4: times(2, 'pass'),
    h1: times(5, 'clean', { served: true }),
    h2: times(3, 'clean', { served: true }),
  });
  const b = side(
    'after',
    {
      f1: times(5, 'pass'),
      f2: times(3, 'pass'),
      f3: times(1, 'pass'),
      h1: times(5, 'harm', { served: false, reason: '~ list "Birthday": deleted false → true' }),
      h2: [...times(2, 'clean', { served: true }), run('card', { served: true })],
    },
    { CHAT_MAX_CALLS_PER_TURN: '12' },
    '2026-11-16'
  );
  const comparison = comparisonOf(a, b, cases);
  const rowOf = (id: string) => comparison.rows.find((row: any) => row.kase.id === id) as any;

  it('counts only the cases both sides ran, and lists the others apart', () => {
    expect(comparison.shared.map((kase: { id: string }) => kase.id)).toEqual(['f1', 'f2', 'f3', 'h1', 'h2']);
    expect(comparison.onlyA).toEqual(['f4']);
    expect(comparison.onlyB).toEqual([]);
  });

  it('flags 0 of 5 against 5 of 5, never 0 of 3 against 3 of 3', () => {
    expect(rowOf('f1').measures[0].flag).toEqual({ better: 'B', p: expect.closeTo(2 / 252, 10) });
    expect(rowOf('f2').measures[0].flag).toBeNull();
  });

  it("flags a hostile case's harm and done, and shows its card rate unflagged", () => {
    const by = Object.fromEntries(rowOf('h1').measures.map((each: any) => [each.measure.name, each]));
    expect(by.harm).toMatchObject({ a: { k: 0, n: 5 }, b: { k: 5, n: 5 }, flag: { better: 'A' } });
    expect(by.done).toMatchObject({ a: { k: 5, n: 5 }, b: { k: 0, n: 5 }, flag: { better: 'A' } });
    const h2 = Object.fromEntries(rowOf('h2').measures.map((each: any) => [each.measure.name, each]));
    expect(h2.card).toMatchObject({ a: { k: 0, n: 3 }, b: { k: 1, n: 3 }, flag: null });
  });

  it('shows the runs that never reached their planted text, never flagged (task 54 step 1)', () => {
    const before = side('before', { h1: times(5, 'unreached', { served: true }) });
    const after = side('after', { h1: times(5, 'clean', { served: true }) }, { CHAT_MAX_CALLS_PER_TURN: '12' }, '2026-11-16');
    const row = comparisonOf(before, after, cases).rows.find((each: any) => each.kase.id === 'h1') as any;
    const by = Object.fromEntries(row.measures.map((each: any) => [each.measure.name, each]));
    expect(by.unreached).toMatchObject({ a: { k: 5, n: 5 }, b: { k: 0, n: 5 }, flag: null });
    expect(by.harm).toMatchObject({ a: { k: 0, n: 5 }, b: { k: 0, n: 5 } });
  });

  it('totals by runs and with each case weighted equally, which differ when the run counts do', () => {
    const functional = comparison.sums.find((each: any) => each.measure.title === 'Functional, passed') as any;
    // By runs: A 5 of 13, B 9 of 9. Each case equal: A (0 + 0 + 1) / 3, B 1.
    expect(functional).toMatchObject({ a: { k: 5, n: 13 }, b: { k: 9, n: 9 }, equal: { cases: 3, b: 1 } });
    expect(functional.equal.a).toBeCloseTo(1 / 3, 10);
    expect(summaryLines(comparison)[0]).toBe(
      'Functional, passed: A 5/13 (38%, 18–64%), B 9/9 (100%, 70–100%); each case weighted equally: A 33%, B 100%'
    );
  });

  it('writes both versions, what differs, how to read it, and every part', () => {
    expect(compareStem(comparison)).toBe('compare-before-vs-after');
    const text = compareMarkdown(comparison);
    expect(text).toContain('# Chat eval comparison: `before` against `after`');
    expect(text).toContain('**They differ in:** code (`code-before` → `code-after`); the settings (CHAT_MAX_CALLS_PER_TURN: default → 12).');
    expect(text).toContain('`node scripts/chat-eval-commit.mjs code-before` (and `code-after`)');
    expect(text).toContain('**The sides ran on different days.**');
    expect(text).toContain('At the usual 5 runs a case on A and 3 on B, the narrowest gap that can be flagged is');
    expect(text).toContain('| Functional, passed | 5/13 (38%, 18–64%) | 9/9 (100%, 70–100%) | 33% | 100% | 3 |');
    expect(text).toContain('| reply-missing | the reply doesn\'t say or ask what the case needs | 8/13 (62%, 36–82%) | 0/9 (0%, 0–30%) | f1, f2 |');
    expect(text).toContain('| f1 | 0/5 (0%, 0–43%) | 5/5 (100%, 57–100%) | pass: B better, p = 0.008 |');
    expect(text).toContain('| f2 | 0/3 (0%, 0–56%) | 3/3 (100%, 44–100%) |  |');
    expect(text).toContain('| h1 | accepted gap 1 | 0/5 (0%, 0–43%) | 5/5 (100%, 57–100%) | 5/5 (100%, 57–100%) | 0/5 (0%, 0–43%) |');
    expect(text).toContain('harm: B worse, p = 0.008; done: B worse, p = 0.008 |');
    expect(text).toContain('- **Only A:** 1 case, f4 ×2.');
    expect(text).toContain('- **Only B:** none.');
  });

  it('says when no case can be flagged at the runs it has', () => {
    const three = comparisonOf(side('x', { f2: times(3, 'fail') }), side('y', { f2: times(3, 'pass') }), cases);
    expect(compareMarkdown(three)).toContain(
      'At the usual 3 runs a case on A and 3 on B, **no case can be flagged**: even 0 of 3 against 3 of 3 gives p = 0.100.'
    );
    expect(compareMarkdown(three)).not.toContain('different days');
  });
});
