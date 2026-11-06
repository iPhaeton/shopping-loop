import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { searchUsers } from '../../lib/membersApi';
import type { UserSuggestion } from '../../lib/membersApi/types';
import { AddBar } from '../AddBar';
import { Avatar } from '../Avatar';
import { Card } from '../Card';
import { DEBOUNCE_MS, MIN_QUERY_LENGTH } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * Sharing's invite bar: `AddBar`'s pill — the name field with `Invite` inside it, as Lists and List
 * detail put their Create and Add — suggesting at most 5 other accounts as you type, debounced so
 * every keystroke doesn't fire a query.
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

  useEffect(() => {
    if (selected) {
      setSuggestions([]);
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const { users } = await searchUsers(trimmed, listId);
        if (!cancelled) setSuggestions(users ?? []);
      })();
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, selected, listId]);

  return (
    <View>
      <AddBar
        value={value}
        onChangeText={onChangeText}
        placeholder={t({
          comment: 'Placeholder of the field on the Sharing screen where an owner looks up someone to invite. Fits about 22 characters (20 in Cyrillic) beside the Invite button.',
          message: 'Start typing a name',
        })}
        accessibilityLabel={t({
          comment: "A person's name: the label of a field or a value on screen.",
          message: 'Name',
        })}
        autoCapitalize="words"
        buttonLabel={t({
          comment: 'Button (verb) beside the field: invites the person picked to the list. Fits about 10 characters.',
          message: 'Invite',
        })}
        canSubmit={canInvite}
        onSubmit={onInvite}
      />
      {suggestions.length > 0 ? (
        <Card style={styles.suggestions}>
          {suggestions.map((user, index) => {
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
                onPress={() => onSelect(user)}
                style={({ pressed }) => [
                  styles.suggestion,
                  index > 0 && styles.suggestionDivider,
                  pressed && styles.pressed,
                ]}>
                <Avatar id={user.userId} name={name} size={30} />
                <Text style={styles.suggestionText} numberOfLines={1}>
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
