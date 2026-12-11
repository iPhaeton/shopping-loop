import { lookUpFirst, waitFor } from '../cards/index.ts';
import type { Named } from '../cards/types.ts';
import { HANDLE_KEY, READ_WITH } from '../handles/constants.ts';
import { swapReply } from '../handles/index.ts';
import type { HandleStore, Letter } from '../handles/types.ts';
import type { Tool } from '../tool/types.ts';
import { CHOICE_LETTERS, CHOOSE_TOOL, MAX_CHOICE_QUESTION, MAX_CHOICES, MIN_CHOICES } from './constants.ts';
import type { ChooseInput, Chosen } from './types.ts';

/**
 * Choose cards (task 36 step 7c, design point 11): when the user's words name one row but match
 * several ("which Lidl?"), the main model offers the candidates on a card instead of asking in text.
 *
 * - **The call always waits.** Its card shows the question, its handles swapped as in a reply, and
 *   each row by its name from the map, with its real id. Handles stay on the server.
 * - **The answer is a row's real id or `cancel`**, never `confirm` (`checkInput`, which accepts only
 *   an id the card showed). The loop turns the id back into its handle with `chosen`: that handle is
 *   the call's result, and its mark clears, since the user chose that row (design point 4). Cancel,
 *   or a typed message instead, answers `cancelled` and clears no mark.
 * - The tool keeps its handles (`keepsHandles`), as `ask_quarantined_model` does: `rows` are checked
 *   here, and the question is swapped as a reply is, so an invitation or a `next` stays as written
 *   rather than refusing the call.
 */
export const offerChoice: Tool<ChooseInput> = {
  spec: {
    name: CHOOSE_TOOL,
    strict: false,
    description:
      "Shows the user a card to pick one row from, when the user's words name one list, item or person " +
      'but match more than one ("which Lidl?"). When they name a group of rows, such as "the seafood", act ' +
      `on every match instead. \`rows\`: ${MIN_CHOICES} to ${MAX_CHOICES} handles of lists, items or ` +
      'people, each once; the card shows each by its name. `question`: 1 to ' +
      `${MAX_CHOICE_QUESTION} characters, in the user's language; a handle in it shows as its name. The ` +
      'turn waits for the tap. Returns { status: chosen, row } with the handle of the row the user picked, ' +
      'or { status: cancelled } when the user picked none.',
    inputSchema: {
      type: 'object',
      properties: {
        question: { type: 'string', description: "The question, in the user's language, such as \"Which Lidl?\"." },
        rows: {
          type: 'array',
          items: { type: 'string' },
          description: `${MIN_CHOICES} to ${MAX_CHOICES} handles of lists, items or people.`,
        },
      },
      required: ['question', 'rows'],
      additionalProperties: false,
    },
  },
  keepsHandles: true,
  check: ({ question, rows }) => inputProblem(question, rows),
  card: ({ question, rows }, handles) => {
    const named: Named[] = [];
    for (const row of rows) {
      const entry = handles.entry(row);
      if (entry?.kind !== 'list' && entry?.kind !== 'item' && entry?.kind !== 'person') {
        return { lookUp: READ_WITH[letterOf(row)] as string };
      }
      named.push({ id: entry.id, name: entry.name });
    }
    return waitFor('choose', { question: swapReply(question, handles), rows: named });
  },
  // Never reached: the call always waits, and the user's tap answers it (`chosen`).
  run: () =>
    Promise.resolve({
      content: { error: 'failed', message: 'A choose card is answered by the user, never run.' },
      isError: true,
      wrote: false,
    }),
};

/**
 * The handle of the row a choose card's pick names, from the call's own input: the result the call
 * gets. `look_up_first` when that row's entry has left the map since the card was shown.
 */
export function chosen(input: unknown, rowId: string, handles: HandleStore): Chosen {
  const rows = (input as ChooseInput).rows;
  const row = rows.find((handle) => {
    const entry = handles.entry(handle);
    return (entry?.kind === 'list' || entry?.kind === 'item' || entry?.kind === 'person') && entry.id === rowId;
  });
  if (row !== undefined) return { status: 'chosen', row };
  const gone = rows.find((handle) => handles.entry(handle) === undefined) ?? rows[0];
  return lookUpFirst(READ_WITH[letterOf(gone)] ?? 'list_lists');
}

function inputProblem(question: string, rows: string[]): string | null {
  if (rows.length < MIN_CHOICES || rows.length > MAX_CHOICES) {
    return `rows must hold ${MIN_CHOICES} to ${MAX_CHOICES} handles`;
  }
  for (const [index, row] of rows.entries()) {
    const key = HANDLE_KEY.exec(row);
    if (!key || !CHOICE_LETTERS.includes(key[1])) {
      return `rows[${index}] must be a handle of a list, an item or a person, such as ⟦L1⟧`;
    }
    if (rows.indexOf(row) !== index) return `rows[${index}] repeats ${row}: give each row once`;
  }
  if (question.trim() === '' || Array.from(question).length > MAX_CHOICE_QUESTION) {
    return `question must hold 1 to ${MAX_CHOICE_QUESTION} characters`;
  }
  return null;
}

function letterOf(handle: string): Letter {
  return (HANDLE_KEY.exec(handle)?.[1] ?? 'L') as Letter;
}
