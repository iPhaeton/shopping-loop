import type { CursorStream, Keyset } from '../db/index.ts';
import { isUuid } from '../schema/index.ts';

/**
 * The `next` a page tool returns and its `after` takes back: an opaque base64url of the keyset and
 * the stream it belongs to — lists or items, live or binned, notifications, blocked people.
 *
 * **Decoding is strict, because the values end up inside a PostgREST `or()` string.** A forged
 * cursor could otherwise close the quoted value and add filters of its own. Only a timestamp in the
 * database's format and a UUID pass, and a cursor of the other stream is refused rather than read as
 * the wrong key.
 */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export function encodeCursor(stream: CursorStream, keyset: Keyset): string {
  return btoa(JSON.stringify({ s: stream, t: keyset.at, id: keyset.id }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodeCursor(cursor: string, stream: CursorStream): Keyset | null {
  if (!/^[A-Za-z0-9_-]{1,400}$/.test(cursor)) return null;
  try {
    const base64 = cursor.replace(/-/g, '+').replace(/_/g, '/');
    const value = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')));
    if (value?.s !== stream || typeof value.t !== 'string' || !TIMESTAMP.test(value.t)) return null;
    return isUuid(value.id) ? { at: value.t, id: value.id } : null;
  } catch {
    return null;
  }
}
