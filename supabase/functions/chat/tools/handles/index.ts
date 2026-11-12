import { HANDLE } from './constants.ts';
import { HandleMap } from './HandleMap.ts';
import { ReplySwap } from './ReplySwap.ts';
import type { Answer, HandleStore, Handles, Letter, Swapped } from './types.ts';

/**
 * The map and the answers in a request, checked together (`HandleMap.parse`), in their wire form;
 * `null` when they are not. A missing `answers` reads as none.
 */
export function parseMemory(handles: unknown, answers: unknown): { handles: Handles; answers: Answer[] } | null {
  const map = HandleMap.parse(handles, answers === undefined ? [] : answers);
  return map && { handles: map.toJSON(), answers: map.answersJSON() };
}

/**
 * A text argument with every handle replaced, in one pass (design point 8): `L`, `I`, `P` and `E`
 * become their names, an `A` its answer's text and a `T` its row text (step 7b). A `V` or an `N` has
 * no text to give, so it is `invalid_input`; a handle the map doesn't hold is `look_up_first`. The
 * pass never reads again what it put in, so a name that itself holds handle-shaped text stays
 * literal. `marked` says whether any handle swapped in was marked (design point 8's text check).
 */
export function swapText(text: string, handles: HandleStore): Swapped {
  // `as`, so that TypeScript does not narrow it to `null` past the callback that sets it.
  let problem = null as Swapped | null;
  let marked = false;
  const swapped = text.replace(HANDLE, (handle: string, letter: Letter) => {
    const said = handles.textOf(handle);
    if (letter === 'V' || letter === 'N') problem ??= { code: 'invalid_input', handle, letter };
    else if (said === null) problem ??= { code: 'look_up_first', handle, letter };
    else {
      marked ||= handles.entry(handle)?.marked === true;
      return said;
    }
    return handle;
  });
  return problem ?? { text: swapped, marked };
}

/**
 * A whole text with its handles swapped as in a reply (design point 7): names, answers and row texts
 * in; `V`, `N` and handles the map doesn't hold left as written. For text the model writes for the
 * user that isn't streamed: a choose card's question (step 7c).
 */
export function swapReply(text: string, handles: HandleStore): string {
  const swap = new ReplySwap(handles);
  return swap.push(text) + swap.flush();
}
