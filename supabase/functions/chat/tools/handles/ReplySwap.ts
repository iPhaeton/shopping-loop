import { HANDLE, PARTIAL_HANDLE } from './constants.ts';
import type { HandleStore } from './types.ts';

/**
 * The swap in a reply (design point 7), one piece of streamed text at a time. `L`, `I`, `P` and `E`
 * become their names, an `A` its answer's text and a `T` its row text (step 7b), in one pass; `V`,
 * `N` and handles the map doesn't hold stay as written, and are counted (`kept`), never logged.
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
      const said = this.handles.textOf(handle);
      if (said !== null) return said;
      this.kept += 1;
      return handle;
    });
  }
}
