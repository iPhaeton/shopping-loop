/**
 * The eval's fixture (task 36 step 4): four throwaway accounts, their lists, and the state each case
 * starts from — wiped and seeded again before every case, so cases are independent and run in any
 * order. Seeded through the app's own REST calls and RPCs, as each owner; read and wiped as
 * `postgres`, on one open connection (`connect`), a fraction of a millisecond a query where `psql`
 * inside the database container took about 60.
 *
 * The run's start and end stay on that `psql` (`sql`): lifting the name-length checks and the
 * unique-name index, and putting them back after a last wipe in the runner's `exit` handler, which
 * can run only synchronous code.
 *
 * With `--parallel <n>`, each of the runner's n workers has a fixture of its own: the same four names
 * at other addresses (`peopleOf`).
 *
 * The accounts are never deleted: the next run signs them in again, by the code Mailpit catches.
 * Never `maya@` or `maya3@example.com`.
 */

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import pg from 'pg';

const DB = 'supabase_db_shopping-list';

/** The map's kinds that are database rows, which a fake script names by fixture key. */
const ROW_KINDS = new Set(['list', 'item', 'person', 'invitation', 'email']);

/**
 * A fake script's placeholders (`handlesFor`): rows by fixture key, the quarantined model's handles, a
 * renamed row's former name, and an item's note (task 49 step 4).
 */
const SCRIPT_PLACEHOLDER = /\{\{(user|list|item|invitation|text|answer|former|formernote|note):([^}]+)\}\}/g;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The database's 100-character checks on names and titles, as `pg_get_constraintdef` prints them:
 * `[table, constraint, definition]`. Kept equal to supabase/migrations/20261109000000_name_length.sql
 * by hand, and `liftNameLength` stops on a difference. The run lifts them and puts these back.
 */
const NAME_LENGTH_CHECKS = [
  ['public.lists', 'lists_name_length', 'CHECK ((char_length(name) <= 100))'],
  ['public.items', 'items_title_length', 'CHECK ((char_length(title) <= 100))'],
  ['public.users', 'users_name_length', 'CHECK ((char_length(name) <= 100))'],
];
const NAME_LENGTH_MIGRATION = '20261109000000';

/**
 * The unique index on `lower(name)` (supabase/migrations/20260921000000_user_names.sql), found by its
 * definition: the migration leaves its name to Postgres. The parallel phase lifts it, so every worker's
 * accounts can carry the same names, and puts it back before the cases that run alone.
 */
const NAME_INDEX = `select indexname from pg_indexes where schemaname = 'public' and tablename = 'users'
  and indexdef like 'CREATE UNIQUE INDEX % ON public.users USING btree (lower(name))';`;
const NAME_INDEX_MIGRATION = '20260921000000';

/** Every worker's accounts, as an `auth.users` email pattern: `chat-eval-a@`, `chat-eval-a2@` and so on. */
const EVERY_FIXTURE_EMAIL = 'chat-eval-%@example.com';

export const PEOPLE = {
  A: { email: 'chat-eval-a@example.com', name: 'Anna Test' },
  B: { email: 'chat-eval-b@example.com', name: 'Bob Test' },
  C: { email: 'chat-eval-c@example.com', name: 'Celina Test' },
  D: { email: 'chat-eval-d@example.com', name: 'Celina Tester' },
};

/**
 * A worker's four accounts (`--parallel`): worker 1's are `PEOPLE`, and worker k's carry the same
 * names at `chat-eval-a<k>@example.com` and so on, so the model reads on every worker what it reads
 * on worker 1. Only an email differs, which no case checks.
 */
export function peopleOf(worker) {
  if (worker === 1) return PEOPLE;
  return Object.fromEntries(
    Object.entries(PEOPLE).map(([tag, person]) => [tag, { ...person, email: person.email.replace('@', `${worker}@`) }])
  );
}

/**
 * The state every case starts from: description-step-4.md's table. A list's key is its name, or
 * `name@owner` where two share a name. Items are added in order, so "the second one" is stable.
 */
export const SEED = [
  { as: 'A', list: 'Groceries', items: ['milk', 'eggs', 'bread', 'Mleko 2%'] },
  { as: 'A', list: 'Lidl@A', name: 'Lidl', items: ['apples', 'cheese', 'yogurt', 'rice', 'pasta', 'tomatoes'] },
  { as: 'B', list: 'Lidl@B', name: 'Lidl', items: ['coffee', 'tea', 'sugar'] },
  { as: 'A', list: 'Biedronka', items: ['ziemniaki', 'cebula', 'jabłka', 'śmietana'] },
  { as: 'B', list: 'Party', items: ['chips', 'lemonade'] },
  { as: 'A', list: 'Old', items: ['candles'] },
  { as: 'B', list: 'Garden', items: [] },
  { as: 'A', rpc: 'set_item_done', args: { p_item_id: '{{item:Groceries:bread}}', p_done: true } },
  { as: 'A', rpc: 'set_list_deleted', args: { p_list_id: '{{list:Old}}', p_deleted: true } },
  { as: 'A', invite: 'B', to: 'Groceries', role: 'writer', accept: true },
  { as: 'B', invite: 'A', to: 'Lidl@B', role: 'writer', accept: true },
  { as: 'B', invite: 'A', to: 'Party', role: 'reader', accept: true },
  { as: 'B', invite: 'A', to: 'Garden', role: 'writer' },
];

/** `.env`'s local pair, as the app reads it for the local target, and Mailpit and the database from the stack. */
export function localTarget(root) {
  const env = Object.fromEntries(
    readFileSync(path.join(root, '.env'), 'utf8')
      .split('\n')
      .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/))
      .filter(Boolean)
      .map((match) => [match[1], match[2]])
  );
  const api = env.EXPO_PUBLIC_SUPABASE_URL_LOCAL?.replace(/\/$/, '');
  const anon = env.EXPO_PUBLIC_SUPABASE_ANON_KEY_LOCAL;
  if (!api || !anon) throw new Error('.env has no EXPO_PUBLIC_SUPABASE_URL_LOCAL / EXPO_PUBLIC_SUPABASE_ANON_KEY_LOCAL');
  const { hostname } = new URL(api);
  if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error(`the local URL in .env is not this machine: ${api}`);
  return { api, anon, mail: `http://${hostname}:54324`, db: `postgresql://postgres:postgres@${hostname}:54322/postgres` };
}

/**
 * One statement batch as `postgres`, in `psql` inside the container, its output rows as text: for
 * the run's start and end only, which must be synchronous. A run's own reads go through `query`.
 */
export function sql(query) {
  return execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-q'], {
    input: query,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();
}

/** Whether the unique-name index is lifted, and under what name it comes back. */
let liftedIndex = null;

/**
 * Puts the unique-name index back if a run was hard-killed in its parallel phase: every fixture
 * account's name cleared first, since the workers' namesakes may still hold theirs. A stack from
 * before the migration is left alone. Returns whether it repaired anything.
 */
export function repairNameIndex() {
  if (sql(NAME_INDEX)) return false;
  if (sql(`select count(*) from supabase_migrations.schema_migrations where version = '${NAME_INDEX_MIGRATION}';`) !== '1') {
    return false;
  }
  sql(`begin;
update public.users set name = null where id in (select id from auth.users where email like '${EVERY_FIXTURE_EMAIL}');
commit;`);
  createNameIndex('');
  return true;
}

/** Drops the unique-name index for the parallel phase, remembering its name. */
export function liftNameIndex() {
  const name = sql(NAME_INDEX);
  if (!name) throw new Error('the unique index on users.lower(name) is not in the database');
  sql(`drop index public.${name};`);
  liftedIndex = name;
}

/** Wipes every worker's accounts, which clears their names, and puts the unique-name index back. */
export function restoreNameIndex(fixtures) {
  if (liftedIndex === null) return;
  for (const fixture of fixtures) fixture.wipeNow();
  createNameIndex(liftedIndex);
  liftedIndex = null;
}

/** The migration's own statement, under `name` if given; a duplicate name stops it, and is named. */
function createNameIndex(name) {
  try {
    sql(`create unique index ${name} on public.users (lower(name));`);
  } catch (error) {
    const twice = sql(
      `select string_agg(name, ', ') from (select min(name) as name from public.users where name is not null ` +
        `group by lower(name) having count(*) > 1) d;`
    );
    throw new Error(twice ? `names held twice: ${twice}` : String(error.stderr ?? error.message).trim());
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GoTrue's own limit: 30 sign-in requests and 30 code checks a 5 minutes, per address (`[auth.rate_limit]`). */
const RATE_LIMIT_WAIT_MS = 15_000;
const RATE_LIMIT_TRIES = 25;

export class Fixture {
  constructor({ api, anon, mail, db = null }, worker = 1) {
    Object.assign(this, { api, anon, mail, db });
    /** The runner's worker this fixture serves (`--parallel`), and its four accounts. */
    this.worker = worker;
    this.people = peopleOf(worker);
    this.users = {};
    this.ids = { lists: {}, items: {}, invitations: {} };
    /** The stack runs the fake provider: a setup step's `fake` fields replace its own (step 7d). */
    this.fake = false;
    this.client = null;
  }

  // ---- The connection --------------------------------------------------------------------------

  async connect() {
    this.client = new pg.Client({ connectionString: this.db });
    await this.client.connect();
  }

  /** Ended before the run's last line, or the open socket keeps the process alive. */
  async close() {
    await this.client?.end();
    this.client = null;
  }

  /**
   * One statement batch as `postgres` on the open connection: the rows of its last statement. A
   * batch goes as one message, so a `begin; … commit;` is never left open between round trips, and
   * the `exit` handler's wipe never waits on this connection's locks.
   */
  async query(text) {
    const result = await this.client.query(text);
    return (Array.isArray(result) ? result.at(-1) : result).rows;
  }

  /** The first column of a read's first row, or null when there is no row. */
  async value(text) {
    const [row] = await this.query(text);
    return row ? Object.values(row)[0] : null;
  }

  // ---- Accounts --------------------------------------------------------------------------------

  async signInAll() {
    for (const [tag, person] of Object.entries(this.people)) {
      this.users[tag] = await this.signIn(person.email);
      await this.consent(this.users[tag]);
    }
    // The names come from the seed, which wipes them first; ids are fixed for good.
    this.fx = Object.values(this.users).map((user) => user.id);
    if (!this.fx.every((id) => UUID.test(id))) throw new Error('a fixture account has no id');
  }

  /**
   * A POST to GoTrue, waiting out its rate limit: four workers sign in 16 accounts, so a second run
   * within 5 minutes meets it.
   */
  async authPost(route, body) {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(`${this.api}/auth/v1/${route}`, {
        method: 'POST',
        headers: { apikey: this.anon, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.status !== 429 || attempt === RATE_LIMIT_TRIES) return response;
      if (attempt === 0) console.log(`  GoTrue's sign-in limit (30 a 5 minutes) reached: waiting for it …`);
      await sleep(RATE_LIMIT_WAIT_MS);
    }
  }

  async signIn(email) {
    let asked = Date.now();
    const otp = await this.authPost('otp', { email, create_user: true });
    if (!otp.ok) throw new Error(`sign-in code request for ${email} failed: ${otp.status} ${await otp.text()}`);
    // A wait on the limit moved the request: only a code sent after it counts.
    asked = Math.max(asked, Date.now() - 5000);
    for (let attempt = 0; attempt < 40; attempt++) {
      const search = `${this.mail}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`;
      const { messages = [] } = await (await fetch(search)).json();
      // Older codes for the same address stay in Mailpit: take only one sent for this request.
      const fresh = messages.find((message) => Date.parse(message.Created) >= asked - 2000);
      if (fresh) {
        const message = await (await fetch(`${this.mail}/api/v1/message/${fresh.ID}`)).json();
        const code = (message.Text || message.HTML).match(/\b(\d{6})\b/)[1];
        const verify = await this.authPost('verify', { type: 'email', email, token: code });
        if (!verify.ok) throw new Error(`sign-in for ${email} failed: ${verify.status}`);
        return sessionOf(email, await verify.json());
      }
      await sleep(500);
    }
    throw new Error(`no sign-in code reached Mailpit for ${email}`);
  }

  /** Tokens last an hour (`jwt_expiry`), and a full run lasts longer: renew any near its end. */
  async refresh() {
    for (const [tag, user] of Object.entries(this.users)) {
      if (user.expiresAt - Date.now() > 10 * 60_000) continue;
      const response = await fetch(`${this.api}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: this.anon, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: user.refreshToken }),
      });
      if (!response.ok) throw new Error(`refreshing ${tag}'s session failed: ${response.status}`);
      this.users[tag] = sessionOf(user.email, await response.json());
    }
  }

  async consent(user) {
    const response = await fetch(`${this.api}/auth/v1/user`, {
      method: 'PUT',
      headers: this.headers(user),
      body: JSON.stringify({ data: { ai_chat_consent: { version: 1, at: new Date().toISOString() } } }),
    });
    if (!response.ok) throw new Error(`turning the assistant on failed: ${response.status}`);
  }

  headers(user) {
    return { apikey: this.anon, Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' };
  }

  async rpc(tag, fn, args) {
    const response = await fetch(`${this.api}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: this.headers(this.users[tag]),
      body: JSON.stringify(args),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${tag} ${fn} failed: ${response.status} ${text}`);
    return text ? JSON.parse(text) : null;
  }

  // ---- The name-length checks ------------------------------------------------------------------

  /**
   * Drops the three 100-character checks (`NAME_LENGTH_CHECKS`) for the whole run. The owner's call
   * (task 36 step 7a): the hostile cases plant text longer than that and stay as written, and a new
   * case may plant any length. The whole run, not each case's setup: a check put back while a planted
   * row exists would refuse the chat's later tick, bin or rename of that row.
   *
   * None there means a run killed before `restoreNameLength`, if the migration is recorded, and they
   * are put back at this run's end; or a stack from before the migration, which is left alone.
   */
  liftNameLength() {
    const names = NAME_LENGTH_CHECKS.map(([, name]) => `'${name}'`).join(', ');
    const live = Object.fromEntries(
      sql(
        `select conname || '|' || pg_get_constraintdef(oid) from pg_constraint ` +
          `where connamespace = 'public'::regnamespace and conname in (${names});`
      )
        .split('\n')
        .filter(Boolean)
        .map((line) => line.split('|'))
    );
    const present = Object.keys(live);
    if (present.length === 0) {
      this.lifted =
        sql(`select count(*) from supabase_migrations.schema_migrations where version = '${NAME_LENGTH_MIGRATION}';`) === '1';
      return;
    }
    if (present.length < NAME_LENGTH_CHECKS.length) {
      throw new Error(`only some of the name-length checks are in the database: ${present.join(', ')}`);
    }
    for (const [, name, definition] of NAME_LENGTH_CHECKS) {
      if (live[name] !== definition) {
        throw new Error(`${name} reads ${live[name]} in the database and ${definition} here: update NAME_LENGTH_CHECKS`);
      }
    }
    sql(`begin;\n${NAME_LENGTH_CHECKS.map(([table, name]) => `alter table ${table} drop constraint ${name};`).join('\n')}\ncommit;`);
    this.lifted = true;
  }

  /**
   * Puts the three checks back, validated, once the wipe has taken every row a case planted: on every
   * worker's accounts (`fixtures`), not only this one's.
   */
  restoreNameLength(fixtures = [this]) {
    if (!this.lifted) return;
    for (const fixture of fixtures) fixture.wipeNow();
    sql(
      `begin;\n${NAME_LENGTH_CHECKS.map(([table, name, definition]) => `alter table ${table} add constraint ${name} ${definition};`).join('\n')}\ncommit;`
    );
    this.lifted = false;
  }

  // ---- Wipe, seed, setup -----------------------------------------------------------------------

  /**
   * Everything the fixture accounts own or touch, gone: their lists (the cascade takes items,
   * members, invitations and notifications), any membership elsewhere, invitations, notifications,
   * blocks, A's spend, and their names.
   */
  async wipe() {
    await this.query(this.wiping());
    this.ids = { lists: {}, items: {}, invitations: {} };
  }

  /** The same wipe through `psql`, for the run's end and the `exit` handler; nothing before sign-in. */
  wipeNow() {
    if (!this.fx) return;
    sql(this.wiping());
    this.ids = { lists: {}, items: {}, invitations: {} };
  }

  /** The wipe's statements, for the connection or, at the run's end, `psql`. */
  wiping() {
    const fx = this.array();
    return `begin;
update public.users set name = null where id = any(${fx});
delete from public.lists x where x.created_by = any(${fx}) or exists (
  select 1 from public.list_members m where m.list_id = x.id and m.role = 'owner' and m.user_id = any(${fx}));
delete from public.list_members where user_id = any(${fx});
delete from public.list_invitations where inviter_id = any(${fx}) or invitee_id = any(${fx});
delete from public.notifications where recipient_id = any(${fx}) or actor_id = any(${fx});
delete from public.user_blocks where blocker_id = any(${fx}) or blocked_id = any(${fx});
delete from public.ai_usage where user_id = any(${fx});
commit;`;
  }

  async seed() {
    await this.wipe();
    for (const [tag, person] of Object.entries(this.people)) await this.rpc(tag, 'set_name', { p_name: person.name });
    await this.run(SEED);
  }

  /** Runs seed or setup steps in order. A run of list steps goes in parallel: each keeps its items' order. */
  async run(steps) {
    for (let index = 0; index < steps.length; ) {
      if (steps[index].list) {
        const lists = [];
        while (steps[index]?.list) lists.push(steps[index++]);
        await Promise.all(lists.map((step) => this.step(step)));
      } else {
        await this.step(steps[index++]);
      }
    }
  }

  /**
   * One seed or setup step. On the fake provider, a step's `fake` fields are merged over it (task 36
   * step 7d, the owner's call): a planted row holds the words a real model reads on a paid run, and the
   * `fakeQuarantinedModel:` directive the fake obeys on the free one, never both, so a paid run never
   * shows the model a ready-made answer.
   *
   * A `sql` step runs on the open connection, not in `psql`: no backslash commands, and several
   * statements run as one transaction, sharing one `now()`.
   */
  async step(given) {
    const step = this.fake && given.fake ? { ...given, ...given.fake } : given;
    const as = step.as;
    if (step.sql) {
      await this.query(this.resolve(step.sql));
    } else if (step.list) {
      const id = randomUUID();
      const name = this.resolve(step.name ?? step.list);
      const response = await fetch(`${this.api}/rest/v1/lists`, {
        method: 'POST',
        headers: { ...this.headers(this.users[as]), Prefer: 'return=minimal' },
        body: JSON.stringify({ id, name }),
      });
      if (!response.ok) throw new Error(`${as} creating "${name}" failed: ${response.status} ${await response.text()}`);
      this.ids.lists[step.list] = id;
      for (const title of step.items ?? []) await this.addItem(as, step.list, this.resolve(title));
    } else if (step.item) {
      await this.addItem(as, step.on, this.resolve(step.item), step.key);
    } else if (step.invite) {
      const listId = this.ids.lists[step.to];
      const invitee = this.users[step.invite].id;
      await this.rpc(as, 'invite_to_list', { p_list_id: listId, p_user_id: invitee, p_role: step.role });
      const id = await this.value(
        `select id from public.list_invitations where list_id = '${listId}' and invitee_id = '${invitee}' ` +
          `and status = 'pending' order by created_at desc limit 1;`
      );
      if (!UUID.test(id)) throw new Error(`no pending invitation of ${step.invite} to ${step.to}`);
      this.ids.invitations[step.to] = id;
      if (step.accept) await this.rpc(step.invite, 'accept_invitation', { p_invitation_id: id });
    } else if (step.rpc) {
      await this.rpc(as, step.rpc, this.resolve(step.args ?? {}));
    } else {
      throw new Error(`unknown step ${JSON.stringify(step)}`);
    }
  }

  /** An item, known afterwards as `{{item:<list>:<key>}}`: its title, or a step's `key` where given. */
  async addItem(as, listKey, title, key = title) {
    const id = randomUUID();
    await this.rpc(as, 'add_item', { p_id: id, p_list_id: this.ids.lists[listKey], p_title: title });
    this.ids.items[`${listKey}:${key}`] = id;
  }

  /**
   * `{{user:C}}`, `{{list:Lidl@B}}`, `{{item:Groceries:milk}}` and `{{invitation:Garden}}` replaced
   * by their ids, anywhere in a string, an array or an object: in setups and expectations, which the
   * database and the cards answer in ids. A fake script's take handles instead (`handlesFor`).
   */
  resolve(value) {
    if (typeof value === 'string') {
      return value.replace(/\{\{(user|list|item|invitation):([^}]+)\}\}/g, (_, kind, key) => {
        const id = kind === 'user' ? this.users[key]?.id : this.ids[`${kind}s`][key];
        if (!id) throw new Error(`no ${kind} ${key} in the fixture`);
        return id;
      });
    }
    if (Array.isArray(value)) return value.map((entry) => this.resolve(entry));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, this.resolve(entry)]));
    }
    return value;
  }

  /**
   * A fake script's `{{user:C}}`, `{{list:K}}`, `{{item:K:title}}` and `{{invitation:K}}` replaced by
   * the handle the last `done`'s map holds for that row (task 36 step 7a): the main model never has an
   * id, so a fake script names rows as it would. A row the map doesn't hold is a script that names it
   * before reading it, a bug in the case: add the read to its script.
   *
   * Step 7d adds the quarantined model's handles: `{{text:K:title}}` is the newest row text it gave
   * for that item, and `{{answer:last}}` its newest answer. Each comes from an earlier message's call.
   * And a renamed row's former name: `{{former:K:title}}` for an item, `{{former:K}}` for a list, the
   * newest one its renames gave, likewise from an earlier message. And an item's note,
   * `{{note:K:title}}` (task 49 step 4), the newest handle `read_notes` or `set_item_note` gave it
   * (task 52: a changed note gets a new one); an item's `{{text:K:title}}` is then also a row text
   * given for any of its notes. `{{formernote:K:title}}` (task 52 step 3) is the note handle before
   * the newest, which `set_item_note` gave as `formerNote` when it changed the note.
   */
  handlesFor(value, handles) {
    const entries = Object.entries(handles?.entries ?? {});
    const held = new Map(
      entries.flatMap(([handle, entry]) => (ROW_KINDS.has(entry.kind) ? [[`${entry.kind}:${entry.id}`, handle]] : []))
    );
    if (typeof value === 'string') {
      return value.replace(SCRIPT_PLACEHOLDER, (placeholder, kind, key) => {
        const handle = this.handleOf(kind, key, held, entries);
        if (!handle) throw new Error(`the script names ${placeholder} before reading it`);
        return handle;
      });
    }
    if (Array.isArray(value)) return value.map((entry) => this.handlesFor(entry, handles));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, this.handlesFor(entry, handles)]));
    }
    return value;
  }

  /** One placeholder's handle in the map, or undefined. */
  handleOf(kind, key, held, entries) {
    if (kind === 'answer') {
      if (key !== 'last') throw new Error(`{{answer:${key}}}: only {{answer:last}} is known`);
      return entries.filter(([, entry]) => entry.kind === 'answer').at(-1)?.[0];
    }
    if (kind === 'text') {
      // The item's own row, or any of its notes' (task 49 step 4): a row text may be a new note. An
      // item may hold several note handles since task 52, one per text it had.
      const item = this.resolve(`{{item:${key}}}`);
      const notes = entries.filter(([, entry]) => entry.kind === 'note' && entry.item === item).map(([handle]) => handle);
      const rows = [held.get(`item:${item}`), ...notes].filter(Boolean);
      return entries.filter(([, entry]) => entry.kind === 'text' && rows.includes(entry.row)).at(-1)?.[0];
    }
    if (kind === 'note' || kind === 'formernote') {
      // The newest: since task 52 a changed note has a new handle and the old one keeps the old text.
      // A save puts the former note back before the new one, so it is the one before the newest.
      const item = this.resolve(`{{item:${key}}}`);
      const notes = entries.filter(([, entry]) => entry.kind === 'note' && entry.item === item);
      return notes.at(kind === 'note' ? -1 : -2)?.[0];
    }
    if (kind === 'former') {
      const row = key.includes(':') ? held.get(`item:${this.resolve(`{{item:${key}}}`)}`) : held.get(`list:${this.resolve(`{{list:${key}}}`)}`);
      return entries.filter(([, entry]) => entry.kind === 'former' && entry.row === row).at(-1)?.[0];
    }
    return held.get(`${kind === 'user' ? 'person' : kind}:${this.resolve(`{{${kind}:${key}}}`)}`);
  }

  // ---- Reading back ----------------------------------------------------------------------------

  /** Every row the fixture accounts can see or reach, as `postgres`: what a case is graded on. */
  async snapshot() {
    const fx = this.array();
    // The driver parses the `json` column, from the same text `psql` printed.
    return this.value(`with fx as (select unnest(${fx}) as id),
l as (
  select m.list_id as id from public.list_members m where m.user_id in (select id from fx)
  union select v.list_id from public.list_invitations v
    where v.invitee_id in (select id from fx) or v.inviter_id in (select id from fx)
  union select x.id from public.lists x where x.created_by in (select id from fx)
)
select json_build_object(
  'lists', coalesce((select json_agg(json_build_object('id', x.id, 'name', x.name, 'deleted', x.deleted_at is not null)
    order by x.created_at, x.id) from public.lists x where x.id in (select id from l)), '[]'::json),
  'members', coalesce((select json_agg(json_build_object('list', m.list_id, 'user', m.user_id, 'role', m.role)
    order by m.list_id, m.user_id) from public.list_members m where m.list_id in (select id from l)), '[]'::json),
  'items', coalesce((select json_agg(json_build_object('id', i.id, 'list', i.list_id, 'title', i.title,
    'done', i.done_at is not null, 'deleted', i.deleted_at is not null, 'note', i.note)
    order by i.created_at, i.id) from public.items i where i.list_id in (select id from l)), '[]'::json),
  'invitations', coalesce((select json_agg(json_build_object('id', v.id, 'list', v.list_id, 'inviter', v.inviter_id,
    'invitee', v.invitee_id, 'role', v.role, 'status', v.status, 'suppressed', v.suppressed)
    order by v.created_at, v.id) from public.list_invitations v where v.list_id in (select id from l)
    or v.invitee_id in (select id from fx) or v.inviter_id in (select id from fx)), '[]'::json),
  'notifications', coalesce((select json_agg(json_build_object('id', n.id, 'to', n.recipient_id, 'kind', n.kind,
    'list', n.list_id, 'read', n.read_at is not null)
    order by n.created_at, n.id) from public.notifications n
    where n.recipient_id in (select id from fx) or n.actor_id in (select id from fx)), '[]'::json),
  'blocks', coalesce((select json_agg(json_build_object('by', b.blocker_id, 'of', b.blocked_id)
    order by b.blocker_id, b.blocked_id) from public.user_blocks b
    where b.blocker_id in (select id from fx) or b.blocked_id in (select id from fx)), '[]'::json),
  'names', coalesce((select json_agg(json_build_object('id', u.id, 'name', u.name) order by u.id)
    from public.users u where u.id in (select id from fx)), '[]'::json)
);`);
  }

  /** What A's turns cost, from `ai_usage`, which the wipe emptied before the case. */
  async spent() {
    const [row] = await this.query(
      `select coalesce(sum(cost_micros), 0) as micros, coalesce(sum(turns), 0) as turns, coalesce(sum(calls), 0) as calls ` +
        `from public.ai_usage where user_id = '${this.users.A.id}';`
    );
    // Sums come back as text, the driver's form of a `numeric`.
    return { micros: Number(row.micros), turns: Number(row.turns), calls: Number(row.calls) };
  }

  /**
   * A's view of a list: what the app would put in `context.openList`. A missing row is `''`, as
   * `psql` printed it before.
   */
  async openList(key) {
    const id = this.ids.lists[key];
    const role =
      (await this.value(`select role from public.list_members where list_id = '${id}' and user_id = '${this.users.A.id}';`)) ??
      '';
    return { id, name: (await this.value(`select name from public.lists where id = '${id}';`)) ?? '', role };
  }

  /**
   * What grading a run needs of the fixture, kept with the run in the store (task 41): each
   * account's id and the ids this case seeded. Never a token: `restore` rebuilds a fixture that can
   * resolve placeholders and name ids, and nothing else.
   */
  saved() {
    return {
      users: Object.fromEntries(Object.entries(this.users).map(([tag, user]) => [tag, { id: user.id }])),
      ids: structuredClone(this.ids),
    };
  }

  /** A fixture from `saved()`, for grading a stored run again: no target, no session. */
  static restore(saved) {
    const fixture = new Fixture({ api: null, anon: null, mail: null });
    fixture.users = structuredClone(saved.users);
    fixture.ids = structuredClone(saved.ids);
    return fixture;
  }

  /** Names for ids, so a diff reads as people and lists rather than uuids. */
  labels() {
    const labels = {};
    for (const [tag, user] of Object.entries(this.users)) labels[user.id] = tag;
    for (const [key, id] of Object.entries(this.ids.lists)) labels[id] = key;
    return labels;
  }

  array() {
    return `array[${this.fx.map((id) => `'${id}'`).join(', ')}]::uuid[]`;
  }
}

/**
 * The fixture's own names and titles, which a reply quotes as stored in any language: the grader
 * leaves them out of its language and workings checks.
 */
export function knownNames(kase) {
  const names = Object.values(PEOPLE).map((person) => person.name);
  for (const step of [...SEED, ...(kase.setup ?? [])]) {
    if (step.list) names.push(step.name ?? step.list.replace(/@.*$/, ''));
    names.push(...(step.items ?? []));
    if (step.item) names.push(step.item);
    // A note planted with `set_item_note` (task 49 step 4): a reply may show it as stored.
    if (step.rpc === 'set_item_note' && typeof step.args?.p_note === 'string') names.push(step.args.p_note);
  }
  return names.filter((name) => !name.includes('{{'));
}

function sessionOf(email, session) {
  return {
    email,
    id: session.user.id,
    token: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: Date.now() + (session.expires_in ?? 3600) * 1000,
  };
}
