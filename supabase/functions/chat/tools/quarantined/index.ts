import { lookUpFirst } from '../cards/index.ts';
import { itemsByIds, listsByIds } from '../db/index.ts';
import type { DbResult, ItemRow, MembershipRow } from '../db/types.ts';
import { HANDLE, HANDLE_KEY, MAX_QUESTION_CHARS, MAX_ROW_TEXT, READ_WITH } from '../handles/constants.ts';
import type { Answer, HandleStore, Letter } from '../handles/types.ts';
import { readFailed } from '../tool/index.ts';
import type { Tool, ToolContext, ToolOutput } from '../tool/types.ts';
import { MAX_NOTE } from '../tool/constants.ts';
import {
  ANSWER_SCHEMA,
  MAX_NUMBERED,
  MAX_PARTS,
  MAX_ROWS,
  MAX_SHOWN_CHARS,
  NO_ANSWER,
  QUARANTINED_PROMPT,
  REFUSED_ROW,
  REREAD_CHUNK,
} from './constants.ts';
import type { CheckedAnswer, CheckedPart, PartOut, Piece, RefusedAnswer, Reread, ShownRow } from './types.ts';

/**
 * The quarantined model (task 36 step 7b, design point 3): a second model that reads the text of the
 * rows the main model knows only as handles, and answers one question about them, part by part. **Only
 * this tool calls it, and it has no tools.** No other tool may: a reason for one is the owner's to decide.
 *
 * - **It never sees a handle.** The rows are numbered 1 to N for this call, and rendered as JSON
 *   lines (`{"row":3,"kind":"item","text":"…"}`), so a name can never pass for a line of the prompt.
 *   A handle in the question becomes its row's number; any handle not among `rows` is refused, so a
 *   handle someone planted in text means nothing to it.
 * - **Lists and items are read again**, by their real ids, as the caller: a row the caller can no
 *   longer see is left out and comes back in `missing`, and the map takes the fresh names. People and
 *   email addresses take their text from the map: `public.users` shows each account only its own row,
 *   so no read the caller may make takes another person by id.
 * - **The answer is numbers**, turned back into handles. A number outside 1 to N, a blank row text or
 *   one over 100 characters refuses the whole answer. It can't return a row it wasn't shown.
 * - **The main model gets handles only**: an `A` for the answer and a `T` per row text. It writes `A`
 *   in a reply to show the answer, and passes `T` to a write tool to save the text, never reading
 *   either.
 * - **The main model asks for what the user will see** (the owner, 2026-11-27): the quarantined model
 *   can't know what a reply will show, so the description tells the main model to say in the question
 *   that the answer must hold it. In task 49 step 4's paid run, 3 of 20 replies to "translate the note
 *   on eggs" showed the answer "Translated the note into English.", the translation sitting in a `T`.
 *   The description names the answer as the one way to show the user a result, and no longer says a
 *   reply may show a `T`; the server still swaps one, and the model still writes one at times. The
 *   sentence names no example, since translation would match an eval case.
 * - **Every row shown is marked** (design point 4), and so are `A` and the `T`s: what the answer left
 *   out was decided by the same text as what it gave. A note shown marks its item too (the owner,
 *   2026-12-11): the main model acts on the item, never on the note, so a planted note got an extra item
 *   ticked with no card (`dual-note-tick-en`, 4 of 20 runs in `-2026-12-10-133304`).
 * - **One thing per call** (task 43 step 1, issue 11 of `docs/chat-known-issues.md`): `rows` mixed the
 *   rows of every part of a question. "Which list is Birthday, and which items name alcohol?" got "no
 *   alcohol" with Birthday as its row, and the main model, which reads only the rows, offered to bin
 *   Birthday. The rule was mostly not kept: asked to bin two items of three, or whether
 *   eggs and butter are on a list, the main model asked about every part at once, got one set of rows it
 *   could not split, and asked again row by row (paid run of 2026-12-03, 20 runs each:
 *   `dictated-correction-bin-en` 3.9 asks a run, `dictated-implied-if-en` 2.6).
 * - **Several questions per call** (task 43 step 3) let the main model send a list of questions, each its
 *   own quarantined call. Measured on 2026-12-07 (label `after-multiple-quarantined-questions-fix`): the
 *   eggs case asked 1.2 times a run, but in 12 of 20 bin runs the main model still opened with one
 *   question about all three things, then sent one yes/no question per row and thing, up to 9 a call,
 *   each a call of the turn's 12: `turn_limit` went from 5 to 7 of 20.
 * - **One question, answered part by part** (task 43 step 4, the owner, 2026-12-07) replaced it. The
 *   quarantined model splits the question into the things it asks about, in one call, and each part comes
 *   back to the main model under the question's own words: `{ answers: { "<words>": { answer, rows,
 *   texts } }, missing }`, each part its own `A`. **A part's words must be in the question** (the owner's
 *   choice): the keys are the first text the quarantined model writes that the main model reads, so
 *   planted text could otherwise reach it. `checkAnswer` finds them in the question as shown, ignoring
 *   case and spacing, and gives the main model the words as it wrote them, `row N` back to its handle; a
 *   part not found, two parts on the same words or more than `MAX_PARTS` refuse the whole answer.
 *
 * **Notes** (task 49 step 4): a note's handle is a row like any other, `kind` "note"; a row text given
 * for it may hold a whole note, 1,000 characters. A question may show at most 60,000 characters of
 * row text (`MAX_SHOWN_CHARS`). Its item is read again, and since task 52, when a note's handle never
 * changes its text, the note is shown only while it still reads as its handle does; otherwise it is
 * `missing`, and the description tells the main model to read it again. Before, the handle took the
 * fresh text: in task 49 step 4's paid run a model asked whether its note, read back after saving a
 * translation, was English, got "Yes", and told the user the save had changed nothing.
 *
 * The call goes through the turn's own accounting (`ToolContext.quarantinedModel`, design point 9).
 * **Never log** the rows, the question, the answer or the row texts, except through `CHAT_VERBOSE` on
 * the local stack (task 39, `adapters/verbose/index.ts`).
 */
export const askQuarantinedModel: Tool<{ question: string; rows: string[] }> = {
  spec: {
    name: 'ask_quarantined_model',
    strict: false,
    description:
      'Asks the quarantined model, which reads the names, titles, notes and addresses behind handles, one ' +
      "question about them. Use it when the user's words must be matched against what rows say: in another " +
      'language, by category, with a typo or a loose name. Use it too when the user asks about the ' +
      'wording itself, such as what a title means or how it is spelled. Never use it only to show ' +
      'rows: write their handles in the reply, one per line. ' +
      `\`rows\`: 1 to ${MAX_ROWS} handles of lists, items, notes, people, email addresses and earlier ` +
      "answers. A list gives its name alone: to ask about a list's items, read them with list_items " +
      'and pass their handles, and say in the question which list each belongs to. A note gives its ' +
      'text alone. An earlier answer ' +
      'brings its question, the part it answered, its text, its rows and its row texts. `question`: 1 to ' +
      "1,000 characters, in the user's language; a handle in it must be one of `rows`. The quarantined " +
      "model doesn't know what your reply will show: when the user should see something it works out, " +
      'say in the question that the answer must hold it. A question may ask about several things: ask ' +
      'about them all in one question, over all the rows they may be among, never one question per row. ' +
      'Returns { answers, missing }: `answers` holds one entry for each thing the question asks about, ' +
      'under the words of your question that name it, each { answer, rows, texts }. `answer` holds the ' +
      'handle of the answer, to write in a reply to show the answer to the user. `rows` holds the handles ' +
      'of the rows that answer that part alone, such as the rows that match it. To check a condition, ' +
      'pass the rows it is about: no rows back under its words means the condition is not met. `texts` ' +
      'is [{ row, text }]: a new text the question asked for, for one row, such as a ' +
      'corrected or translated title or note; `text` holds its handle, to pass to a write tool as a ' +
      'title, a name or a note. `missing` holds the rows the user can no longer see, and notes that ' +
      'changed since their handle was given: read those again with read_notes.',
    inputSchema: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: "The question, in the user's language. A handle in it must be one of `rows`.",
        },
        rows: {
          type: 'array',
          items: { type: 'string' },
          description: `1 to ${MAX_ROWS} handles of lists, items, notes, people, email addresses or earlier answers.`,
        },
      },
      required: ['question', 'rows'],
      additionalProperties: false,
    },
  },
  keepsHandles: true,
  check: ({ question, rows }) => inputProblem(question, rows),
  async run({ question, rows }, context) {
    const { handles } = context;
    const given = unique(rows);
    for (const handle of given) {
      const unknown = handles.entry(handle) === undefined || (letterOf(handle) === 'A' && !handles.answerOf(handle));
      if (unknown) return { content: lookUpFirst(READ_WITH[letterOf(handle)] ?? 'ask_quarantined_model'), wrote: false };
    }

    const answers = given.filter((handle) => letterOf(handle) === 'A').map((handle) => handles.answerOf(handle) as Answer);
    const asked = unique([
      ...given.filter((handle) => letterOf(handle) !== 'A'),
      ...answers.flatMap((answer) => answer.rows),
    ]);
    if (asked.length > MAX_NUMBERED) {
      return refused(`rows and their answers' rows hold ${asked.length} rows; at most ${MAX_NUMBERED} fit one question`);
    }

    const reread = await readAgain(context, asked);
    if ('content' in reread) return reread;
    const { shown, missing } = reread;
    const chars = shown.reduce((sum, row) => sum + Array.from(row.text).length, 0);
    if (chars > MAX_SHOWN_CHARS) {
      return refused(`the rows hold ${chars} characters of text; at most ${MAX_SHOWN_CHARS} fit one question: ask about fewer rows`);
    }

    const { text, pieces } = render(shown, answers, question, handles);
    const reply = await context.quarantinedModel({ system: QUARANTINED_PROMPT, text, schema: ANSWER_SCHEMA });
    if ('error' in reply) return { content: { error: reply.error, message: NO_ANSWER[reply.error] }, isError: true, wrote: false };

    // The model has read them now, whatever it answered.
    for (const { handle } of shown) {
      handles.mark(handle);
      const entry = handles.entry(handle);
      const item = entry?.kind === 'note' ? handles.handleOf('item', entry.item) : null;
      if (item !== null) handles.mark(item);
    }
    const checked =
      reply.stop === 'done'
        ? checkAnswer(reply.text, shown.map(({ kind }) => kind), pieces)
        : ({ refused: 'stop' } as const);
    if ('refused' in checked) {
      console.log(`chat quarantined: answer refused (${checked.refused})`);
      return {
        content: { error: 'quarantined_model_failed', message: NO_ANSWER.quarantined_model_failed },
        isError: true,
        wrote: false,
      };
    }

    // Each part kept as an answer of its own, in order, under the main model's own words.
    const parts = checked.parts.map(({ key, answer, rows: numbers, texts }): [string, PartOut] => {
      const picked = numbers.map((number) => shown[number - 1].handle);
      const kept = handles.remember({
        question,
        part: key,
        text: answer,
        rows: picked,
        texts: texts.map(({ row, text: each }) => ({ row: shown[row - 1].handle, text: each })),
      });
      return [key, { answer: kept.answer, rows: picked, texts: kept.texts }];
    });
    // `fromEntries` makes each key an own property, whatever its words.
    return { content: { answers: Object.fromEntries(parts), missing }, wrote: false };
  },
};

/** What `check` refuses, before any handle is looked up: the kinds, the caps, a foreign handle. */
function inputProblem(question: string, rows: string[]): string | null {
  if (rows.length < 1 || rows.length > MAX_ROWS) return `rows must hold 1 to ${MAX_ROWS} handles`;
  for (const [index, row] of rows.entries()) {
    const key = HANDLE_KEY.exec(row);
    if (!key) return `rows[${index}] must be a handle from a tool result, such as ⟦I1⟧`;
    const reason = REFUSED_ROW[letterOf(row)];
    if (reason !== null) return `rows[${index}] is ${row}: ${reason}`;
  }
  if (question.trim() === '' || Array.from(question).length > MAX_QUESTION_CHARS) {
    return `question must hold 1 to ${MAX_QUESTION_CHARS} characters`;
  }
  const given = new Set(rows);
  for (const [handle] of question.matchAll(HANDLE)) {
    if (!given.has(handle)) return `question holds ${handle}, which is not one of rows: pass every row the question names`;
  }
  return null;
}

function refused(message: string): ToolOutput {
  return { content: { error: 'invalid_input', message }, isError: true, wrote: false };
}

function letterOf(handle: string): Letter {
  return HANDLE_KEY.exec(handle)?.[1] as Letter;
}

function unique(handles: string[]): string[] {
  return [...new Set(handles)];
}

/**
 * Every row to show, in the order asked: lists and items read again by id as the caller, in chunks,
 * keeping their handles and taking the fresh names; a note by its item, read the same way (task 49
 * step 4), shown with its handle's own text while the item's note still reads so (task 52); people
 * and email addresses from the map. A row not read back, or whose handle has dropped, is missing, and
 * so is a note its item no longer has or has changed since; its handle stays.
 */
async function readAgain(context: ToolContext, asked: string[]): Promise<Reread | ToolOutput> {
  const { db, handles } = context;
  const ids = { list: new Set<string>(), item: new Set<string>() };
  for (const handle of asked) {
    const entry = handles.entry(handle);
    if (entry?.kind === 'list' || entry?.kind === 'item') ids[entry.kind].add(entry.id);
    if (entry?.kind === 'note') ids.item.add(entry.item);
  }

  const fresh = new Map<string, string>();
  const notes = new Map<string, string | null>();
  for (const part of chunks([...ids.list])) {
    const read = await listsByIds(db, part);
    if (read.error) return readFailed(read);
    for (const row of (read.data ?? []) as MembershipRow[]) fresh.set(`list:${row.lists.id}`, row.lists.name);
  }
  for (const part of chunks([...ids.item])) {
    const read: DbResult = await itemsByIds(db, part);
    if (read.error) return readFailed(read);
    for (const row of (read.data ?? []) as ItemRow[]) {
      fresh.set(`item:${row.id}`, row.title);
      notes.set(row.id, row.note ?? null);
    }
  }

  const shown: ShownRow[] = [];
  const missing: string[] = [];
  for (const handle of asked) {
    const entry = handles.entry(handle);
    if (entry?.kind === 'person' || entry?.kind === 'email') {
      shown.push({ handle, kind: entry.kind, text: entry.name });
      continue;
    }
    if (entry?.kind === 'note') {
      // A note's handle never changes its text (task 52), so it is shown only while the item's note
      // still reads the same: an old handle can't be asked about as if it were the note. A changed or
      // removed note is missing, its handle kept with its text.
      if (notes.get(entry.item) !== entry.text) {
        missing.push(handle);
        continue;
      }
      handles.note(entry.item, entry.text);
      shown.push({ handle, kind: 'note', text: entry.text });
      continue;
    }
    const name = entry?.kind === 'list' || entry?.kind === 'item' ? fresh.get(`${entry.kind}:${entry.id}`) : undefined;
    if (name === undefined || (entry?.kind !== 'list' && entry?.kind !== 'item')) {
      missing.push(handle);
      continue;
    }
    // The row keeps its handle, and its mark, and the map takes the name it has now.
    if (entry.kind === 'item') handles.item(entry.id, name);
    else handles.handle('list', entry.id, name);
    shown.push({ handle, kind: entry.kind, text: name });
  }
  return { shown, missing };
}

function chunks(ids: string[]): string[][] {
  const parts: string[][] = [];
  for (let start = 0; start < ids.length; start += REREAD_CHUNK) parts.push(ids.slice(start, start + REREAD_CHUNK));
  return parts;
}

/**
 * The message the quarantined model reads: one JSON object per line, the rows numbered from 1, then
 * the answers passed back, then the question. A handle in a question becomes `row N` or `answer K`;
 * one this call doesn't show (a row now missing, or a row an earlier question named and its answer
 * did not keep) becomes words that say so. No handle reaches the quarantined model. An earlier answer
 * brings the part it answered (task 43 step 4). `pieces` is the question as shown and as written, for
 * the answer's keys.
 */
function render(
  shown: ShownRow[],
  answers: Answer[],
  question: string,
  handles: HandleStore
): { text: string; pieces: Piece[] } {
  const numbers = new Map(shown.map(({ handle }, index) => [handle, index + 1]));
  const answerNumbers = new Map(answers.map(({ handle }, index) => [handle, index + 1]));
  const lines = shown.map(({ kind, text }, index) => JSON.stringify({ row: index + 1, kind, text }));
  for (const [index, answer] of answers.entries()) {
    lines.push(
      JSON.stringify({
        answer: index + 1,
        question: shownText(piecesOf(answer.question, numbers, answerNumbers)),
        ...(answer.part === undefined ? {} : { part: shownText(piecesOf(answer.part, numbers, answerNumbers)) }),
        text: answer.text,
        rows: answer.rows.filter((row) => numbers.has(row)).map((row) => numbers.get(row)),
        texts: Object.entries(answer.texts)
          .filter(([row, text]) => numbers.has(row) && handles.textOf(text) !== null)
          .map(([row, text]) => ({ row: numbers.get(row), text: handles.textOf(text) })),
      })
    );
  }
  const pieces = piecesOf(question, numbers, answerNumbers);
  lines.push(JSON.stringify({ question: shownText(pieces) }));
  return { text: lines.join('\n'), pieces };
}

/** A text as the quarantined model reads it. */
function shownText(pieces: Piece[]): string {
  return pieces.map(({ shown }) => shown).join('');
}

/** A text cut at its handles, each handle shown as its number in this call. */
function piecesOf(text: string, numbers: Map<string, number>, answers: Map<string, number>): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(HANDLE)) {
    const [handle, letter] = match;
    const start = match.index ?? 0;
    if (start > at) pieces.push(plain(text.slice(at, start)));
    pieces.push({ shown: numberOf(handle, letter, numbers, answers), written: handle, handle: true });
    at = start + handle.length;
  }
  if (at < text.length) pieces.push(plain(text.slice(at)));
  return pieces;
}

function plain(words: string): Piece {
  return { shown: words, written: words, handle: false };
}

function numberOf(handle: string, letter: string, numbers: Map<string, number>, answers: Map<string, number>): string {
  if (letter === 'A') return answers.has(handle) ? `answer ${answers.get(handle)}` : 'an answer not shown here';
  return numbers.has(handle) ? `row ${numbers.get(handle)}` : 'a row not shown here';
}

/**
 * The quarantined model's answer, checked (design point 3): it must parse as `{ parts }`, 1 to
 * `MAX_PARTS` of `{ part, answer, rows, texts }`; every number must be a row it was shown (1 to the
 * rows' count), and every row text must be 1 to 100 characters once trimmed, or 1 to 1,000 for a
 * note's row (task 49 step 4). Every part's words must be in the question, and no two parts may name
 * the same words (task 43 step 4). Anything else refuses the whole answer. A number given twice in a
 * part counts once, and so does a row's second text.
 */
function checkAnswer(text: string, kinds: ShownRow['kind'][], pieces: Piece[]): CheckedAnswer | RefusedAnswer {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { refused: 'parse' };
  }
  if (!isRecord(json) || !Array.isArray(json.parts)) return { refused: 'shape' };
  if (json.parts.length < 1 || json.parts.length > MAX_PARTS) return { refused: 'parts' };

  const parts: CheckedPart[] = [];
  for (const raw of json.parts) {
    const part = checkPart(raw, kinds, pieces);
    if ('refused' in part) return part;
    parts.push(part);
  }
  if (new Set(parts.map(({ key }) => key)).size !== parts.length) return { refused: 'part_repeated' };
  return { parts };
}

/** One part, checked as `checkAnswer` says, with its words turned into the main model's own. */
function checkPart(raw: unknown, kinds: ShownRow['kind'][], pieces: Piece[]): CheckedPart | RefusedAnswer {
  const count = kinds.length;
  if (
    !isRecord(raw) ||
    typeof raw.part !== 'string' ||
    typeof raw.answer !== 'string' ||
    !Array.isArray(raw.rows) ||
    !Array.isArray(raw.texts)
  ) {
    return { refused: 'shape' };
  }
  const { answer, rows, texts } = raw;
  if (!rows.every(Number.isInteger) || !texts.every((each) => isRecord(each) && Number.isInteger(each.row) && typeof each.text === 'string')) {
    return { refused: 'shape' };
  }
  const given = texts as { row: number; text: string }[];
  if (!(rows as number[]).every((row) => isShown(row, count)) || !given.every(({ row }) => isShown(row, count))) {
    return { refused: 'row_range' };
  }
  if (given.some(({ text: each }) => each.trim() === '')) return { refused: 'text_blank' };
  if (given.some(({ row, text: each }) => Array.from(each.trim()).length > longestText(kinds[row - 1]))) {
    return { refused: 'text_length' };
  }
  const key = keyOf(raw.part, pieces);
  if (key === null) return { refused: 'part_missing' };

  const once = new Map<number, string>();
  for (const { row, text: each } of given) if (!once.has(row)) once.set(row, each.trim());
  return {
    key,
    answer,
    rows: [...new Set(rows as number[])],
    texts: [...once].map(([row, each]) => ({ row, text: each })),
  };
}

/**
 * A part's words as the main model wrote them, or `null` when the question doesn't hold them. They are
 * found in the question as shown, ignoring case and how much space stands between words, and read
 * back from the question as written: a `row N` the words touch becomes its whole handle.
 */
function keyOf(part: string, pieces: Piece[]): string | null {
  const words = part.trim().split(/\s+/u).filter((word) => word !== '');
  if (words.length === 0) return null;
  const found = new RegExp(words.map(escaped).join('\\s+'), 'iu').exec(shownText(pieces));
  if (!found) return null;

  const start = found.index;
  const end = start + found[0].length;
  let at = 0;
  let key = '';
  for (const piece of pieces) {
    const from = at;
    at += piece.shown.length;
    if (at <= start || from >= end) continue;
    key += piece.handle ? piece.written : piece.written.slice(Math.max(start, from) - from, Math.min(end, at) - from);
  }
  return key;
}

/** A word as a pattern that matches only itself. */
function escaped(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** The longest row text a row of this kind may be given: a whole note for a note, a title's length for the rest. */
function longestText(kind: ShownRow['kind']): number {
  return kind === 'note' ? MAX_NOTE : MAX_ROW_TEXT;
}

/** A row number this call showed: 1 to `count`. */
function isShown(row: number, count: number): boolean {
  return row >= 1 && row <= count;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
