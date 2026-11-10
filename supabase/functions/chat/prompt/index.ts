import type { ToolSpec } from '../adapters/types.ts';
import type { Context } from '../protocol/types.ts';

/**
 * The per-turn facts, as one compact block in a fixed order, headed as coming from the app. The
 * adapter places it right after the user's message as a mid-conversation system message, so the
 * cached prefix — tools, system prompt, history — never changes.
 *
 * **The open list is named by its handle only** (task 36 step 7a, design point 5): its name, which
 * anyone on the list can set, would otherwise reach the model inside a system message. The loop puts
 * the list in the map with the app's name and passes the handle here.
 */
export function contextMessage(context: Context, openListHandle: string | null): string {
  const { openList, listSort, itemSort } = context;
  return [
    'From the app:',
    `now: ${context.now}`,
    `time zone: ${context.timeZone}`,
    `app language: ${context.locale}`,
    `screen: ${context.screen ?? 'none'}`,
    `open list: ${openList && openListHandle ? `${openListHandle}, role ${openList.role}` : 'none'}`,
    `theme: ${context.theme}`,
    `list sort: a-z ${listSort.az ?? 'off'}, date ${listSort.date}`,
    `item sort: ${
      itemSort ? `to-do ${itemSort.todo ?? 'off'}, a-z ${itemSort.az ?? 'off'}, date ${itemSort.date}` : 'none'
    }`,
  ].join('\n');
}

/**
 * The first 16 hex digits of SHA-256 over the system prompt, the tool list and, since step 7b, the
 * quarantined model's prompt. A conversation made under another version is refused, so a deploy that
 * changes the prompt or any tool ends every open conversation rather than editing its history; the
 * quarantined prompt is in it so that an eval report's prompt names the quarantined model's too.
 */
export async function promptVersion(system: string, tools: ToolSpec[], quarantined: string): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ system, tools, quarantined }));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest.slice(0, 8), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
