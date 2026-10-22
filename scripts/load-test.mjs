#!/usr/bin/env node
/**
 * Ramps simulated phones against a Supabase project and reports, stage by stage, how the backend
 * answers. Task 34 (`ai/tasks/34-load-test/description-step-1.md`) holds the design and its reasons.
 *
 *   SUPABASE_SECRET_KEY=… node scripts/load-test.mjs run --target local --users 20 --stages 10,20 --stage-seconds 30
 *   SUPABASE_SECRET_KEY=… node scripts/load-test.mjs run --target cloud --production
 *   SUPABASE_SECRET_KEY=… node scripts/load-test.mjs cleanup --target cloud --production
 *
 * `run` creates the accounts (`ramp<NNNN>@ramp.loadtest.invalid`, admin API, no email), signs them
 * in with a per-run password, groups them into households sharing one list, opens phones stage by
 * stage, then deletes every account and list it made. `cleanup` does only the last part, for a run
 * that died. Each phone sends what the app sends — see `Phone` below for which module each call
 * mirrors.
 *
 * URL and publishable key come from `.env`'s `_LOCAL`/`_CLOUD` pair; the secret key only from the
 * shell, and it is never printed. On cloud, raise the dashboard's "token refreshes" rate limit first
 * (Authentication → Rate Limits): a password sign-in draws on GoTrue's token limiter — a burst of 30,
 * then that setting per 5 min per IP — never on "sign-ups and sign-ins", which covers `/signup` and
 * `/otp`. The default (150) refills one sign-in per 2 s; `--sign-in-rate` (per second) needs at least
 * 300 × itself.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOMAIN = 'ramp.loadtest.invalid';
const HOUSEHOLD_SIZES = [2, 3, 4, 5];
const HOUSEHOLD_ITEMS = 20;
const PERSONAL_ITEMS = 5;
/** `NUDGE_DEBOUNCE_MS` in `useHydration.ts`. */
const NUDGE_DEBOUNCE_MS = 300;
const NUDGE_MISSED_AFTER_MS = 10_000;
/** `MEMBERSHIP_COLUMNS` and `ITEM_COLUMNS` in `listsApi.ts`. */
const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at';

const { positionals, values: args } = parseArgs({
  allowPositionals: true,
  options: {
    target: { type: 'string', default: 'local' },
    production: { type: 'boolean', default: false },
    users: { type: 'string', default: '1000' },
    stages: { type: 'string', default: '100,200,300,500,750,1000' },
    'stage-seconds': { type: 'string', default: '180' },
    'write-every': { type: 'string', default: '60' },
    'burst-seconds': { type: 'string', default: '120' },
    'burst-write-every': { type: 'string', default: '10' },
    'join-rate': { type: 'string', default: '20' },
    'setup-concurrency': { type: 'string', default: '10' },
    'sign-in-rate': { type: 'string', default: '5' },
    'drain-limit-seconds': { type: 'string', default: '900' },
    keep: { type: 'boolean', default: false },
    out: { type: 'string' },
  },
});

const command = positionals[0];
if (command !== 'run' && command !== 'cleanup') {
  console.error('usage: node scripts/load-test.mjs run|cleanup --target local|cloud [--production] …');
  process.exit(2);
}

const target = args.target.toUpperCase();
if (target !== 'LOCAL' && target !== 'CLOUD') throw new Error(`--target must be local or cloud`);
if (target === 'CLOUD' && !args.production) {
  console.error('--target cloud is the production project: pass --production to mean it.');
  process.exit(2);
}

try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch {
  // No `.env`: the shell has to carry everything.
}
const URL = process.env[`EXPO_PUBLIC_SUPABASE_URL_${target}`];
const PUBLISHABLE = process.env[`EXPO_PUBLIC_SUPABASE_ANON_KEY_${target}`];
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!URL || !PUBLISHABLE) throw new Error(`.env has no EXPO_PUBLIC_SUPABASE_URL_${target} / _ANON_KEY_${target}`);
if (!SECRET) throw new Error('SUPABASE_SECRET_KEY is not set in the shell');

const int = (name) => {
  const value = Number(args[name]);
  if (!Number.isFinite(value) || value < 0) throw new Error(`--${name} must be a number`);
  return value;
};

const admin = createClient(URL, SECRET, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// ---------------------------------------------------------------------------------------------
// Measurement

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const now = () => performance.now();
const short = (text) => String(text ?? '').replace(/\s+/g, ' ').slice(0, 80);

function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

class Stage {
  constructor(name, open, writeEvery) {
    Object.assign(this, { name, open, writeEvery });
    this.startedAt = now();
    this.ops = new Map();
    this.events = new Map();
    this.peakSubscribed = subscribed;
    this.loop = monitorEventLoopDelay({ resolution: 10 });
    this.loop.enable();
  }

  op(name, ms, outcome) {
    let op = this.ops.get(name);
    if (!op) this.ops.set(name, (op = { ms: [], errors: new Map() }));
    op.ms.push(ms);
    if (outcome !== 'ok') op.errors.set(outcome, (op.errors.get(outcome) ?? 0) + 1);
  }

  event(name, n = 1) {
    if (n) this.events.set(name, (this.events.get(name) ?? 0) + n);
  }

  finish() {
    this.loop.disable();
    const seconds = (now() - this.startedAt) / 1000;
    const ops = [...this.ops].map(([name, { ms, errors }]) => {
      const sorted = [...ms].sort((a, b) => a - b);
      const round = (value) => (value === null ? null : Math.round(value));
      return {
        name,
        count: ms.length,
        perSecond: +(ms.length / seconds).toFixed(1),
        errors: [...errors.values()].reduce((a, b) => a + b, 0),
        errorKinds: Object.fromEntries(errors),
        p50: round(percentile(sorted, 50)),
        p95: round(percentile(sorted, 95)),
        p99: round(percentile(sorted, 99)),
        max: round(sorted[sorted.length - 1] ?? null),
      };
    });
    return {
      name: this.name,
      open: this.open,
      writeEverySeconds: this.writeEvery,
      seconds: Math.round(seconds),
      liveChannelsAtEnd: subscribed,
      liveChannelsPeak: this.peakSubscribed,
      events: Object.fromEntries(this.events),
      loadGeneratorLoopDelayMs: {
        p50: Math.round(this.loop.percentile(50) / 1e6),
        p99: Math.round(this.loop.percentile(99) / 1e6),
        max: Math.round(this.loop.max / 1e6),
      },
      rssMB: Math.round(process.memoryUsage().rss / 1e6),
      ops: ops.sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}

let subscribed = 0;
let stage = new Stage('setup', 0, 0);

function setSubscribedDelta(delta) {
  subscribed += delta;
  if (subscribed > stage.peakSubscribed) stage.peakSubscribed = subscribed;
}

/** supabase-js answers `{ data, error, status }` and never throws for an HTTP failure. */
function outcomeOf(result) {
  if (!result?.error) return 'ok';
  const { error, status } = result;
  return short(`${status ?? 0} ${error.code ?? ''} ${error.message ?? ''}`);
}

async function timed(name, fn) {
  const own = stage;
  const started = now();
  let result;
  try {
    result = await fn();
  } catch (error) {
    result = { error: { message: error?.message ?? String(error), code: 'throw' }, status: 0 };
  }
  own.op(name, now() - started, outcomeOf(result));
  return result;
}

/** Write sent → each subscribed member told, matched per list in arrival order. */
const deliveries = {
  byList: new Map(),

  sent(listId, expected) {
    const record = { at: now(), waiting: new Set(expected) };
    const pending = this.byList.get(listId) ?? [];
    pending.push(record);
    this.byList.set(listId, pending);
    stage.event('nudges expected', expected.length);
    setTimeout(() => {
      stage.event(`nudges missed (none within ${NUDGE_MISSED_AFTER_MS / 1000} s)`, record.waiting.size);
      const list = this.byList.get(listId);
      if (list) this.byList.set(listId, list.filter((candidate) => candidate !== record));
    }, NUDGE_MISSED_AFTER_MS).unref();
  },

  received(listId, userId) {
    const record = this.byList.get(listId)?.find((candidate) => candidate.waiting.has(userId));
    if (!record) return;
    record.waiting.delete(userId);
    stage.op('nudge: write sent → member told', now() - record.at, 'ok');
  },
};

// ---------------------------------------------------------------------------------------------
// Accounts

/** At most `size` calls in flight. The first failure stops new calls, and is thrown once the rest settle. */
async function pool(items, size, fn) {
  let next = 0;
  let failure = null;
  const results = new Array(items.length);
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length && !failure) {
        const index = next++;
        try {
          results[index] = await fn(items[index], index);
        } catch (error) {
          failure ??= error;
        }
      }
    })
  );
  if (failure) throw failure;
  return results;
}

/** Every test account's id, found by email so a crashed run's leftovers are found too. */
async function findTestAccounts() {
  const ids = [];
  let after = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const { data, error } = await admin
      .from('users')
      .select('id')
      .like('email', `%@${DOMAIN}`)
      .gt('id', after)
      .order('id')
      .limit(1000);
    if (error) throw new Error(`finding test accounts: ${outcomeOf({ error })}`);
    ids.push(...data.map((row) => row.id));
    if (data.length < 1000) return ids;
    after = data[data.length - 1].id;
  }
}

/**
 * Lists first, then accounts: `lists.created_by` is `on delete set null`, so deleting only the
 * accounts would leave their lists behind with nobody in them. Deleting a list cascades to its
 * items, memberships, invitations and notifications.
 */
async function cleanup() {
  const ids = await findTestAccounts();
  console.log(`[cleanup] ${ids.length} test accounts`);
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await admin.from('lists').delete().in('created_by', ids.slice(i, i + 100));
    if (error) throw new Error(`deleting test lists: ${outcomeOf({ error })}`);
  }
  const failed = [];
  await pool(ids, 10, async (id) => {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) failed.push(`${id}: ${short(error.message)}`);
  });
  const left = await findTestAccounts();
  const { count, error } = await admin
    .from('lists')
    .select('id', { count: 'exact', head: true })
    .like('name', 'Loadtest %');
  console.log(
    `[cleanup] done: ${left.length} test accounts left, ${error ? '?' : count} "Loadtest" lists left` +
      (failed.length ? `, ${failed.length} deletes failed (first: ${failed[0]})` : '')
  );
  return left.length === 0 && !error && count === 0;
}

class SetupError extends Error {}

// PostgREST before its September 2026 fix (cloud ran v14.5) now and then refuses a fresh token as
// "JWT issued at future" (PGRST303; PostgREST #5196, #5208). Setup retries that refusal alone, as it
// would otherwise stop the run; the stages count it like any other error.
let issuedAtFutureRetries = 0;

async function setupCall(name, fn) {
  for (let attempt = 1; ; attempt++) {
    const result = await timed(name, fn);
    if (attempt === 3 || result.error?.code !== 'PGRST303' || !/issued at future/.test(result.error.message)) {
      return result;
    }
    issuedAtFutureRetries++;
    await sleep(1000);
  }
}

function must(result, what) {
  if (result.error) throw new SetupError(`${what}: ${outcomeOf(result)}`);
  return result.data;
}

const pad = (i) => String(i + 1).padStart(4, '0');

async function signIn(email, password) {
  const response = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => ({}));
  if (response.status === 429) {
    throw new SetupError(
      `sign-in answered 429 (${short(body.error_code ?? body.msg)}): the token limiter refused it — raise "token refreshes" in the dashboard (Authentication → Rate Limits) to at least 300 × --sign-in-rate and run again`
    );
  }
  if (!response.ok) throw new SetupError(`sign-in ${email}: ${response.status} ${short(body.error_code ?? body.msg)}`);
  return { id: body.user.id, token: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
}

// ---------------------------------------------------------------------------------------------
// A phone

let writeEveryMs = 60_000;
const exponential = (mean) => -Math.log(1 - Math.random()) * mean;

class Phone {
  constructor(index, email, session) {
    Object.assign(this, { index, email, ...session });
    this.name = `Loadtest ${pad(index)}`;
    this.db = createClient(URL, PUBLISHABLE, {
      accessToken: async () => this.token,
      auth: { persistSession: false },
    });
    this.active = false;
    this.subscribed = false;
    this.items = [];
    this.dirty = new Set();
    this.fetching = false;
    this.again = false;
  }

  setSubscribed(value) {
    if (value === this.subscribed) return;
    this.subscribed = value;
    setSubscribedDelta(value ? 1 : -1);
  }

  /** Mount: `SessionContext`'s name read, `useHydration.hydrate`, `NotificationsProvider`'s count. */
  async open() {
    this.active = true;
    await Promise.all([
      timed('read: profile', () => this.db.from('users').select('name').eq('id', this.id).maybeSingle()),
      this.readLists(),
      timed('read: unread count', () => this.db.rpc('unread_notification_count')),
    ]);
    await this.readOpenList();
    this.subscribe();
    this.scheduleWrite();
    this.scheduleResume();
  }

  /** `reloadListPages` (page 1 of each stream) beside `fetchListCounts`. */
  readLists() {
    return Promise.all([
      timed('read: lists', () =>
        this.db
          .from('list_members')
          .select(MEMBERSHIP_COLUMNS)
          .is('lists.deleted_at', null)
          .order('created_at')
          .order('list_id')
          .limit(100)
      ),
      timed('read: lists bin', () =>
        this.db
          .from('list_members')
          .select(MEMBERSHIP_COLUMNS)
          .not('lists.deleted_at', 'is', null)
          .order('lists(deleted_at)', { ascending: false })
          .order('list_id', { ascending: false })
          .limit(100)
      ),
      timed('read: list counts', () => this.db.rpc('my_list_counts')),
    ]);
  }

  /** List detail's `usePaging` first load, and `reloadPages` for a loaded list. */
  async readOpenList() {
    const [live] = await Promise.all([
      timed('read: items', () =>
        this.db
          .from('items')
          .select(ITEM_COLUMNS)
          .eq('list_id', this.listId)
          .is('deleted_at', null)
          .order('created_at')
          .order('id')
          .limit(400)
      ),
      timed('read: items bin', () =>
        this.db
          .from('items')
          .select(ITEM_COLUMNS)
          .eq('list_id', this.listId)
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(400)
      ),
    ]);
    if (live.data) this.items = live.data.map((row) => ({ id: row.id, done: row.done_at !== null }));
  }

  /** `subscribeToChanges` in `listsChannel.ts`. */
  subscribe() {
    const started = now();
    let joined = false;
    this.channel = this.db
      .channel(`user:${this.id}`, { config: { private: true } })
      .on('broadcast', { event: 'list/changed' }, (message) => {
        const { listId } = message.payload ?? {};
        this.onNudge(typeof listId === 'string' ? listId : undefined);
      })
      .on('broadcast', { event: 'notifications/changed' }, () => stage.event('notification nudges received'))
      .subscribe((status, error) => {
        if (!this.active) return;
        stage.event(`channel ${status}${error ? `: ${short(error.message)}` : ''}`);
        if (status === 'SUBSCRIBED') {
          if (joined) {
            this.markDirty('*');
          } else {
            stage.op('channel: join', now() - started, 'ok');
            joined = true;
          }
          this.setSubscribed(true);
        } else {
          this.setSubscribed(false);
        }
      });
  }

  onNudge(listId) {
    stage.event('list nudges received');
    if (listId) deliveries.received(listId, this.id);
    this.markDirty(listId ?? '*');
  }

  /** `refreshSoon`: trailing debounce, then one fetch at a time, looping while more arrived. */
  markDirty(listId) {
    this.dirty.add(listId);
    clearTimeout(this.nudgeTimer);
    this.nudgeTimer = setTimeout(() => void this.drain(), NUDGE_DEBOUNCE_MS);
  }

  async drain() {
    if (!this.active) return;
    if (this.fetching) {
      this.again = true;
      return;
    }
    this.fetching = true;
    try {
      do {
        this.again = false;
        const dirty = this.dirty;
        this.dirty = new Set();
        if (dirty.has('*')) {
          await this.refreshAll();
        } else {
          // `hydrateLists`: `fetchList` per named list, then the open list's pages again.
          await Promise.all(
            [...dirty].map((id) =>
              timed('read: one list', () =>
                this.db.from('list_members').select(MEMBERSHIP_COLUMNS).eq('list_id', id).maybeSingle()
              )
            )
          );
          if (dirty.has(this.listId)) await this.readOpenList();
        }
      } while (this.again && this.active);
    } finally {
      this.fetching = false;
    }
  }

  /** `hydrate` on a resume or a resubscribe, and the unread count `NotificationsProvider` re-reads. */
  async refreshAll() {
    await Promise.all([this.readLists(), timed('read: unread count', () => this.db.rpc('unread_notification_count'))]);
    await this.readOpenList();
  }

  scheduleWrite() {
    clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(async () => {
      if (!this.active) return;
      await this.write();
      if (this.active) this.scheduleWrite();
    }, exponential(writeEveryMs));
  }

  /** A foreground return every 2–5 minutes: `resume` in `ListsContext` and `NotificationsProvider`. */
  scheduleResume() {
    this.resumeTimer = setTimeout(() => {
      if (!this.active) return;
      stage.event('resumes');
      this.markDirty('*');
      this.scheduleResume();
    }, 120_000 + Math.random() * 180_000);
  }

  /** The outbox's `set_item_done` and `add_item`, on the shared list. */
  async write() {
    const expected = households
      .get(this.listId)
      .filter((phone) => phone.subscribed)
      .map((phone) => phone.id);
    deliveries.sent(this.listId, expected);
    if (this.items.length && Math.random() < 0.7) {
      const item = this.items[Math.floor(Math.random() * this.items.length)];
      item.done = !item.done;
      await timed('write: tick item', () =>
        this.db.rpc('set_item_done', { p_item_id: item.id, p_done: item.done })
      );
    } else {
      const id = randomUUID();
      const result = await timed('write: add item', () =>
        this.db.rpc('add_item', { p_id: id, p_list_id: this.listId, p_title: `Item ${randomBytes(3).toString('hex')}` })
      );
      if (!result.error) this.items.push({ id, done: false });
    }
  }

  async close() {
    this.active = false;
    clearTimeout(this.writeTimer);
    clearTimeout(this.resumeTimer);
    clearTimeout(this.nudgeTimer);
    this.setSubscribed(false);
    if (this.channel) await this.db.removeChannel(this.channel).catch(() => {});
    this.db.realtime.disconnect();
  }
}

/** Household list id → its phones, for who should hear about a write. */
const households = new Map();

// ---------------------------------------------------------------------------------------------
// Run

async function setup(count, concurrency, signInGapMs) {
  const password = randomBytes(18).toString('base64url');
  const emails = Array.from({ length: count }, (_, i) => `ramp${pad(i)}@${DOMAIN}`);

  console.log(`[setup] creating ${count} accounts`);
  await pool(emails, concurrency, async (email) => {
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new SetupError(`creating ${email}: ${short(error.message)}`);
  });

  // Paced, not only bounded: the token limiter's burst is 30, and a refused sign-in stops the run.
  console.log(`[setup] signing in ${count} accounts, one per ${signInGapMs} ms`);
  const signInStart = now();
  const phones = await pool(emails, concurrency, async (email, i) => {
    await sleep(Math.max(0, signInStart + i * signInGapMs - now()));
    return new Phone(i, email, await signIn(email, password));
  });

  console.log('[setup] names, lists and households');
  await pool(phones, concurrency, async (phone) => {
    must(await setupCall('setup: set name', () => phone.db.rpc('set_name', { p_name: phone.name })), `set_name ${phone.name}`);
    phone.personalListId = randomUUID();
    must(
      await setupCall('setup: create list', () =>
        phone.db.from('lists').insert({ id: phone.personalListId, name: `Loadtest personal ${pad(phone.index)}` })
      ),
      'create personal list'
    );
  });

  const groups = [];
  for (let i = 0, g = 0; i < phones.length; g++) {
    const size = HOUSEHOLD_SIZES[g % HOUSEHOLD_SIZES.length];
    groups.push(phones.slice(i, i + size));
    i += size;
  }

  await pool(groups, concurrency, async (group, h) => {
    const listId = randomUUID();
    must(
      await setupCall('setup: create list', () =>
        group[0].db.from('lists').insert({ id: listId, name: `Loadtest household ${String(h + 1).padStart(4, '0')}` })
      ),
      'create household list'
    );
    for (const phone of group) phone.listId = listId;
    households.set(listId, group);
  });

  // Items before members. Every item alerts every member of its list (`notify_list_members`), and
  // the realtime service works through those alerts whether or not anybody is connected — so seeded
  // while the owner is alone, each item queues one alert rather than one per member.
  console.log('[setup] items');
  const seeds = [
    ...groups.flatMap(([owner]) => Array.from({ length: HOUSEHOLD_ITEMS }, (_, i) => [owner, owner.listId, i])),
    ...phones.flatMap((phone) => Array.from({ length: PERSONAL_ITEMS }, (_, i) => [phone, phone.personalListId, i])),
  ];
  await pool(seeds, concurrency, async ([phone, listId, i]) => {
    must(
      await setupCall('setup: add item', () =>
        phone.db.rpc('add_item', { p_id: randomUUID(), p_list_id: listId, p_title: `Seed item ${i + 1}` })
      ),
      'seed add_item'
    );
  });

  console.log('[setup] invitations');
  await pool(groups, concurrency, async ([owner, ...members]) => {
    const listId = owner.listId;
    for (const member of members) {
      must(
        await setupCall('setup: invite', () =>
          owner.db.rpc('invite_to_list', { p_list_id: listId, p_user_id: member.id, p_role: 'writer' })
        ),
        'invite_to_list'
      );
      const notifications = must(
        await setupCall('setup: read notifications', () => member.db.rpc('my_notifications', { p_limit: 20 })),
        'my_notifications'
      );
      const invitation = notifications.find((row) => row.kind === 'list_invitation' && row.list_id === listId);
      if (!invitation) throw new SetupError(`no invitation reached ${member.email}`);
      must(
        await setupCall('setup: accept', () =>
          member.db.rpc('accept_invitation', { p_invitation_id: invitation.invitation_id })
        ),
        'accept_invitation'
      );
    }
  });

  console.log(
    `[setup] ${phones.length} phones in ${groups.length} households; ${issuedAtFutureRetries} "JWT issued at future" refusals retried`
  );
  return phones;
}

/**
 * Waits until the realtime service has worked through the alerts setup queued, so the first stage
 * starts on a clear pipeline, and says how long that took. The probe is the first phone on its
 * personal list, where it is the only member: it adds an item and waits up to 5 s for that list's
 * alert. Alerts carry no write id, so a late one from an earlier probe could pass for a quick
 * answer — three quick answers in a row are needed.
 */
async function drainAlerts(phone, limitMs) {
  const probe = createClient(URL, PUBLISHABLE, { accessToken: async () => phone.token });
  // supabase-js hands the token to realtime a tick after construction; a join sent before that goes
  // out as `anon` and is refused.
  await probe.realtime.setAuth(phone.token);
  let answer = null;
  const channel = probe
    .channel(`user:${phone.id}`, { config: { private: true } })
    .on('broadcast', { event: 'list/changed' }, (message) => {
      if (message.payload?.listId === phone.personalListId) answer?.(true);
    });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new SetupError('the drain probe could not join its channel within 30 s')), 30_000);
    channel.subscribe((status, error) => {
      stage.event(`channel ${status}${error ? `: ${short(error.message)}` : ''}`);
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        resolve();
      }
    });
  });

  const started = now();
  let lastReport = started;
  let streak = 0;
  let probes = 0;
  let delay = null;
  try {
    while (streak < 3) {
      if (now() - started > limitMs) {
        throw new SetupError(
          `realtime alerts still lag after ${limitMs / 1000} s of draining (last probe: ${delay === null ? 'no alert within 5 s' : `${Math.round(delay)} ms`})`
        );
      }
      const answered = new Promise((resolve) => {
        answer = resolve;
        setTimeout(() => resolve(false), 5000);
      });
      const sentAt = now();
      const result = await timed('drain: probe write', () =>
        probe.rpc('add_item', { p_id: randomUUID(), p_list_id: phone.personalListId, p_title: 'Drain probe' })
      );
      if (result.error) throw new SetupError(`drain probe write: ${outcomeOf(result)}`);
      const ok = await answered;
      answer = null;
      probes++;
      delay = ok ? now() - sentAt : null;
      if (ok) stage.op('drain: probe write → alert', delay, 'ok');
      streak = ok && delay <= 1000 ? streak + 1 : 0;
      if (now() - lastReport > 15_000) {
        lastReport = now();
        console.log(
          `[drain] ${Math.round((lastReport - started) / 1000)} s: last probe ${delay === null ? 'unanswered within 5 s' : `answered in ${Math.round(delay)} ms`}`
        );
      }
      if (ok) await sleep(500);
    }
  } finally {
    await probe.removeChannel(channel).catch(() => {});
    probe.realtime.disconnect();
  }
  return { seconds: Math.round((now() - started) / 1000), probes };
}

function printStage(result) {
  const errors = result.ops.reduce((sum, op) => sum + op.errors, 0);
  console.log(
    `[stage] ${result.name}: ${result.seconds} s, live channels ${result.liveChannelsAtEnd} (peak ${result.liveChannelsPeak}), ` +
      `${errors} failed calls, load generator loop p99 ${result.loadGeneratorLoopDelayMs.p99} ms, rss ${result.rssMB} MB`
  );
  for (const op of result.ops) {
    const kinds = Object.entries(op.errorKinds)
      .map(([kind, n]) => `${n}× ${kind}`)
      .join('; ');
    console.log(
      `        ${op.name.padEnd(36)} n=${String(op.count).padStart(6)} ${String(op.perSecond).padStart(6)}/s ` +
        `p50 ${op.p50} p95 ${op.p95} p99 ${op.p99} max ${op.max} ms${op.errors ? ` — ${op.errors} failed: ${kinds}` : ''}`
    );
  }
  for (const [name, n] of Object.entries(result.events)) console.log(`        ${name}: ${n}`);
}

async function run() {
  const count = int('users');
  const stages = args.stages.split(',').map(Number).filter((n) => n > 0 && n <= count);
  const stageMs = int('stage-seconds') * 1000;
  const burstMs = int('burst-seconds') * 1000;
  const joinGapMs = 1000 / int('join-rate');
  const out = args.out ?? path.join(tmpdir(), `load-test-${target.toLowerCase()}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);

  const leftovers = await findTestAccounts();
  if (leftovers.length) {
    throw new Error(`${leftovers.length} test accounts already exist — run \`cleanup\` first`);
  }

  console.log(`[run] ${URL}: ${count} accounts, stages ${stages.join(', ')}, ${stageMs / 1000} s each, one write per phone per ${int('write-every')} s`);
  const results = [];
  const save = () => writeFileSync(out, JSON.stringify({ url: URL, results }, null, 2));
  let phones = [];
  let stopping = false;
  let cleaned = false;

  const finish = async (reason) => {
    if (cleaned) return;
    cleaned = true;
    console.log(`[run] stopping: ${reason}`);
    await Promise.all(phones.map((phone) => phone.close()));
    if (args.keep) console.log('[run] --keep: test accounts left in place');
    else await cleanup();
  };

  process.once('SIGINT', () => {
    stopping = true;
    void finish('interrupted').then(() => process.exit(130));
  });

  try {
    phones = await setup(count, int('setup-concurrency'), 1000 / int('sign-in-rate'));
    results.push(stage.finish());
    printStage(results[0]);
    const expiresAt = Math.min(...phones.map((phone) => phone.expiresAt));

    console.log("[drain] waiting for setup's realtime alerts to clear");
    stage = new Stage('drain', 0, 0);
    const drained = await drainAlerts(phones[0], int('drain-limit-seconds') * 1000);
    results.push({ ...stage.finish(), probes: drained.probes });
    console.log(`[drain] clear after ${drained.seconds} s and ${drained.probes} probes`);
    printStage(results[results.length - 1]);

    const plan = [
      ...stages.map((open) => ({ open, writeEvery: int('write-every'), ms: stageMs })),
      ...(burstMs ? [{ open: stages[stages.length - 1], writeEvery: int('burst-write-every'), ms: burstMs, busy: true }] : []),
    ];
    let opened = 0;
    for (const step of plan) {
      if (stopping) break;
      const rampMs = Math.max(0, step.open - opened) * joinGapMs;
      if (Date.now() + rampMs + step.ms + 120_000 > expiresAt) {
        console.log(`[run] skipping "${step.open} open" and later: sessions expire before it would end`);
        break;
      }
      writeEveryMs = step.writeEvery * 1000;
      stage = new Stage(`${step.open} open${step.busy ? ', busy' : ''}`, step.open, step.writeEvery);
      console.log(`[stage] starting ${stage.name}, one write per phone per ${step.writeEvery} s`);
      // Phones already open draw their next write from the new rate now, not after their old timer.
      for (const phone of phones.slice(0, opened)) phone.scheduleWrite();
      for (; opened < step.open && !stopping; opened++) {
        phones[opened].open().catch((error) => stage.event(`open crashed: ${short(error?.message)}`));
        await sleep(joinGapMs);
      }
      await sleep(step.ms);
      const result = stage.finish();
      results.push(result);
      printStage(result);
      save();
    }
  } catch (error) {
    if (!(error instanceof SetupError)) console.error(error);
    await finish(error instanceof SetupError ? error.message : 'error');
    save();
    console.log(`[run] results: ${out}`);
    process.exit(1);
  }

  await finish('done');
  save();
  console.log(`[run] results: ${out}`);
  process.exit(0);
}

if (command === 'cleanup') {
  process.exit((await cleanup()) ? 0 : 1);
} else {
  await run();
}
