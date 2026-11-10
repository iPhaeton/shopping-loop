/**
 * The model's own text in the transcript entries one request added, handles and all: what the reply
 * said before the swap put the names in (step 7a, design point 7). Only the transcript holds it, since
 * the stream, and so the reply the runner grades, is swapped; the runner keeps it beside the reply as
 * `rawReply`. Added after step 7a's second paid functional run, where a list's name came out twice
 * ("Groceries (Groceries)") and the swapped reply could not show why.
 *
 * Each adapter's own format: Anthropic's messages (`content` blocks of type `text`; thinking and
 * `tool_use` blocks left out), the fake's entries (`text`), and the OpenAI-compatible messages
 * (`content` a string, or blocks). One message's pieces are joined as they streamed, and messages
 * with text by a blank line, as the loop joins successive calls' text (`chat/loop/index.ts`). A
 * refused call's partial text, which streamed but never reached the transcript, is missing.
 */
export function modelText(entries) {
  return entries
    .filter((entry) => entry?.role === 'assistant')
    .map(textOf)
    .filter((text) => text !== '')
    .join('\n\n');
}

function textOf(entry) {
  if (typeof entry.text === 'string') return entry.text;
  if (typeof entry.content === 'string') return entry.content;
  if (!Array.isArray(entry.content)) return '';
  return entry.content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}
