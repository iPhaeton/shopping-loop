import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { isEmailAddress } from '../../lib/emailAddress';
import { searchUsers } from '../../lib/membersApi';
import type { UserSuggestion } from '../../lib/membersApi/types';
import { AddBar } from '../AddBar';
import { Card } from '../Card';
import { AddressSuggestion } from './AddressSuggestion';
import { DEBOUNCE_MS, MIN_QUERY_LENGTH } from './constants';
import { Suggestion } from './Suggestion';
import { useStyles } from './styles';
import type { Props } from './types';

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
          {email ? <AddressSuggestion email={email} disabled={disabled} onSelect={onSelect} /> : null}
          {nameRows.map((user, index) => (
            <Suggestion
              key={user.userId}
              user={user}
              divided={index > 0 || email !== null}
              disabled={disabled}
              onSelect={onSelect}
            />
          ))}
        </Card>
      ) : null}
    </View>
  );
}
