import { t } from '@lingui/core/macro';

import type { ChatScreenName } from '../lib/chatApi/types';
import type { SitePage } from '../lib/siteLinks/types';
import type { ThemePreference } from '../lib/themePreference/types';
import type { ItemSort, ListSort } from './arrange/types';

/**
 * The AI assistant's fixed words (task 36): the working line and the notes `ChatProvider` adds as a
 * turn goes. A list's name in a note is as the person typed it, never inflected; each note says what
 * happened without a subject, so nothing gives the app or the assistant a gender.
 *
 * Names a screen, a theme, a sort button or a site page already has are the same messages, with the
 * same comments, as where the app shows them, so each is translated once.
 */

export function offlineError(): string {
  return t({
    comment: "An error in the AI assistant chat: the phone couldn't reach the server, so the message, which is back in the box to type in, wasn't sent.",
    message: "You're offline. Your message wasn't sent.",
  });
}

/** The working line's words. */
export function workingText(kind: 'read' | 'write'): string {
  return kind === 'read'
    ? t({
        comment: 'A line with a spinner in the AI assistant chat, while the assistant reads the lists or other data. VoiceOver reads it once.',
        message: 'Looking things up…',
      })
    : t({
        comment: 'A line with a spinner in the AI assistant chat, while the assistant changes something. VoiceOver reads it once.',
        message: 'Making changes…',
      });
}

export function unsavedNote(): string {
  return t({
    comment: "A note in the AI assistant chat: some changes made on this phone haven't reached the server yet, so the assistant answers without them.",
    message: "Some changes on this phone aren't saved yet. The assistant can't see them.",
  });
}

export function stoppedNote(): string {
  return t({
    comment: 'A note in the AI assistant chat after the person pressed Stop: what the assistant had already changed stays changed.',
    message: 'Stopped. Changes made so far are kept.',
  });
}

export function droppedNote(): string {
  return t({
    comment: 'A note in the AI assistant chat when the connection was lost before the answer finished: what the assistant had already changed stays changed.',
    message: 'The connection dropped. Changes made so far are kept.',
  });
}

/** Appearance's own names for the three themes, as Account's picker shows them. */
function themeName(theme: ThemePreference): string {
  switch (theme) {
    case 'day':
      return t({ comment: 'Appearance picker option: the light theme. Fits about 9 characters, one of three equal segments.', message: 'Day' });
    case 'night':
      return t({ comment: 'Appearance picker option: the dark theme. Fits about 9 characters, one of three equal segments.', message: 'Night' });
    case 'auto':
      return t({
        comment: 'Appearance picker option: switches between the light and dark themes at sunrise and sunset. Fits about 8 characters, one of three equal segments.',
        message: 'Auto',
      });
  }
}

export function themeNote(preference: ThemePreference): string {
  const theme = themeName(preference);
  return t({
    comment:
      'A note in the AI assistant chat: the assistant changed the theme. {theme} is the theme\'s name as the Appearance picker shows it (Day, Night or Auto). Say what happened without a subject: never a form that gives the app or the assistant a gender.',
    message: `Theme set to ${theme}`,
  });
}

/**
 * The lit sort button's face, as the sort buttons show it — the first key the sort compares by — or
 * `null` when only the date is on.
 */
function sortFace(sort: ListSort | ItemSort): string | null {
  const todo = 'todo' in sort ? sort.todo : null;
  if (todo === 'first') {
    return t({
      comment: 'Sort button: items still to do go first. Fits about 11 characters (10 in Cyrillic), one of three equal buttons: anything longer is cut off.',
      message: 'To Do First',
    });
  }
  if (todo === 'last') {
    return t({
      comment:
        'Sort button (lit): items still to do go last, so done items come first. Fits about 11 characters (10 in Cyrillic), one of three equal buttons: anything longer is cut off.',
      message: 'To Do Last',
    });
  }
  if (sort.az === 'asc') {
    return t({ comment: 'Sort button, alphabetical: the first and last letters of the alphabet. Fits about 10 characters.', message: 'A–Z' });
  }
  if (sort.az === 'desc') {
    return t({
      comment: 'Sort button (lit), reverse alphabetical: the last and first letters of the alphabet. Fits about 10 characters.',
      message: 'Z–A',
    });
  }
  return null;
}

export function listsSortedNote(sort: ListSort): string {
  const order = sortFace(sort);
  return order === null
    ? t({
        comment: 'A note in the AI assistant chat: the assistant sorted the My Lists screen by date only. Say what happened without a subject.',
        message: 'Lists sorted by date',
      })
    : t({
        comment:
          "A note in the AI assistant chat: the assistant changed how the My Lists screen sorts. {order} is the label of the sort button now lit, as that screen shows it (e.g. A–Z, Z–A). Say what happened without a subject.",
        message: `Lists sorted ${order}`,
      });
}

export function listSortedNote(list: string, sort: ItemSort): string {
  const order = sortFace(sort);
  return order === null
    ? t({
        comment:
          "A note in the AI assistant chat: the assistant sorted one list's items by date only. {list} is the list's name as the person typed it: never inflect it. Say what happened without a subject.",
        message: `${list} sorted by date`,
      })
    : t({
        comment:
          "A note in the AI assistant chat: the assistant changed how one list's items are sorted. {list} is the list's name as the person typed it: never inflect it. {order} is the label of the sort button now lit, as the list's screen shows it (e.g. A–Z, To Do First). Say what happened without a subject.",
        message: `${list} sorted ${order}`,
      });
}

/** The note for an `open_screen`, or `null` for a list this phone can't name. */
export function openedNote(screen: ChatScreenName, list: string | null, bin: boolean): string | null {
  switch (screen) {
    case 'ListDetail':
      if (list === null) return null;
      return bin
        ? t({
            comment:
              "A note in the AI assistant chat: the assistant opened the deleted items (the bin) of a list. {list} is the list's name as the person typed it: never inflect it. Say what happened without a subject.",
            message: `Opened deleted items in ${list}`,
          })
        : t({
            comment:
              "A note in the AI assistant chat: the assistant opened a list's screen. {list} is the list's name as the person typed it: never inflect it. Say what happened without a subject.",
            message: `Opened ${list}`,
          });
    case 'Sharing':
      if (list === null) return null;
      return t({
        comment:
          "A note in the AI assistant chat: the assistant opened the Sharing screen (who has access to a list) for a list. {list} is the list's name as the person typed it: never inflect it. Say what happened without a subject.",
        message: `Opened Sharing for ${list}`,
      });
    case 'Lists':
      if (bin) {
        return t({
          comment: 'A note in the AI assistant chat: the assistant opened the deleted lists (the bin) on the My Lists screen. Say what happened without a subject.',
          message: 'Opened deleted lists',
        });
      }
      return openedScreenNote(
        t({
          comment:
            "Title (heading) of the app's main screen, which shows every list of the person's. Set large beside three round buttons: fits about 10 characters (9 in Cyrillic), so a plain 'Lists' is fine where 'My Lists' runs longer.",
          message: 'My Lists',
        })
      );
    case 'Account':
      return openedScreenNote(
        t({ comment: "The Account screen's title, and the label of the button that opens it.", message: 'Account' })
      );
    case 'Notifications':
      return openedScreenNote(
        t({
          comment: 'The Notifications screen: its title, and the label of the bell button that opens it.',
          message: 'Notifications',
        })
      );
    case 'BlockedPeople':
      return openedScreenNote(
        t({
          comment:
            "The Blocked people screen: its title, and the buttons that open it from Account and Notifications. Fits about 15 characters (13 in Cyrillic): the screen's title is set large.",
          message: 'Blocked people',
        })
      );
  }
}

function openedScreenNote(screen: string): string {
  return t({
    comment:
      'A note in the AI assistant chat: the assistant opened a screen of the app. {screen} is that screen\'s title as the app shows it (My Lists, Account, Notifications, Blocked people). Say what happened without a subject.',
    message: `Opened ${screen}`,
  });
}

export function openedPageNote(sitePage: SitePage): string {
  const page = siteLinkLabel(sitePage);
  return t({
    comment:
      "A note in the AI assistant chat: the assistant opened a page of ShoppingLoop's website in the browser. {page} is the link's name as Account shows it (Privacy Policy, Terms of Use, Support). Say what happened without a subject.",
    message: `Opened ${page}`,
  });
}

/** Account's names for the website's pages. */
function siteLinkLabel(page: SitePage): string {
  switch (page) {
    case 'privacy':
      return t({
        comment:
          "Link at the foot of the Account screen: opens ShoppingLoop's Privacy Policy on its website. Use this document's usual name in this language. The links wrap onto another line when they don't fit.",
        message: 'Privacy Policy',
      });
    case 'terms':
      return t({
        comment:
          "Link at the foot of the Account screen: opens ShoppingLoop's Terms of Use on its website. Use this document's usual name in this language. The links wrap onto another line when they don't fit.",
        message: 'Terms of Use',
      });
    case 'support':
      return t({
        comment:
          "Link at the foot of the Account screen: opens the help page on ShoppingLoop's website, with answers to common questions and the support email address. A short word.",
        message: 'Support',
      });
  }
}

