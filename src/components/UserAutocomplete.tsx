import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { isEmailAddress } from '../lib/emailAddress';
import { searchUsers, type UserSuggestion } from '../lib/membersApi';
import { themedStyles } from '../state/ThemeContext';
import { fonts, spacing } from '../theme';
import { AddBar } from './AddBar';
import { AddressStand, Avatar } from './Avatar';
import { Card } from './Card';

/**
 * Whom `Invite` goes to: a person a name search found, or an email address typed whole (task 47).
 * The address is trimmed and lowercased, as the database keeps it.
 */
export type InviteTarget = ({ kind: 'person' } & UserSuggestion) | { kind: 'address'; email: string };

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 300;

/** `AddBar`'s height, and the gap the mockup leaves between it and the suggestions. */
const BAR_H = 52;
const SUGGESTIONS_GAP = 6;

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSelect: (target: InviteTarget) => void;
  /** What the parent currently holds selected — gates the search and hides the suggestion list once
   * something is picked, without this component duplicating state the parent already owns. */
  selected: InviteTarget | null;
  /** Whether `Invite` is live — the parent's call: somebody picked, and nothing in flight. */
  canInvite: boolean;
  onInvite: () => void;
  /**
   * The list being shared. An owner is then not offered its members, nor anyone already invited to
   * it — the database filters them before picking five (task 28; backlog #23).
   */
  listId?: string;
  disabled?: boolean;
};

/**
 * Sharing's invite bar: `AddBar`'s pill — the name field with `Invite` inside it, as Lists and List
 * detail put their Create and Add — suggesting at most 5 other accounts as you type, debounced so
 * every keystroke doesn't fire a query.
 *
 * **An email address** (task 47): once the trimmed text is a whole address (`isEmailAddress`, the
 * database's own rule), a row offering to invite it comes first, above whatever the name search —
 * which still runs — turns up. It shows and picks the address lowercased: the field capitalises
 * words, for names, so iOS types `Anna.kowalska@…`.
 *
 * **When a name search finds nobody**, the card says so and points to the address instead — only for
 * the text the answer was for, so never while the debounce or the search is pending, never for a
 * failed search, and never once the text holds an `@`. "No one found", not "isn't on ShoppingLoop":
 * the search leaves out the list's members and anyone already invited, and matches names only.
 *
 * **The suggestions float over whatever lies below the bar** — the header's `Hillside` and the
 * member cards — rather than pushing it down: the bar lives in a pinned header, and a header that
 * grew with every keystroke would shove the whole roster about. So they hang outside this view's
 * bounds, and two things keep them live there. The caller must raise the block holding this bar
 * over its later siblings (`zIndex`), or those draw on top. And a tap outside a parent's frame
 * still reaches a child on iOS only because Fabric keeps hit-testing through a view whose children
 * overflow it (a nonzero `overflowInset`) — the rows below the header's own bottom edge rely on it.
 */
export function UserAutocomplete({
  value,
  onChangeText,
  onSelect,
  selected,
  canInvite,
  onInvite,
  listId,
  disabled = false,
}: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const [suggestions, setSuggestions] = useState<UserSuggestion[]>([]);
  // The trimmed text whose name search answered with nobody, or null. Compared with the text now, so
  // a stale empty answer never shows the no-match line for what is typed since.
  const [emptyFor, setEmptyFor] = useState<string | null>(null);

  useEffect(() => {
    if (selected) {
      setSuggestions([]);
      setEmptyFor(null);
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setEmptyFor(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const { users } = await searchUsers(trimmed, listId);
        if (cancelled) return;
        setSuggestions(users ?? []);
        // `null` is a failed search, which says nothing about who exists.
        setEmptyFor(users && users.length === 0 ? trimmed : null);
      })();
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, selected, listId]);

  const trimmed = value.trim();
  const email = !selected && isEmailAddress(trimmed) ? trimmed.toLowerCase() : null;
  const noMatch =
    !selected && emptyFor === trimmed && trimmed.length >= MIN_QUERY_LENGTH && !trimmed.includes('@');
  const nameRows = selected ? [] : suggestions;

  const nameField = t({
    comment:
      'Placeholder of the field on the Sharing screen where an owner looks up someone to invite, by their name or their email address; also what VoiceOver calls the field. Fits about 22 characters (20 in Cyrillic) beside the Invite button.',
    message: 'Name or email',
  });

  return (
    <View>
      <AddBar
        value={value}
        onChangeText={onChangeText}
        placeholder={nameField}
        accessibilityLabel={nameField}
        autoCapitalize="words"
        buttonLabel={t({
          comment: 'Button (verb) beside the field: invites the person picked to the list. Fits about 10 characters.',
          message: 'Invite',
        })}
        canSubmit={canInvite}
        onSubmit={onInvite}
      />
      {noMatch ? (
        <Card style={styles.suggestions}>
          <Text style={styles.noMatch}>
            {t({
              comment:
                'In the suggestions under the invite field on Sharing, when a search by name found nobody. ShoppingLoop is the app\'s name: never translate it. "they" is one person whose gender is unknown: avoid gendered forms.',
              message: "No one found. If they're not on ShoppingLoop yet, type their email address.",
            })}
          </Text>
        </Card>
      ) : email || nameRows.length > 0 ? (
        <Card style={styles.suggestions}>
          {email ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t({
                comment:
                  'VoiceOver only: the suggestion under the invite field that invites an email address; tapping picks it. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
                message: `Invite ${email} by email`,
              })}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => onSelect({ kind: 'address', email })}
              style={({ pressed }) => [styles.addressSuggestion, pressed && styles.pressed]}>
              <AddressStand email={email} size={30} />
              <View style={styles.addressText}>
                <Text style={styles.addressLead}>
                  {t({
                    comment:
                      'Above an email address in the suggestions under the invite field on Sharing: tapping invites that address. Fits about 35 characters.',
                    message: 'Invite by email',
                  })}
                </Text>
                <Text style={styles.suggestionText}>{email}</Text>
              </View>
            </Pressable>
          ) : null}
          {nameRows.map((user, index) => {
            const name = user.name;
            return (
              <Pressable
                key={user.userId}
                accessibilityRole="button"
                accessibilityLabel={t({
                  comment:
                    "VoiceOver only: a suggested person under the invite field; tapping picks them. {name} is a person's name as they typed it: never inflect it. Their gender is unknown.",
                  message: `Invite ${name}`,
                })}
                accessibilityState={{ disabled }}
                disabled={disabled}
                onPress={() => onSelect({ kind: 'person', ...user })}
                style={({ pressed }) => [
                  styles.suggestion,
                  (index > 0 || email !== null) && styles.suggestionDivider,
                  pressed && styles.pressed,
                ]}>
                <Avatar id={user.userId} name={name} size={30} />
                <Text style={[styles.suggestionText, styles.name]} numberOfLines={1}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </Card>
      ) : null}
    </View>
  );
}

// A frosted card of 44pt rows hanging 6pt under the bar, in the bar's own 20pt margins, with a
// deeper shadow than a card resting on the land — it floats over the header and the roster.
const useStyles = themedStyles((colors) => ({
  suggestions: {
    position: 'absolute',
    top: BAR_H + SUGGESTIONS_GAP,
    left: 20,
    right: 20,
    boxShadow: `0px 8px 28px ${colors.barShadow}`,
  },
  suggestion: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 15,
  },
  suggestionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  pressed: {
    opacity: 0.6,
  },
  suggestionText: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  name: {
    flex: 1,
  },
  // Task 47's address row: as tall as its address needs, never cut — an address wraps (at a hyphen,
  // or between characters) rather than lose its end, which is the part that tells two apart.
  addressSuggestion: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 15,
    paddingVertical: spacing.sm,
  },
  addressText: {
    flex: 1,
  },
  addressLead: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  // Plain text, a row's 44 for one line. `text`, not `textSecondary`: by night on the smallest phone
  // the moon glows through the card's blur under its end (3.99 there; step 2's address cue).
  noMatch: {
    paddingHorizontal: 15,
    paddingVertical: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
}));
