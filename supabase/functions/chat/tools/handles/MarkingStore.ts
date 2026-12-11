import type { Named } from '../cards/types.ts';
import type { CursorStream, Keyset, Part } from '../db/types.ts';
import type { Answer, Entry, HandleStore, NamedKind, NewAnswer, RowKind } from './types.ts';

/**
 * The spread of marks (task 36 step 7b, design point 4): `runTool` hands a tool this view of the map
 * when any handle in the call's input is marked, and every handle the tool's output mints or reuses
 * through it is marked too. A tool's output then carries the marks of its inputs, whatever the tool:
 * the people on a marked list, the new item an add with a marked title made, the next page of a marked
 * read. The items of a marked list are not marked through it: they take the mark from their list
 * (`HandleMap.isMarked`, task 56 step 2).
 *
 * `handleOf` marks too: a tool that names a row it already holds puts that handle in its output.
 */
export class MarkingStore implements HandleStore {
  constructor(private readonly map: HandleStore) {}

  handle(kind: Exclude<NamedKind, 'item'>, id: string, name: string): string {
    return this.marking(this.map.handle(kind, id, name));
  }

  item(id: string, name: string, list?: string): string {
    return this.marking(this.map.item(id, name, list));
  }

  invitation(id: string, list: string, person: string): string {
    return this.marking(this.map.invitation(id, list, person));
  }

  page(stream: CursorStream, keyset: Keyset, part?: Part): string {
    return this.marking(this.map.page(stream, keyset, part));
  }

  former(row: string, name: string): string {
    return this.marking(this.map.former(row, name));
  }

  note(item: string, text: string | null): string | null {
    const handle = this.map.note(item, text);
    return handle === null ? null : this.marking(handle);
  }

  /** A lookup, as `named` is: a tool that puts the handle in its output passes it through `note`. */
  newestNote(item: string): string | null {
    return this.map.newestNote(item);
  }

  entry(handle: string): Entry | undefined {
    return this.map.entry(handle);
  }

  handleOf(kind: RowKind, id: string): string | null {
    const handle = this.map.handleOf(kind, id);
    return handle === null ? null : this.marking(handle);
  }

  named(kind: NamedKind, id: string): Named | null {
    return this.map.named(kind, id);
  }

  itemOf(id: string): (Named & { list: Named | null }) | null {
    return this.map.itemOf(id);
  }

  invitationOf(id: string): { list: Named; person: Named } | null {
    return this.map.invitationOf(id);
  }

  textOf(handle: string): string | null {
    return this.map.textOf(handle);
  }

  marked(kind: RowKind, id: string): boolean {
    return this.map.marked(kind, id);
  }

  isMarked(handle: string): boolean {
    return this.map.isMarked(handle);
  }

  mark(handle: string): void {
    this.map.mark(handle);
  }

  answerOf(handle: string): Answer | null {
    return this.map.answerOf(handle);
  }

  remember(answer: NewAnswer): { answer: string; texts: { row: string; text: string }[] } {
    return this.map.remember(answer);
  }

  private marking(handle: string): string {
    this.map.mark(handle);
    return handle;
  }
}
