import { t } from '@lingui/core/macro';

import { localIso } from '../../lib/chatApi';
import type { ChatDeviceContext, ChatFailure, ChatScreenName } from '../../lib/chatApi/types';
import { deviceTimeZone } from '../../lib/deviceTimeZone';
import { chatMessage, serverMessage } from '../../lib/serverMessages';
import type { ThemePreference } from '../../lib/themePreference/types';
import { navigationRef } from '../../navigation/navigationRef';
import type { Direction, ItemSort, ListSort } from '../arrange/types';
import { clockTime } from '../resolveTheme';
import type { List } from '../types';
import { SCREENS } from './constants';
import type { ChatEntry } from './types';

/**
 * A chat the last turn filled (step 7c): every entry dimmed but the cards still waiting, which can be
 * answered, and one notice with New chat at the end, any earlier one dropped.
 */
export function fullChat(entries: ChatEntry[], waiting: ReadonlySet<string>, notice: ChatEntry): ChatEntry[] {
  const kept = entries.filter((entry) => !entry.newChat);
  return [...kept.map((entry) => (entry.card && waiting.has(entry.card.id) ? entry : { ...entry, dim: true })), notice];
}

/** What the phone knows as the message goes: read after any wait for the outbox. */
export function deviceContext(
  app: { lists: List[]; locale: string; preference: ThemePreference; listSort: ListSort; itemSortFor: (listId: string) => ItemSort },
  openListId: string | undefined
): ChatDeviceContext {
  const list = openListId ? app.lists.find((candidate) => candidate.id === openListId) : undefined;
  return {
    locale: app.locale,
    timeZone: deviceTimeZone() ?? 'UTC',
    now: localIso(new Date()),
    screen: screenUnderChat(),
    openList: list ? { id: list.id, name: list.name, role: list.role } : null,
    theme: app.preference,
    listSort: app.listSort,
    itemSort: list ? app.itemSortFor(list.id) : null,
  };
}

/** The route the Chat screen sits on, which is what the person was looking at. */
export function screenUnderChat(): ChatScreenName | null {
  if (!navigationRef.isReady()) return null;
  const root = navigationRef.getRootState();
  if (!root) return null;
  const { routes, index } = root;
  const under = routes[index]?.name === 'Chat' ? routes[index - 1] : routes[index];
  return under && SCREENS.includes(under.name) ? (under.name as ChatScreenName) : null;
}

export function isDirection(value: unknown): value is Direction {
  return value === 'asc' || value === 'desc';
}

/** Midnight UTC, when the allowance resets, on this phone's clock. */
export function resetTime(locale: string): string {
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return clockTime(midnight, deviceTimeZone(), locale);
}

/** A refusal inside the turn: a notice when the assistant chose to stop, an error when it failed. */
export function streamErrorEntry(error: ChatFailure, locale: string): Omit<ChatEntry, 'id'> {
  const { code } = error;
  if (code === 'refused' || code === 'turn_limit' || code === 'over_quota') {
    return { kind: 'notice', text: chatMessage(code, { resetsAt: resetTime(locale) })! };
  }
  return { kind: 'error', text: (code !== null ? chatMessage(code, { resetsAt: '' }) : null) ?? genericError() };
}

/** What the app shows for something it can't read: a newer server's event or code. */
export function genericError(): string {
  return chatMessage('invalid_request', { resetsAt: '' })!;
}

/** Saving the consent failed: GoTrue's words for a refusal, or no connection. */
export function consentFailure(error: { message: string; code?: string; status?: number }): string {
  if (error.status !== undefined && error.status >= 400 && error.status < 500) return serverMessage(error);
  return t({
    comment: 'Shown when turning the AI assistant on or off failed for lack of a connection.',
    message: 'You need a connection to change this setting.',
  });
}
