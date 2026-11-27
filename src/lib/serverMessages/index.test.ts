import { i18n, type Messages } from '@lingui/core';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { messages as pseudoMessages } from '../../locales/pseudo/messages';
import {
  AUTH_SAMPLES,
  CHAT_CODES,
  DATABASE_MESSAGES,
  EDGE_FUNCTION_CODES,
  NOT_DISPLAYED,
  SESSION_REVOKED_MESSAGE,
} from './constants';
import { chatMessage, recognise, serverMessage } from './index';
import type { ServerFailure } from './types';

/**
 * The drift guard. Server messages are recognised by their exact text, which nothing but this suite
 * ties to the code that writes it: the migrations' `raise`s and the Edge Functions' answers are read
 * here as text, so a reworded or new message fails the suite instead of quietly showing in English.
 */
const ROOT = join(__dirname, '..', '..', '..');

const key = ({ code, message }: ServerFailure) => `${code} ${message}`;
const keys = (failures: readonly ServerFailure[]) => failures.map(key).sort();

/**
 * Every `errcode`/`message` pair the database raises today: the latest definition of each function,
 * from the migrations in order, with dropped functions gone. A function is keyed by name alone, as
 * the KB audit's own parse is: no two overloads have ever been live at once.
 */
function raisedByTheDatabase(): ServerFailure[] {
  const dir = join(ROOT, 'supabase', 'migrations');
  const bodies = new Map<string, string>();
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(dir, file), 'utf8').replace(/--.*$/gm, '');
    // A header may not run into the next `create`: a function without a `$$` body would otherwise
    // swallow the one after it.
    const statements =
      /create\s+(?:or\s+replace\s+)?function\s+public\.(\w+)\s*\((?:(?!create\s)[^$])*\$\$([\s\S]*?)\$\$|drop\s+function\s+(?:if\s+exists\s+)?public\.(\w+)/gi;
    for (const [, created, body, dropped] of sql.matchAll(statements)) {
      if (created) bodies.set(created, body);
      else bodies.delete(dropped);
    }
  }

  const pairs = new Map<string, ServerFailure>();
  for (const body of bodies.values()) {
    for (const [, code, quoted] of body.matchAll(
      /errcode\s*=\s*'([^']+)'\s*,\s*message\s*=\s*'((?:[^']|'')*)'/gi
    )) {
      const failure = { code, message: quoted.replace(/''/g, "'") };
      pairs.set(key(failure), failure);
    }
  }
  return [...pairs.values()];
}

/** A function file's `FAILURES` block: each code, and the message it answers with. */
function failuresIn(file: string): ServerFailure[] {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('const FAILURES = {');
  if (start < 0) throw new Error(`${file} has no FAILURES block`);
  const failures = text.slice(start, text.indexOf('} as const;', start));
  return [...failures.matchAll(/(\w+):\s*\{\s*status:\s*\d+,\s*message:\s*("(?:[^"\\]|\\.)*")/g)].map(
    ([, code, message]) => ({ code, message: JSON.parse(message) as string })
  );
}

/**
 * `FAILURES` in the Apple half and in `invite-by-email`, each in its `constants.ts`, and the session
 * refusals in `_shared/supabase.ts`.
 */
function answeredByTheEdgeFunctions(): { mapped: ServerFailure[]; revoked: ServerFailure[] } {
  const functions = join(ROOT, 'supabase', 'functions');
  const shared = join(functions, '_shared');
  const mapped = [
    ...failuresIn(join(shared, 'apple', 'constants.ts')),
    ...failuresIn(join(functions, 'invite-by-email', 'constants.ts')),
  ];

  const supabase = readFileSync(join(shared, 'supabase.ts'), 'utf8');
  const unauthorized = /code: error\?\.code \?\? '(\w+)', message: error\?\.message \?\? '([^']+)'/.exec(supabase);
  const revoked = /code: '(\w+)', message: '([^']+)'/.exec(supabase);
  if (!unauthorized || !revoked) throw new Error('_shared/supabase.ts no longer reads as this suite expects');
  mapped.push({ code: unauthorized[1], message: unauthorized[2] });
  return { mapped, revoked: [{ code: revoked[1], message: revoked[2] }] };
}

/**
 * `FAILURES` in the `chat` function (task 36), sliced the way `apple/constants.ts`'s is. Its messages are quoted
 * either way, and the stream-only codes have `status: null`.
 */
function answeredByTheChat(): ServerFailure[] {
  const protocol = readFileSync(join(ROOT, 'supabase', 'functions', 'chat', 'protocol/constants.ts'), 'utf8');
  const start = protocol.indexOf('const FAILURES = {');
  const failures = protocol.slice(start, protocol.indexOf('} as const;', start));
  return [
    ...failures.matchAll(/(\w+):\s*\{\s*status:\s*(?:\d+|null),\s*message:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g),
  ].map(([, code, quoted]) => ({
    code,
    message: quoted.startsWith('"') ? (JSON.parse(quoted) as string) : quoted.slice(1, -1).replace(/\\'/g, "'"),
  }));
}

const notDisplayed: ServerFailure[] = Object.entries(NOT_DISPLAYED).flatMap(([code, texts]) =>
  Object.keys(texts).map((message) => ({ code, message }))
);

describe('the database', () => {
  const raised = raisedByTheDatabase();

  it('has every message it raises either mapped or listed as never shown, and nothing else', () => {
    expect(keys(raised)).toEqual(keys([...DATABASE_MESSAGES, ...notDisplayed]));
  });

  it('keeps each mapped message in its own English, with the limits put back', () => {
    for (const failure of DATABASE_MESSAGES) expect(recognise(failure)).toBe(failure.message);
  });

  it("shows task 47's two refusals in the database's own English, the cap's number put back", () => {
    expect(serverMessage({ code: '22023', message: 'that is not an email address' })).toBe(
      'that is not an email address'
    );
    expect(serverMessage({ code: 'IE001', message: 'you can invite 10 people by email a day' })).toBe(
      'you can invite 10 people by email a day'
    );
  });

  it('never translates what is not shown', () => {
    for (const failure of notDisplayed) {
      expect(recognise(failure)).toBeNull();
      expect(serverMessage(failure)).toBe(failure.message);
    }
  });

  it('recognises a text only under its own SQLSTATE', () => {
    expect(recognise({ code: '42501', message: 'that name is taken' })).toBeNull();
    expect(recognise({ message: 'that name is taken' })).toBeNull();
  });
});

describe('the Edge Functions', () => {
  const { mapped, revoked } = answeredByTheEdgeFunctions();

  it("has every code they answer with mapped, in the functions' own English", () => {
    expect(mapped.length).toBeGreaterThanOrEqual(8);
    expect(mapped.map(({ code }) => code)).toContain('invalid_invitation');
    expect(mapped.map(({ code }) => code).sort()).toEqual([...EDGE_FUNCTION_CODES].sort());
    for (const failure of mapped) expect(recognise(failure)).toBe(failure.message);
  });

  // Against the signed-out entry alone: the never-shown list also holds `find_items_by_note`'s
  // floors (task 49), which no Edge Function answers with.
  it('answers a revoked session in the words that are never shown', () => {
    const signedOut = notDisplayed.filter(({ message }) => message === SESSION_REVOKED_MESSAGE);
    expect(signedOut).toHaveLength(1);
    expect(keys(revoked)).toEqual(keys(signedOut));
  });
});

describe('the chat function', () => {
  const answered = answeredByTheChat();

  it('has every code it answers with mapped, in its own English', () => {
    expect(answered.length).toBeGreaterThanOrEqual(9);
    expect(answered.map(({ code }) => code).sort()).toEqual([...CHAT_CODES].sort());
    for (const { code, message } of answered) {
      expect(chatMessage(code!, { resetsAt: 'midnight UTC' })).toBe(message);
    }
  });

  it('says when the allowance resets in the time it is given', () => {
    expect(chatMessage('over_quota', { resetsAt: '1:00 AM' })).toBe(
      "You've used today's assistant allowance. It resets at 1:00 AM."
    );
  });

  it('knows nothing of a code a newer server might add, or of Apple\'s', () => {
    expect(chatMessage('apple_not_linked', { resetsAt: '' })).toBeNull();
    expect(chatMessage('constructor', { resetsAt: '' })).toBeNull();
  });
});

describe('GoTrue', () => {
  it('recognises every error the sign-in screen was seen to meet, in its own English', () => {
    expect(AUTH_SAMPLES.length).toBeGreaterThan(0);
    for (const failure of AUTH_SAMPLES) expect(recognise(failure)).toBe(failure.message);
  });

  it('puts the wait back into the sentence it came from', () => {
    for (const seconds of [1, 59]) {
      const message = `For security purposes, you can only request this after ${seconds} seconds.`;
      expect(recognise({ code: 'over_email_send_rate_limit', message })).toBe(message);
    }
  });

  it('shows what it does not recognise as it arrived', () => {
    for (const failure of [
      { code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this soon.' },
      { code: 'over_email_send_rate_limit', message: 'Email rate limit exceeded' },
      { code: 'validation_failed', message: 'Something else entirely' },
      { code: 'not_a_code', message: 'Whatever this is' },
      { code: 'constructor', message: 'Not a key of every object' },
      { message: 'TypeError: Failed to fetch' },
    ]) {
      expect(recognise(failure)).toBeNull();
      expect(serverMessage(failure)).toBe(failure.message);
    }
  });

  it('shares no code with the database or the Edge Functions', () => {
    const auth = new Set(AUTH_SAMPLES.map(({ code }) => code));
    const database = new Set(DATABASE_MESSAGES.map(({ code }) => code));
    for (const code of EDGE_FUNCTION_CODES) expect(auth.has(code) || database.has(code)).toBe(false);
    for (const code of auth) expect(database.has(code)).toBe(false);
  });
});

describe('in pseudo', () => {
  beforeAll(() => {
    i18n.load('pseudo', pseudoMessages as Messages);
    i18n.activate('pseudo');
  });

  afterAll(() => {
    i18n.activate('en');
  });

  it('comes from the catalog, every one of them', () => {
    const { mapped } = answeredByTheEdgeFunctions();
    for (const failure of [...DATABASE_MESSAGES, ...mapped, ...AUTH_SAMPLES]) {
      const text = recognise(failure);
      expect(text).not.toBeNull();
      expect(text).not.toBe(failure.message);
    }
  });

  it('comes from the catalog for the chat too', () => {
    for (const { code, message } of answeredByTheChat()) {
      const text = chatMessage(code!, { resetsAt: 'midnight UTC' });
      expect(text).not.toBeNull();
      expect(text).not.toBe(message);
    }
  });
});
