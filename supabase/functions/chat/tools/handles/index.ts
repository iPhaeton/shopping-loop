import type { Named } from '../cards/types.ts';
import type { CursorStream, Keyset } from '../db/types.ts';
import { isUuid } from '../schema/index.ts';
import {
  HANDLE,
  HANDLE_KEY,
  KIND,
  LETTER,
  MAP_WRAPPER_BYTES,
  MAX_ENTRIES,
  MAX_HANDLE_BYTES,
  MAX_NAME_CHARS,
  PARTIAL_HANDLE,
  STREAMS,
  TIMESTAMP,
} from './constants.ts';
import type { Entry, HandleStore, Handles, Kind, Letter, NamedKind, Swapped } from './types.ts';

/**
 * Handles (task 36 step 7a, design points 1, 2, 6, 7 and 8): **the main model never reads what
 * people typed, nor a real id.** Every list, item, person, invitation and email address reaches it
 * as a handle such as `⟦L3⟧`, and every `next` as an `⟦N…⟧`. Each tool splits its result: the
 * model's part carries handles, and the other part goes into this map, which turns a handle back
 * into its id and its name. The map travels in the conversation, which the phone keeps, and replaces
 * step 6's `seen`: cards and replies take their names from it.
 *
 * - **Numbers count per letter and per conversation, and are never reused**, even after their handle
 *   drops, so an old handle in the transcript can never name a new row.
 * - **Order is age.** A row read again keeps its handle, takes the fresh name, and becomes the newest.
 * - **Caps:** 2,000 entries or 300 KB of JSON, whichever comes first; the oldest drop, and an
 *   invitation whose list or person dropped goes with it. A dropped handle is unknown again, and a
 *   call naming it is refused with `look_up_first`.
 * - **The reverse lookup** (kind and id to handle) is built here and never stored.
 *
 * The phone could edit the map, as it could `seen`: only the signed-in user holds the conversation,
 * and every tool runs as the caller.
 */
export class HandleMap implements HandleStore {
  private readonly entries = new Map<string, Entry>();
  private readonly sizes = new Map<string, number>();
  private readonly reverse = new Map<string, string>();
  private readonly next: Partial<Record<Letter, number>> = {};
  /** The wrapper's room, then each entry with a comma: never less than the whole map's JSON. */
  private total = MAP_WRAPPER_BYTES;

  /** A map a conversation carried, which `parseHandles` has checked, or a new one. */
  constructor(handles?: Handles | null) {
    if (!handles) return;
    Object.assign(this.next, handles.next);
    for (const [handle, entry] of Object.entries(handles.entries)) this.put(handle, entry);
  }

  /**
   * The map in a request, checked as anything else the phone sends, or `null` (`invalid_request`):
   * every key in the written form, each entry the shape its letter says, an invitation's list and
   * person present and of their kinds, a page's keyset as strict as the old cursor's, no id under two
   * handles, `next` above every number in use, and both caps.
   */
  static parse(value: unknown): HandleMap | null {
    if (!isRecord(value) || !isRecord(value.entries) || !isRecord(value.next)) return null;
    const map = new HandleMap();
    for (const [letter, number] of Object.entries(value.next)) {
      if (!Object.hasOwn(KIND, letter) || !Number.isSafeInteger(number) || (number as number) < 1) return null;
      map.next[letter as Letter] = number as number;
    }

    for (const [handle, raw] of Object.entries(value.entries)) {
      const key = HANDLE_KEY.exec(handle);
      if (!key) return null;
      const letter = key[1] as Letter;
      if (Number(key[2]) >= (map.next[letter] ?? 1)) return null;
      const entry = entryOf(KIND[letter], raw);
      if (!entry || map.reverse.has(reverseKey(entry))) return null;
      map.put(handle, entry);
    }

    for (const entry of map.entries.values()) {
      if (entry.kind !== 'invitation') continue;
      if (map.entries.get(entry.list)?.kind !== 'list' || map.entries.get(entry.person)?.kind !== 'person') return null;
    }
    return map.entries.size <= MAX_ENTRIES && map.total <= MAX_HANDLE_BYTES ? map : null;
  }

  /** The handle of a row with a name: its own when the map has the row, else a new one. */
  handle(kind: NamedKind, id: string, name: string): string {
    const handle = this.reverse.get(`${kind}:${id}`) ?? this.mint(kind);
    this.put(handle, { kind, id, name } as Entry);
    return handle;
  }

  /** An invitation's handle. Its list and person become newer than it, so they never drop first. */
  invitation(id: string, list: string, person: string): string {
    this.touch(list);
    this.touch(person);
    const handle = this.reverse.get(`invitation:${id}`) ?? this.mint('invitation');
    this.put(handle, { kind: 'invitation', id, list, person });
    return handle;
  }

  /** A `next`: the keyset stays here. The same page read again keeps its handle. */
  page(stream: CursorStream, keyset: Keyset): string {
    const entry: Entry = { kind: 'page', stream, at: keyset.at, id: keyset.id };
    const handle = this.reverse.get(reverseKey(entry)) ?? this.mint('page');
    this.put(handle, entry);
    return handle;
  }

  entry(handle: string): Entry | undefined {
    return this.entries.get(handle);
  }

  /** The handle the map holds for a row, or `null`. */
  handleOf(kind: Exclude<Kind, 'page'>, id: string): string | null {
    return this.reverse.get(`${kind}:${id}`) ?? null;
  }

  /** A row's id and its name from the map, for a card; `null` when the map doesn't hold it. */
  named(kind: NamedKind, id: string): Named | null {
    const handle = this.handleOf(kind, id);
    const entry = handle === null ? undefined : this.entries.get(handle);
    return entry && 'name' in entry ? { id, name: entry.name } : null;
  }

  /** An invitation's list and person, named from the map, as `list_members` or `list_notifications` read them. */
  invitationOf(id: string): { list: Named; person: Named } | null {
    const handle = this.handleOf('invitation', id);
    const entry = handle === null ? undefined : this.entries.get(handle);
    if (entry?.kind !== 'invitation') return null;
    const list = this.entries.get(entry.list);
    const person = this.entries.get(entry.person);
    if (list?.kind !== 'list' || person?.kind !== 'person') return null;
    return { list: { id: list.id, name: list.name }, person: { id: person.id, name: person.name } };
  }

  /** Drops the oldest entries until both caps hold, and any invitation whose list or person went. */
  trim(): void {
    while (this.entries.size > MAX_ENTRIES || this.total > MAX_HANDLE_BYTES) {
      this.drop(this.entries.keys().next().value as string);
    }
    for (const [handle, entry] of this.entries) {
      if (entry.kind === 'invitation' && !(this.entries.has(entry.list) && this.entries.has(entry.person))) {
        this.drop(handle);
      }
    }
  }

  get size(): number {
    return this.entries.size;
  }

  /** The map's JSON in UTF-8 bytes as the 300 KB cap counts it: a little over its real size, never under. */
  get bytes(): number {
    return this.total;
  }

  toJSON(): Handles {
    return { entries: Object.fromEntries(this.entries), next: { ...this.next } };
  }

  private mint(kind: Kind): string {
    const letter = LETTER[kind];
    const number = this.next[letter] ?? 1;
    this.next[letter] = number + 1;
    return `⟦${letter}${number}⟧`;
  }

  /** Sets an entry as the newest. */
  private put(handle: string, entry: Entry): void {
    this.drop(handle);
    const size = byteLength(`${JSON.stringify(handle)}:${JSON.stringify(entry)},`);
    this.entries.set(handle, entry);
    this.sizes.set(handle, size);
    this.total += size;
    this.reverse.set(reverseKey(entry), handle);
  }

  private drop(handle: string): void {
    const entry = this.entries.get(handle);
    if (!entry) return;
    this.entries.delete(handle);
    this.total -= this.sizes.get(handle) ?? 0;
    this.sizes.delete(handle);
    this.reverse.delete(reverseKey(entry));
  }

  private touch(handle: string): void {
    const entry = this.entries.get(handle);
    if (entry) this.put(handle, entry);
  }
}

/** The map in a request, checked (`HandleMap.parse`), in its wire form; `null` when it is not one. */
export function parseHandles(value: unknown): Handles | null {
  return HandleMap.parse(value)?.toJSON() ?? null;
}

/**
 * A text argument with every handle replaced, in one pass (design point 8): `L`, `I`, `P` and `E`
 * become their names. A `V` or an `N` has no text to give, so it is `invalid_input`; a handle the
 * map doesn't hold is `look_up_first`. The pass never reads again what it put in, so a name that
 * itself holds handle-shaped text stays literal.
 */
export function swapText(text: string, handles: HandleStore): Swapped {
  // `as`, so that TypeScript does not narrow it to `null` past the callback that sets it.
  let problem = null as Swapped | null;
  const swapped = text.replace(HANDLE, (handle: string, letter: Letter) => {
    const entry = handles.entry(handle);
    if (letter === 'V' || letter === 'N') problem ??= { code: 'invalid_input', handle, letter };
    else if (!entry || !('name' in entry)) problem ??= { code: 'look_up_first', handle, letter };
    else return entry.name;
    return handle;
  });
  return problem ?? { text: swapped };
}

/**
 * The swap in a reply (design point 7), one piece of streamed text at a time. `L`, `I`, `P` and `E`
 * become their names, in one pass; `V`, `N` and handles the map doesn't hold stay as written, and are
 * counted (`kept`), never logged.
 *
 * A handle can be split across pieces, so a possible partial handle at a piece's end (`⟦`, `⟦L`,
 * `⟦L1`) waits for the next piece, and `flush` gives it up at the end of each model call. Only the
 * events are swapped: the transcript keeps the model's text, handles and all.
 */
export class ReplySwap {
  /** Handles left as written in this reply. */
  kept = 0;
  private held = '';

  constructor(private readonly handles: HandleStore) {}

  push(delta: string): string {
    const text = this.held + delta;
    const partial = PARTIAL_HANDLE.exec(text);
    const cut = partial ? partial.index : text.length;
    this.held = text.slice(cut);
    return this.swap(text.slice(0, cut));
  }

  flush(): string {
    const text = this.held;
    this.held = '';
    return this.swap(text);
  }

  private swap(text: string): string {
    return text.replace(HANDLE, (handle: string) => {
      const entry = this.handles.entry(handle);
      if (entry && 'name' in entry) return entry.name;
      this.kept += 1;
      return handle;
    });
  }
}

const encoder = new TextEncoder();

function byteLength(text: string): number {
  return encoder.encode(text).byteLength;
}

/** The reverse lookup's key: a row by its kind and id, a page by its stream and keyset. */
function reverseKey(entry: Entry): string {
  return entry.kind === 'page' ? `page:${entry.stream}:${entry.at}:${entry.id}` : `${entry.kind}:${entry.id}`;
}

/** A forged entry's own fields, checked and copied, or `null`. */
function entryOf(kind: Kind, raw: unknown): Entry | null {
  if (!isRecord(raw) || raw.kind !== kind) return null;
  if (kind === 'page') {
    const { stream, at, id } = raw;
    if (!STREAMS.includes(stream as string) || typeof at !== 'string' || !TIMESTAMP.test(at) || !isUuid(id)) return null;
    return { kind, stream: stream as CursorStream, at, id };
  }
  if (!isUuid(raw.id)) return null;
  if (kind === 'invitation') {
    return typeof raw.list === 'string' && typeof raw.person === 'string'
      ? { kind, id: raw.id, list: raw.list, person: raw.person }
      : null;
  }
  return typeof raw.name === 'string' && raw.name.length <= MAX_NAME_CHARS
    ? ({ kind, id: raw.id, name: raw.name } as Entry)
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
