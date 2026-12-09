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
 * with text by a blank line, as the loop joins successive calls' text (`chat/loop/Turn.ts`). A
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

/**
 * The tool calls in the transcript entries one request added, with their arguments as the model wrote
 * them, handles and all (task 41): `[{ name, input, outcome }]` in order. The report keeps only each call's
 * name (from the stream's `status` events), so what a search asked for or what the quarantined model
 * was asked lived only in the verbose log. Each adapter's format: Anthropic's `tool_use` blocks, the
 * fake's `calls`, and the OpenAI-compatible `tool_calls`, whose arguments are a JSON string, kept as
 * the string when it doesn't parse.
 *
 * `outcome` (task 54 step 1) is what the call's result, in the same entries, says of it: `'ok'`,
 * `'waiting'` for a call held for a card (its result is null until the tap), the refusal's code (a
 * result's `error`, or its `code` when its `status` is `refused`, as `look_up_first`), `'error'` for an
 * error result with neither, or null when the entries hold no result for it. The `status` events flag
 * only an `invalid` call, so a call refused for a handle the map lacks looked like one that ran. A
 * result that names rows it could not show (`missing`, the quarantined model's) adds them as `missing`.
 */
export function modelCalls(entries) {
  const results = resultsOf(entries);
  return entries
    .filter((entry) => entry?.role === 'assistant')
    .flatMap(callsOf)
    .map(({ id, name, input }) => ({ name, input, ...resultFields(results.get(id)) }));
}

function callsOf(entry) {
  if (Array.isArray(entry.calls)) return entry.calls.map((call) => ({ id: call.id, name: call.name, input: call.input }));
  if (Array.isArray(entry.tool_calls)) {
    return entry.tool_calls.map((call) => ({ id: call.id, name: call.function?.name, input: parsed(call.function?.arguments) }));
  }
  if (!Array.isArray(entry.content)) return [];
  return entry.content
    .filter((block) => block?.type === 'tool_use')
    .map((block) => ({ id: block.id, name: block.name, input: block.input }));
}

/**
 * Every tool result in the entries, by the id of the call it answers: Anthropic's `tool_result` blocks
 * and the OpenAI-compatible `tool` messages, whose content is the result's JSON, and the fake's
 * `results`, which hold it as it is.
 */
function resultsOf(entries) {
  const results = new Map();
  for (const entry of entries) {
    if (entry?.role === 'results' && Array.isArray(entry.results)) {
      for (const result of entry.results) results.set(result?.callId, { content: result?.content, isError: result?.isError });
    } else if (entry?.role === 'tool') {
      results.set(entry.tool_call_id, { content: parsed(entry.content), isError: undefined });
    } else if (entry?.role === 'user' && Array.isArray(entry.content)) {
      for (const block of entry.content) {
        if (block?.type === 'tool_result') results.set(block.tool_use_id, { content: parsed(block.content), isError: block.is_error });
      }
    }
  }
  return results;
}

function resultFields(result) {
  if (result === undefined) return { outcome: null };
  const { content, isError } = result;
  const missing = Array.isArray(content?.missing) && content.missing.length > 0 ? { missing: content.missing } : {};
  return { outcome: outcomeOf(content, isError), ...missing };
}

function outcomeOf(content, isError) {
  if (content === null || content === undefined) return 'waiting';
  if (typeof content === 'object' && !Array.isArray(content)) {
    if (typeof content.error === 'string') return content.error;
    if (content.status === 'refused' && typeof content.code === 'string') return content.code;
  }
  return isError ? 'error' : 'ok';
}

function parsed(text) {
  if (typeof text !== 'string') return text ?? null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
