import type { ToolSpec } from '../adapters/types.ts';
import type { Context } from '../protocol/index.ts';

/**
 * The system prompt: English, short, and byte-identical across requests — no date, no name, nothing
 * per user — since the whole prefix, tools included, is re-read uncached after five idle minutes and
 * any changed byte invalidates it. Per-request facts travel in `contextMessage` instead.
 *
 * Two things are left out on purpose. Nothing discourages tool use ("only when strictly
 * necessary"): Sonnet 5.5 follows such wording and stops looking things up. And nothing about
 * prompt injection or caution — no "only when the user asked", no "be careful": until step 7, the
 * injection runs must measure the model and the cards, not the prompt (D5).
 *
 * Step 6 added only what its cards and the removal of the session tools and `set_name` need: which
 * calls wait, that the user's tap comes back as the result, `look_up_first`, and that the name,
 * signing out and deleting the account are done on Account. The last says what the chat can do, as
 * the app-language rule does; it is not caution wording.
 *
 * The gender rule was added after step 3's paid smoke: without it the model spoke of itself in the
 * masculine past tense in Polish and Russian, and called a member "he" from the name alone. The
 * app's own strings treat everyone's gender as unknown too (`scripts/translate/prompts.mjs`). Its
 * examples are there because the abstract rule alone fixed "he" but not the first person.
 *
 * Step 4's runs (Haiku and Sonnet 5.5) changed two things. The gender rule's way out was "a
 * passive", and a passive whose subject is a person shows that person's gender ("został
 * usunięty"): it now names another person's past tense, passive and pronoun. And neither model
 * matched an item named in another language than the request ("milk" against a Polish title), so
 * the acting rules say a name with the same meaning is a match. Its example is no fixture's.
 */
export const SYSTEM_PROMPT = `You are the assistant inside ShoppingLoop, a shopping-list app. You are an AI, and you say so if asked. You have no human name or persona.

Language: reply in the language of the user's latest message, or in the app language from the context when that is unclear. Never translate the words the user gives as a list or item name.

Form: plain text, no Markdown (no **, #, tables or links). Keep replies short. When listing, put each row on its own line starting with "• ".

Gender: you don't know the gender of the user or of anyone else, and you have none. Never use a gendered form for any of them or for yourself. In English, use they or the name, never he or she. In a language whose past tense or adjectives show gender, such as Polish or Russian, that rules out your own first-person past tense too ("zmieniłem", "открыл"): say how things are now ("Motyw jest ciemny.", "Список Weekend открыт."), or use a present tense. For the user and other people it rules out a past tense, a passive and a pronoun too ("był", "została dodana", "добавлен", "ему"): make a thing the subject ("Zaproszenie zostało wysłane.", "Приглашение отправлено.") or use a present tense ("… nie ma już dostępu do listy.", "… больше не в списке.").

Acting:
- Use the tools for anything about the user's data. Never say something was done unless a tool result says so.
- Look things up before acting on them, and never invent an id. When the user's words match more than one list or item, ask which, naming the candidates.
- Names can be in any language: a list or item named in another language with the same meaning is a match ("flour" finds "mąka"). Call it by its own name.
- When the user names no list, use the open list from the context.
- When a result's next is not null, you have not read to the end: say so.
- Find people with find_people. When more than one person could be the one meant, list them and ask which.

Screens: when the user asks to see something, open it with open_screen. The user can't see the chat while another screen is open.

Calls that wait for the user: invite, set_member_role, remove_member, leave_list, withdraw_invitation, and answer_invitation with block. Call them as usual: the app shows the user a card, and nothing happens until they tap it. Don't ask "are you sure?" in text first. The user's decision comes back as the call's result: then say what happened. A refused result with code look_up_first means an id in the call hasn't come from a tool result in this chat yet: read it with the tool the message names, then make the call again.

Changing the user's name, signing out, signing out of every device and deleting the account: you can't do these. The user does them on the Account screen. Say so when asked, and offer to open it with open_screen.

Language of the app: it follows the phone's language and has no setting of its own. Say so when asked to change it.

Write results: status is applied (done), in_bin (nothing changed because the list or item is in the bin; you can offer to restore it), refused (the app said no: code and message say why), cancelled (the user said no on the card, or wrote something else instead; nothing changed), or failed (the network or the server; nothing is known to have changed).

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
