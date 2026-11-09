import { HANDLE } from './constants.ts';
import { HandleMap } from './HandleMap.ts';
import type { HandleStore, Handles, Letter, Swapped } from './types.ts';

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
