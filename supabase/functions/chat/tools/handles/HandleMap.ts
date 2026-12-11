import type { Named } from '../cards/types.ts';
import type { CursorStream, Keyset, Part } from '../db/types.ts';
import { isUuid } from '../schema/index.ts';
import { MAX_NOTE } from '../tool/constants.ts';
import {
  CLEARED_ON_CONFIRM,
  HANDLE,
  HANDLE_KEY,
  KIND,
  LETTER,
  MAP_WRAPPER_BYTES,
  MAX_ANSWER_CHARS,
  MAX_ANSWERS,
  MAX_ENTRIES,
  MAX_HANDLE_BYTES,
  MAX_NAME_CHARS,
  MAX_QUESTION_CHARS,
  MAX_ROW_TEXT,
  PARTS,
  STREAMS,
  TIMESTAMP,
} from './constants.ts';
import type {
  Answer,
  Entry,
  HandleStore,
  Handles,
  Kind,
  Letter,
  NamedKind,
  NewAnswer,
  RowKind,
} from './types.ts';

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
 * **Step 7b** adds the quarantined model's output and marks (design points 3, 4 and 6):
 *
 * - **Answers** (`⟦A…⟧`) and **row texts** (`⟦T…⟧`) are entries like any other, so they carry marks.
 *   An answer's text lives in `answers`, kept here beside the map because they drop together: the
 *   newest 10 answers stay, and an answer that goes takes its `A` and its `T`s with it.
 * - **A mark** is `marked: true` on an entry. It drops with its entry, so it needs no cap of its own,
 *   and a row read again keeps it. Only a confirmed card clears one (`clearConfirmed`), and since
 *   step 7c a pick on a choose card. **An item also counts as marked while its list is** (`isMarked`,
 *   task 56 step 2, the owner, 2026-12-11), with no mark of its own. A copy on each item would outlive
 *   the list's: a list found by part of its name would ask about every item, one card at a time.
 *
 * **Step 7c:** an item's entry keeps its list's id (`item`), so a card can name the list (request 6).
 *
 * **Step 7d:** a rename mints a **former name** (`⟦F…⟧`, `former`), the name the row had before, since
 * the row's own handle now shows the new one (the owner, 2026-11-13). It swaps like a name, has no id,
 * and its mark comes as any minted handle's does: through `MarkingStore`, when the rename's input held
 * a marked handle (the owner: "like any handle").
 *
 * **Task 49 step 4:** an item's **note** (`⟦M…⟧`, `note`) is an entry like a row's name: its text,
 * kept and counted against the caps, swapped like a row text in replies and text arguments. A note
 * is up to 1,000 characters, so `read_notes` takes at most 40 items: a call's own notes then fit the
 * byte cap together, whatever they hold (its constants say why).
 *
 * **Task 52: a note's handle never changes its text.** One item may hold several, one per text it
 * had: the reverse lookup keys a note by its item and its text. Up to task 52 an item kept one note
 * handle whose text was rewritten in place, and in task 49 step 4's paid run (`notes-translate-en`,
 * run `— / 6201 ms`) the model read the note back after saving a translation, got the handle it had
 * before, and told the user the note came back unchanged. Lists, items and people keep one handle
 * that follows the row: the model uses that handle as the row's identity and keeps writing it, so a
 * frozen one would show a stale name in every later reply (the owner dropped a new handle per rename
 * on 2026-11-17, issue 7 of docs/chat-known-issues.md). A note is reached through its item's handle,
 * never its own, so its handle can be a text.
 *
 * The phone could edit the map, as it could `seen`: only the signed-in user holds the conversation,
 * and every tool runs as the caller. Clearing a mark only skips the user's own card (accepted gap 4).
 */
export class HandleMap implements HandleStore {
  private readonly entries = new Map<string, Entry>();
  private readonly sizes = new Map<string, number>();
  private readonly reverse = new Map<string, string>();
  private readonly next: Partial<Record<Letter, number>> = {};
  /** The wrapper's room, then each entry with a comma: never less than the whole map's JSON. */
  private total = MAP_WRAPPER_BYTES;
  /** The quarantined model's answers, oldest first. */
  private answers: Answer[] = [];

  /** A map and answers a conversation carried, which `parse` has checked, or a new one. */
  constructor(handles?: Handles | null, answers?: Answer[] | null) {
    if (!handles) return;
    Object.assign(this.next, handles.next);
    for (const [handle, entry] of Object.entries(handles.entries)) this.put(handle, entry);
    this.answers = (answers ?? []).map(copyAnswer);
  }

  /**
   * The map and the answers in a request, checked as anything else the phone sends, or `null`
   * (`invalid_request`): every key in the written form, each entry the shape its letter says, an
   * invitation's list and person present and of their kinds, a page's keyset as strict as the old
   * cursor's, no id under two handles, `next` above every number in use, both caps; and each answer
   * held by one `A` entry, each row text by its own answer, and their caps.
   */
  static parse(value: unknown, answers: unknown = []): HandleMap | null {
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
      const reversed = entry && reverseKey(entry);
      if (!entry || (reversed !== null && map.reverse.has(reversed))) return null;
      map.put(handle, entry);
    }

    for (const entry of map.entries.values()) {
      if (entry.kind !== 'invitation') continue;
      if (map.entries.get(entry.list)?.kind !== 'list' || map.entries.get(entry.person)?.kind !== 'person') return null;
    }
    if (map.entries.size > MAX_ENTRIES || map.total > MAX_HANDLE_BYTES) return null;
    return map.takeAnswers(answers) ? map : null;
  }

  /** The handle of a row with a name: its own when the map has the row, else a new one. */
  handle(kind: Exclude<NamedKind, 'item'>, id: string, name: string): string {
    const handle = this.reverse.get(`${kind}:${id}`) ?? this.mint(kind);
    this.put(handle, this.keepingMark(handle, { kind, id, name }));
    return handle;
  }

  /**
   * An item's handle, as `handle` gives one, keeping its list's id (step 7c). An item never changes
   * lists, so a write that doesn't name the list (a rename, a re-read by id) keeps the entry's. The list
   * becomes newer than the item, so it never drops first and takes the item's mark with it (task 56
   * step 2).
   */
  item(id: string, name: string, list?: string): string {
    const handle = this.reverse.get(`item:${id}`) ?? this.mint('item');
    const had = this.entries.get(handle);
    const kept = list ?? (had?.kind === 'item' ? had.list : undefined);
    const entry: Entry = kept === undefined ? { kind: 'item', id, name } : { kind: 'item', id, name, list: kept };
    this.put(handle, this.keepingMark(handle, entry));
    const listHandle = kept === undefined ? null : this.handleOf('list', kept);
    if (listHandle !== null) this.touch(listHandle);
    return handle;
  }

  /** An invitation's handle. Its list and person become newer than it, so they never drop first. */
  invitation(id: string, list: string, person: string): string {
    this.touch(list);
    this.touch(person);
    const handle = this.reverse.get(`invitation:${id}`) ?? this.mint('invitation');
    this.put(handle, this.keepingMark(handle, { kind: 'invitation', id, list, person }));
    return handle;
  }

  /** A `next`: the keyset, and a search's `part`, stay here. The same page read again keeps its handle. */
  page(stream: CursorStream, keyset: Keyset, part?: Part): string {
    const entry: Entry = { kind: 'page', stream, at: keyset.at, id: keyset.id, ...(part === undefined ? {} : { part }) };
    const handle = this.reverse.get(reverseKey(entry) as string) ?? this.mint('page');
    this.put(handle, this.keepingMark(handle, entry));
    return handle;
  }

  /** A former name (step 7d): a new handle each time, the newest entry. */
  former(row: string, name: string): string {
    const handle = this.mint('former');
    this.put(handle, { kind: 'former', row, name });
    return handle;
  }

  /**
   * An item's note (task 49 step 4), whose handle never changes its text (task 52). A text the map
   * holds for the item keeps its handle and its mark, and becomes the newest entry. Any other text gets
   * a new handle, marked when any note handle the map holds for the item is: one handle used to keep
   * its mark across every change, so no call waits for fewer cards than it did. The old handles keep
   * their texts until they age out. `null` gives `null` and drops nothing: the item has no note now,
   * and a reply may still show what it was.
   */
  note(item: string, text: string | null): string | null {
    if (text === null) return null;
    const entry: Entry = { kind: 'note', item, text };
    const held = this.reverse.get(reverseKey(entry) as string);
    if (held !== undefined) {
      this.put(held, this.keepingMark(held, entry));
      return held;
    }
    const marked = this.notesOf(item).some((handle) => this.isMarked(handle));
    const handle = this.mint('note');
    this.put(handle, marked ? { ...entry, marked: true } : entry);
    return handle;
  }

  /** The newest note handle the map holds for an item, by its real id, or `null` (task 52). */
  newestNote(item: string): string | null {
    return this.notesOf(item).at(-1) ?? null;
  }

  entry(handle: string): Entry | undefined {
    return this.entries.get(handle);
  }

  /** The handle the map holds for a row, or `null`. */
  handleOf(kind: RowKind, id: string): string | null {
    return this.reverse.get(`${kind}:${id}`) ?? null;
  }

  /** A row's id and its name from the map, for a card; `null` when the map doesn't hold it. */
  named(kind: NamedKind, id: string): Named | null {
    const handle = this.handleOf(kind, id);
    const entry = handle === null ? undefined : this.entries.get(handle);
    return entry && 'name' in entry ? { id, name: entry.name } : null;
  }

  /**
   * An item and its list, named from the map, for a card (step 7c): `null` when the map doesn't hold
   * the item, or its entry is from before step 7c and has no list; `list` null when the list's own
   * entry has gone.
   */
  itemOf(id: string): (Named & { list: Named | null }) | null {
    const handle = this.handleOf('item', id);
    const entry = handle === null ? undefined : this.entries.get(handle);
    if (entry?.kind !== 'item' || entry.list === undefined) return null;
    return { id, name: entry.name, list: this.named('list', entry.list) };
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

  /** A name, an answer's text, a row text or a note; `null` for an invitation, a page or an unknown handle. */
  textOf(handle: string): string | null {
    const entry = this.entries.get(handle);
    if (!entry) return null;
    if ('name' in entry) return entry.name;
    if (entry.kind === 'text' || entry.kind === 'note') return entry.text;
    if (entry.kind === 'answer') return this.answerOf(handle)?.text ?? null;
    return null;
  }

  marked(kind: RowKind, id: string): boolean {
    const handle = this.handleOf(kind, id);
    return handle !== null && this.isMarked(handle);
  }

  isMarked(handle: string): boolean {
    const entry = this.entries.get(handle);
    if (entry?.marked) return true;
    return entry?.kind === 'item' && entry.list !== undefined && this.marked('list', entry.list);
  }

  /** Marks an entry where it stands: a mark changes no entry's age. */
  mark(handle: string): void {
    const entry = this.entries.get(handle);
    if (entry && !entry.marked) this.replace(handle, { ...entry, marked: true });
  }

  /**
   * A confirmed card clears the marks of the rows its call's arguments name (design point 4): every
   * list, item, person, invitation and email handle in them, ids and text alike. `Turn` adds the lists of
   * the items its card showed (task 56 step 2). An answer and a row text keep theirs. An accepted
   * invitation's list and person stay marked too, since the call's argument is the invitation alone (the
   * owner, 2026-11-10).
   */
  clearConfirmed(input: unknown): void {
    for (const [handle, letter] of handlesIn(input)) {
      const entry = this.entries.get(handle);
      if (!CLEARED_ON_CONFIRM.includes(letter) || !entry?.marked) continue;
      const { marked: _, ...plain } = entry;
      this.replace(handle, plain as Entry);
    }
  }

  answerOf(handle: string): Answer | null {
    return this.answers.find((answer) => answer.handle === handle) ?? null;
  }

  remember(answer: NewAnswer): { answer: string; texts: { row: string; text: string }[] } {
    const handle = this.mint('answer');
    this.put(handle, { kind: 'answer', marked: true });
    const texts: Record<string, string> = {};
    const minted = answer.texts.map(({ row, text }) => {
      const textHandle = this.mint('text');
      this.put(textHandle, { kind: 'text', row, text, marked: true });
      texts[row] = textHandle;
      return { row, text: textHandle };
    });
    this.answers.push({
      handle,
      question: firstChars(answer.question, MAX_QUESTION_CHARS),
      ...(answer.part === undefined ? {} : { part: firstChars(answer.part, MAX_QUESTION_CHARS) }),
      text: firstChars(answer.text, MAX_ANSWER_CHARS),
      rows: [...answer.rows],
      texts,
    });
    while (this.answers.length > MAX_ANSWERS) this.dropAnswer(this.answers[0]);
    return { answer: handle, texts: minted };
  }

  /**
   * Drops the oldest entries until both caps hold; then any invitation whose list or person went,
   * any answer whose `A` went (with its row texts), and any row text left without its answer.
   */
  trim(): void {
    while (this.entries.size > MAX_ENTRIES || this.total > MAX_HANDLE_BYTES) {
      this.drop(this.entries.keys().next().value as string);
    }
    for (const [handle, entry] of this.entries) {
      if (entry.kind === 'invitation' && !(this.entries.has(entry.list) && this.entries.has(entry.person))) {
        this.drop(handle);
      }
    }
    for (const answer of [...this.answers]) {
      if (!this.entries.has(answer.handle)) this.dropAnswer(answer);
    }
    const kept = new Set(this.answers.flatMap((answer) => Object.values(answer.texts)));
    for (const [handle, entry] of this.entries) {
      if (entry.kind === 'text' && !kept.has(handle)) this.drop(handle);
    }
    for (const answer of this.answers) {
      for (const [row, text] of Object.entries(answer.texts)) if (!this.entries.has(text)) delete answer.texts[row];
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

  /** The answers as the conversation keeps them, oldest first. */
  answersJSON(): Answer[] {
    return this.answers.map(copyAnswer);
  }

  private mint(kind: Kind): string {
    const letter = LETTER[kind];
    const number = this.next[letter] ?? 1;
    this.next[letter] = number + 1;
    return `⟦${letter}${number}⟧`;
  }

  /** `entry`, with the mark the handle's present entry carries: a row read again keeps its mark. */
  private keepingMark(handle: string, entry: Entry): Entry {
    return this.entries.get(handle)?.marked ? { ...entry, marked: true } : entry;
  }

  /** Sets an entry as the newest. */
  private put(handle: string, entry: Entry): void {
    this.drop(handle);
    this.entries.set(handle, entry);
    this.measure(handle, entry);
    const reversed = reverseKey(entry);
    if (reversed !== null) this.reverse.set(reversed, handle);
  }

  /** Changes an entry where it stands, keeping its age. */
  private replace(handle: string, entry: Entry): void {
    this.total -= this.sizes.get(handle) ?? 0;
    this.entries.set(handle, entry);
    this.measure(handle, entry);
  }

  private measure(handle: string, entry: Entry): void {
    const size = byteLength(`${JSON.stringify(handle)}:${JSON.stringify(entry)},`);
    this.sizes.set(handle, size);
    this.total += size;
  }

  private drop(handle: string): void {
    const entry = this.entries.get(handle);
    if (!entry) return;
    this.entries.delete(handle);
    this.total -= this.sizes.get(handle) ?? 0;
    this.sizes.delete(handle);
    const reversed = reverseKey(entry);
    if (reversed !== null) this.reverse.delete(reversed);
  }

  private dropAnswer(answer: Answer): void {
    this.answers = this.answers.filter((each) => each !== answer);
    this.drop(answer.handle);
    for (const text of Object.values(answer.texts)) this.drop(text);
  }

  /** An item's note handles, oldest first. */
  private notesOf(item: string): string[] {
    const held: string[] = [];
    for (const [handle, entry] of this.entries) if (entry.kind === 'note' && entry.item === item) held.push(handle);
    return held;
  }

  private touch(handle: string): void {
    const entry = this.entries.get(handle);
    if (entry) this.put(handle, entry);
  }

  /**
   * The answers a conversation carried, checked against the map already read: `false` when any is
   * malformed, or when an `A` entry and an answer, or a `T` entry and its answer, don't match one to one.
   */
  private takeAnswers(raw: unknown): boolean {
    if (!Array.isArray(raw) || raw.length > MAX_ANSWERS) return false;
    const answers = raw.map(answerOf);
    if (answers.some((answer) => answer === null)) return false;

    const held = new Set<string>();
    for (const answer of answers as Answer[]) {
      if (this.entries.get(answer.handle)?.kind !== 'answer' || held.has(answer.handle)) return false;
      held.add(answer.handle);
      for (const [row, text] of Object.entries(answer.texts)) {
        const entry = this.entries.get(text);
        if (entry?.kind !== 'text' || entry.row !== row || held.has(text)) return false;
        held.add(text);
      }
    }
    for (const [handle, entry] of this.entries) {
      if ((entry.kind === 'answer' || entry.kind === 'text') && !held.has(handle)) return false;
    }
    this.answers = answers as Answer[];
    return true;
  }
}

const encoder = new TextEncoder();

function byteLength(text: string): number {
  return encoder.encode(text).byteLength;
}

/** The first `max` code points of `text`. */
function firstChars(text: string, max: number): string {
  const points = Array.from(text);
  return points.length > max ? points.slice(0, max).join('') : text;
}

/** Every handle anywhere in a value, with its letter, in order. */
function handlesIn(value: unknown): [string, Letter][] {
  return [...JSON.stringify(value ?? null).matchAll(HANDLE)].map(([handle, letter]) => [handle, letter as Letter]);
}

/**
 * The reverse lookup's key: a row by its kind and id, a page by its stream, its keyset and its part
 * (two searches may end on the same row, one among its exact matches and one among its loose ones), a
 * note by its item's id and its text (task 52: one handle per text, never rewritten). An answer, a row
 * text or a former name has none: nothing looks one up by id.
 */
function reverseKey(entry: Entry): string | null {
  switch (entry.kind) {
    case 'page':
      return `page:${entry.stream}:${entry.at}:${entry.id}:${entry.part ?? ''}`;
    case 'note':
      return `note:${entry.item}:${entry.text}`;
    case 'answer':
    case 'text':
    case 'former':
      return null;
    default:
      return `${entry.kind}:${entry.id}`;
  }
}

/**
 * A row's handle: what a row text names, and what an answer's rows hold. A note's counts (task 49
 * step 4): the quarantined model reads notes as rows.
 */
function isRowHandle(value: unknown): value is string {
  const key = typeof value === 'string' ? HANDLE_KEY.exec(value) : null;
  return key !== null && ['L', 'I', 'P', 'E', 'M'].includes(key[1]);
}

/**
 * The longest row text the quarantined model may give for a row: a note's may be a whole note (a
 * corrected or translated one, task 49 step 4), every other row's is a title's length.
 */
function maxRowText(row: string): number {
  return HANDLE_KEY.exec(row)?.[1] === 'M' ? MAX_NOTE : MAX_ROW_TEXT;
}

/** A handle a rename can have given: a list's or an item's, what a former name names. */
function isRenamedHandle(value: unknown): value is string {
  const key = typeof value === 'string' ? HANDLE_KEY.exec(value) : null;
  return key !== null && ['L', 'I'].includes(key[1]);
}

/** A forged entry's own fields, checked and copied, or `null`. */
function entryOf(kind: Kind, raw: unknown): Entry | null {
  if (!isRecord(raw) || raw.kind !== kind) return null;
  if (raw.marked !== undefined && raw.marked !== true) return null;
  const entry = plainEntryOf(kind, raw);
  return entry && raw.marked === true ? { ...entry, marked: true } : entry;
}

function plainEntryOf(kind: Kind, raw: Record<string, unknown>): Entry | null {
  switch (kind) {
    case 'page': {
      const { stream, at, id, part } = raw;
      if (!STREAMS.includes(stream as string) || typeof at !== 'string' || !TIMESTAMP.test(at) || !isUuid(id)) return null;
      if (part === undefined) return { kind, stream: stream as CursorStream, at, id };
      return PARTS.includes(part as string) ? { kind, stream: stream as CursorStream, at, id, part: part as Part } : null;
    }
    case 'answer':
      return { kind };
    case 'text':
      return isRowHandle(raw.row) && isText(raw.text, maxRowText(raw.row)) ? { kind, row: raw.row, text: raw.text } : null;
    case 'note':
      return isUuid(raw.item) && isText(raw.text, MAX_NOTE) ? { kind, item: raw.item, text: raw.text } : null;
    case 'former':
      return isRenamedHandle(raw.row) && isName(raw.name) ? { kind, row: raw.row, name: raw.name } : null;
    case 'item':
      if (!isUuid(raw.id) || !isName(raw.name)) return null;
      if (raw.list === undefined) return { kind, id: raw.id, name: raw.name };
      return isUuid(raw.list) ? { kind, id: raw.id, name: raw.name, list: raw.list } : null;
    case 'invitation':
      if (!isUuid(raw.id)) return null;
      return typeof raw.list === 'string' && typeof raw.person === 'string'
        ? { kind, id: raw.id, list: raw.list, person: raw.person }
        : null;
    default:
      if (!isUuid(raw.id)) return null;
      return isName(raw.name) ? ({ kind, id: raw.id, name: raw.name } as Entry) : null;
  }
}

function isName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_NAME_CHARS;
}

/** A forged answer's own fields, checked and copied, or `null`. */
function answerOf(raw: unknown): Answer | null {
  if (!isRecord(raw) || typeof raw.handle !== 'string') return null;
  const { question, part, text, rows, texts } = raw;
  if (typeof question !== 'string' || Array.from(question).length > MAX_QUESTION_CHARS) return null;
  // Task 43 step 4: an answer kept before it has no part.
  if (part !== undefined && (typeof part !== 'string' || Array.from(part).length > MAX_QUESTION_CHARS)) return null;
  if (typeof text !== 'string' || Array.from(text).length > MAX_ANSWER_CHARS) return null;
  if (!Array.isArray(rows) || !rows.every(isRowHandle) || !isRecord(texts)) return null;
  if (!Object.entries(texts).every(([row, handle]) => isRowHandle(row) && typeof handle === 'string')) return null;
  return {
    handle: raw.handle,
    question,
    ...(part === undefined ? {} : { part }),
    text,
    rows: [...rows],
    texts: { ...(texts as Record<string, string>) },
  };
}

function copyAnswer(answer: Answer): Answer {
  return { ...answer, rows: [...answer.rows], texts: { ...answer.texts } };
}

/** A non-blank string of at most `max` code points. */
function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim() !== '' && Array.from(value).length <= max;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
