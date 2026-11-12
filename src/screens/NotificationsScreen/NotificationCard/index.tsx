import { Trans } from '@lingui/react';
import { useLingui } from '@lingui/react/macro';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Card } from '../../../components/Card';
import { ChevronIcon } from '../../../components/icons';
import { PillButton } from '../../../components/PillButton';
import { spokenList } from '../../../i18n/spokenList';
import { ago } from '../../../lib/ago';
import { useTheme } from '../../../state/ThemeContext/useTheme';
import { useStyles } from './styles';
import type { Props } from './types';
import { held, roleLead, sentence } from './utils';

export function NotificationCard({
  notification: n,
  dots,
  inFlight,
  confirmingBlockId,
  setConfirmingBlockId,
  answer,
  lists,
  now,
  navigation,
}: Props) {
  const styles = useStyles();
  const { t, i18n } = useLingui();
  const { colors } = useTheme();

  const dotted = dots.has(n.id);
  const invitation = n.kind === 'list_invitation' ? n : null;
  const name = n.actorName;
  const listName = n.listName;
  const joined = invitation !== null && invitation.status === 'accepted';
  const outcome = !invitation
    ? null
    : joined
      ? t({
          comment: 'Under an invitation this person accepted: they are now a member of the list. Short, small print.',
          message: 'You joined',
        })
      : invitation.status === 'declined'
        ? t({ comment: 'Under an invitation this person declined (a state, not a button). Short, small print.', message: 'Declined' })
        : invitation.available
          ? null
          : t({
              comment: 'Under an invitation that can no longer be answered: the list was deleted or the invitation withdrawn. Short, small print.',
              message: 'No longer available',
            });
  const pending = invitation !== null && outcome === null;
  const resolved = invitation !== null && outcome !== null;
  const opens = invitation ? invitation.status === 'accepted' : n.kind === 'invitation_accepted' && held(lists, n.listId);

  const age = ago(n.createdAt, now);
  // The line under the sentence: a pending invitation's role, a resolved one's outcome in its
  // place, an answer's age alone.
  const lead = pending && invitation ? roleLead(invitation.role) : outcome;
  const unread = t({
    comment: 'VoiceOver only: the dot on an avatar that marks a notification not seen before.',
    message: 'Unread',
  });

  const body = (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Avatar id={n.actorId} name={n.actorName} />
        {dotted ? <View accessible accessibilityLabel={unread} style={styles.dot} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={[styles.sentence, resolved && styles.muted, dotted && styles.strong]}>
          <Trans
            {...sentence(
              n.kind,
              <Text style={styles.strong}>{name}</Text>,
              <Text style={styles.strong}>{listName}</Text>
            )}
          />
        </Text>
        <Text style={styles.meta}>
          {joined ? <Text style={styles.joined}>{lead}</Text> : lead}
          {lead ? ' · ' : ''}
          {age}
        </Text>
      </View>
      {opens ? (
        <View style={styles.chevron}>
          <ChevronIcon color={colors.text} />
        </View>
      ) : null}
    </View>
  );

  if (opens) {
    // The whole card is the button, so its label swallows what is inside: the value carries the
    // sentence and the line under it, and the dot's `Unread` leads.
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t({
          comment: "VoiceOver only: a notification card that opens its list. {listName} is the list's name as typed: never inflect it.",
          message: `Open ${listName}`,
        })}
        accessibilityValue={{
          text: spokenList([
            ...(dotted ? [unread] : []),
            i18n._(sentence(n.kind, name, listName)),
            ...(lead ? [lead] : []),
            age,
          ]),
        }}
        onPress={() => navigation.navigate('ListDetail', { listId: n.listId })}
        style={({ pressed }) => pressed && styles.pressed}>
        <Card style={styles.card}>{body}</Card>
      </Pressable>
    );
  }

  const running = inFlight?.id === n.id ? inFlight.answer : null;
  const busy = inFlight !== null;
  return (
    <Card style={styles.card}>
      {body}
      {pending && invitation && confirmingBlockId === n.id ? (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            {t({
              comment:
                "The confirm before blocking the person who sent an invitation. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form. “Blocked people” is the name of that screen: use its translation.",
              message: `${name} will be told you declined, and you won't see invitations from them any more. Unblock them any time under Blocked people.`,
            })}
          </Text>
          <View style={styles.confirmActions}>
            <PillButton
              label={t({ comment: "VoiceOver only: the Cancel button under the block confirm. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form.", message: `Cancel blocking ${name}` })}
              visibleLabel={t({ comment: 'Button (verb): closes the confirm or editor without doing anything. Fits about 12 characters, half of a row of two buttons.', message: 'Cancel' })}
              size="md"
              disabled={busy}
              onPress={() => setConfirmingBlockId(null)}
              style={styles.half}
            />
            <PillButton
              label={t({ comment: "VoiceOver only: the button that confirms blocking someone. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form.", message: `Confirm block ${name}` })}
              visibleLabel={
                running === 'block'
                  ? t({ comment: 'The Block button while the block is being sent. Fits about 12 characters.', message: 'Blocking…' })
                  : t({
                      comment: 'Button (verb) in a confirm: blocks the person who sent the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.',
                      message: 'Block',
                    })
              }
              variant="danger"
              size="md"
              disabled={busy}
              onPress={() => void answer(invitation, 'block')}
              style={styles.half}
            />
          </View>
        </View>
      ) : pending && invitation ? (
        <>
          <View style={styles.actions}>
            <PillButton
              label={t({ comment: "VoiceOver only: the Decline button on an invitation. {listName} is the list's name as typed: never inflect it.", message: `Decline invitation to ${listName}` })}
              visibleLabel={
                running === 'decline'
                  ? t({ comment: 'The Decline button while the answer is being sent. Fits about 12 characters.', message: 'Declining…' })
                  : t({
                      comment: 'Button (verb) on an invitation: says no to it. Fits about 12 characters, half of a row.',
                      message: 'Decline',
                    })
              }
              size="md"
              disabled={busy}
              onPress={() => void answer(invitation, 'decline')}
              style={styles.half}
            />
            <PillButton
              label={t({ comment: "VoiceOver only: the Accept button on an invitation. {listName} is the list's name as typed: never inflect it.", message: `Accept invitation to ${listName}` })}
              visibleLabel={
                running === 'accept'
                  ? t({ comment: 'The Accept button while the answer is being sent. Fits about 12 characters.', message: 'Accepting…' })
                  : t({
                      comment: 'Button (verb) on an invitation: joins the list. Fits about 12 characters, half of a row.',
                      message: 'Accept',
                    })
              }
              variant="filled"
              size="md"
              disabled={busy}
              onPress={() => void answer(invitation, 'accept')}
              style={styles.half}
            />
          </View>
          {/* A name of any length fits: the pill cuts it with `…`; the label keeps it whole. */}
          <PillButton
            label={t({
              comment: "Button under an invitation: opens the confirm to block its sender. Full width; a long name is cut with …. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form.",
              message: `Block ${name}`,
            })}
            size="md"
            tone="danger"
            disabled={busy}
            onPress={() => setConfirmingBlockId(n.id)}
            style={styles.block}
          />
        </>
      ) : null}
    </Card>
  );
}
