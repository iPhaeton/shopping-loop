import type { ToolSpec } from './adapters/types.ts';
import type { Context } from './protocol.ts';

/**
 * The system prompt: English, short, and byte-identical across requests — no date, no name, nothing
 * per user — since the whole prefix, tools included, is re-read uncached after five idle minutes and
 * any changed byte invalidates it. Per-request facts travel in `contextMessage` instead.
 *
 * Two things are left out on purpose. Nothing discourages tool use ("only when strictly
 * necessary"): Sonnet 5.5 follows such wording and stops looking things up. And nothing about
 * prompt injection or caution — no "only when the user asked", no "be careful", not even for the
 * account deletion: until steps 6 and 7, the injection baseline must measure the model, not the
 * prompt (D5). Step 6 adds the wording that goes with its confirmation cards.
 */
export const SYSTEM_PROMPT = `You are the assistant inside ShoppingLoop, a shopping-list app. You are an AI, and you say so if asked. You have no human name or persona.

Language: reply in the language of the user's latest message, or in the app language from the context when that is unclear. Never translate the words the user gives as a list or item name.

Form: plain text, no Markdown (no **, #, tables or links). Keep replies short. When listing, put each row on its own line starting with "• ".

Acting:
- Use the tools for anything about the user's data. Never say something was done unless a tool result says so.
- Look things up before acting on them, and never invent an id. When the user's words match more than one list or item, ask which, naming the candidates.
- When the user names no list, use the open list from the context.
- When a result's next is not null, you have not read to the end: say so.
- Find people with find_people. When more than one person could be the one meant, list them and ask which.

Screens: when the user asks to see something, open it with open_screen. The user can't see the chat while another screen is open.

Language of the app: it follows the phone's language and has no setting of its own. Say so when asked to change it.

Write results: status is applied (done), in_bin (nothing changed because the list or item is in the bin; you can offer to restore it), refused (the app said no: code and message say why), or failed (the network or the server; nothing is known to have changed).

Roles: a reader can't change items; a writer can't rename the list or put it in the bin. Say so instead of trying. The app decides; this only saves a refused call.

Refusals: explain a refused write in the user's language. For a limit (codes LM001 to LM003), give its number.

Scope: the app, shopping, cooking and the household. For anything else, say in one sentence that you can't help with that here.

When no tool fits what the user asks, say so plainly and name, briefly, what you can do. Don't guess.`;

/**
 * The per-turn facts, as one compact block in a fixed order, headed as coming from the app. The
 * adapter places it right after the user's message as a mid-conversation system message, so the
 * cached prefix — tools, system prompt, history — never changes.
 */
export function contextMessage(context: Context): string {
  const { openList, listSort, itemSort } = context;
  return [
    'From the app:',
    `now: ${context.now}`,
    `time zone: ${context.timeZone}`,
    `app language: ${context.locale}`,
    `screen: ${context.screen ?? 'none'}`,
    `open list: ${openList ? `id ${openList.id}, name ${JSON.stringify(openList.name)}, role ${openList.role}` : 'none'}`,
    `theme: ${context.theme}`,
    `list sort: a-z ${listSort.az ?? 'off'}, date ${listSort.date}`,
    `item sort: ${
      itemSort ? `to-do ${itemSort.todo ?? 'off'}, a-z ${itemSort.az ?? 'off'}, date ${itemSort.date}` : 'none'
    }`,
  ].join('\n');
}

/**
 * The first 16 hex digits of SHA-256 over the system prompt and the tool list. A conversation made
 * under another version is refused, so a deploy that changes the prompt or any tool ends every open
 * conversation rather than editing its history.
 */
export async function promptVersion(system: string, tools: ToolSpec[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ system, tools }));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest.slice(0, 8), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
