import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { themedStyles, useTheme } from '../../state/ThemeContext';
import { fonts } from '../../theme';
import { Card } from '../Card';
import { CheckIcon } from '../icons';
import { PillButton } from '../PillButton';

type Named = { id: string; name: string };

/** The call a card stands for: `chatApi`'s `ChatCard`, which this presentational component takes as props. */
export type ConfirmCardData = {
  kind: 'invite' | 'set_role' | 'remove_member' | 'leave_list' | 'withdraw_invitation' | 'block';
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
};

/**
 * What the call did: `applied`, `cancelled`, or anything else as not done, with `reason` already in
 * the user's language where the screen knows the database's words (`serverMessage`).
 */
export type ConfirmCardOutcome = { status: string; reason: string | null };

/**
 * A call the AI assistant made that waits for the user's tap (task 36 step 6), drawn to step 6's
 * `chat-screen-confirm*` images: inline in the conversation where the model made the call, scrolling
 * with it (the owner's pick over pinning it above the composer).
 *
 * - **What it does**, then its targets as labelled rows. The names are the database's, as the server
 *   read them (`seen`), never the model's. Each is **one line, cut with `…`**: names have no length
 *   cap, and a card that grew with one could push its buttons off the screen.
 * - **Cancel and the confirm**, half a row each, as Sharing's confirm: `danger` where the UI confirms
 *   first (remove, leave, withdraw, block), `filled` for invite and role change, which the UI asks
 *   nothing before.
 * - **Once tapped**, both buttons are disabled, the confirm saying what it is doing, until the server
 *   answers every card of the message; then the outcome line takes their place — done, cancelled, or
 *   not done with the database's reason — whatever the model says next.
 */
export function ConfirmCard({
  card,
  decision,
  outcome,
  busy,
  onDecide,
}: {
  card: ConfirmCardData;
  decision: 'confirm' | 'cancel' | undefined;
  outcome: ConfirmCardOutcome | undefined;
  /** A turn runs: no card can be answered until it ends. */
  busy: boolean;
  onDecide: (decision: 'confirm' | 'cancel') => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useLingui();
  // Plain identifiers, as Lingui's placeholders need.
  const person = card.person?.name ?? '';
  const list = card.list?.name ?? '';

  const cancel = t({
    comment: 'Button (verb) on an AI assistant confirmation card: the action does not happen. Fits about 12 characters (11 in Cyrillic), half of a row.',
    message: 'Cancel',
  });

  const copy = (() => {
    switch (card.kind) {
      case 'invite':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to invite a person to a list. Nothing happens until the user taps.', message: 'Invite to a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: sends the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Invite' }),
          doing: t({ comment: 'The Invite button of an AI assistant confirmation card once tapped, while the invitation is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Inviting…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms an invitation on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Invite ${person} to ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an invitation's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Don't invite ${person}` }),
        };
      case 'set_role':
        return {
          title: t({ comment: "Heading of an AI assistant confirmation card: the assistant asks to change a member's role on a list. Nothing happens until the user taps.", message: 'Change a role' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: changes the role. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Change role' }),
          doing: t({ comment: 'The Change role button of an AI assistant confirmation card once tapped, while the change is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Changing…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms a role change on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Change the role of ${person} on ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a role change's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Keep the role of ${person}` }),
        };
      case 'remove_member':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to remove a person from a list. Nothing happens until the user taps.', message: 'Remove from a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: removes the person from the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Remove' }),
          doing: t({ comment: 'The Remove button of an AI assistant confirmation card once tapped, while the removal is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Removing…' }),
          note: t({ comment: "On an AI assistant card that removes a person from a list: what it costs. \"they\" is that one person, whose gender is unknown: avoid gendered forms.", message: "This can't be undone: they'd need a new invitation to come back." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms removing a person on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Remove ${person} from ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a removal's AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Keep ${person} on ${list}` }),
        };
      case 'leave_list':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to take the user off a list. Nothing happens until the user taps.', message: 'Leave a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: the user leaves the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Leave' }),
          doing: t({ comment: 'The Leave button of an AI assistant confirmation card once tapped, while leaving is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Leaving…' }),
          note: t({ comment: 'On an AI assistant card that takes the user off a list: what it costs. Address the user; their gender is unknown.', message: "You'd need a new invitation to come back." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms leaving a list on an AI assistant card. {list} is a list's name as typed: never inflect it.", message: `Leave ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would take the user off a list. {list} is a list's name as typed: never inflect it.", message: `Stay on ${list}` }),
        };
      case 'withdraw_invitation':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to withdraw an invitation to a list that has not been answered. Nothing happens until the user taps.', message: 'Withdraw an invitation' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: withdraws the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Withdraw' }),
          doing: t({ comment: 'The Withdraw button of an AI assistant confirmation card once tapped, while the withdrawal is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Withdrawing…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms withdrawing an invitation on an AI assistant card. {person} is the invited person's name as they typed it: never inflect it; phrase it so the name needs no ending. Their gender is unknown.", message: `Withdraw the invitation for ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a withdrawal's AI assistant card. {person} is the invited person's name as they typed it: never inflect it; phrase it so the name needs no ending. Their gender is unknown.", message: `Keep the invitation for ${person}` }),
        };
      case 'block':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to decline an invitation and block the person who sent it. Nothing happens until the user taps.', message: 'Block a person' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: declines the invitation and blocks its sender. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Block' }),
          doing: t({ comment: 'The Block button of an AI assistant confirmation card once tapped, while the block is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Blocking…' }),
          note: t({ comment: "On an AI assistant card that blocks a person: what it does. \"them\" is that one person, whose gender is unknown: avoid gendered forms; use a present tense, a passive or a label form. 'Blocked people' is the name of that screen: use its translation.", message: "The invitation is declined, and you won't see invitations from them. Unblock them any time under Blocked people." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms a block on an AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Block ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a block's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Don't block ${person}` }),
        };
    }
  })();

  const rows: [string, string][] = [];
  if (card.person) {
    rows.push([t({ comment: 'A row label on an AI assistant confirmation card, before the name of the person the action is about.', message: 'Person' }), card.person.name]);
  }
  if (card.list) {
    rows.push([t({ comment: 'A row label on an AI assistant confirmation card, before the name of the list the action is about.', message: 'List' }), card.list.name]);
  }
  if (card.role) {
    rows.push([
      card.kind === 'set_role'
        ? t({ comment: "A row label on an AI assistant confirmation card, before the role a member's role changes to.", message: 'New role' })
        : t({ comment: 'A row label on an AI assistant confirmation card, before the role a person is invited with.', message: 'Role' }),
      roleName(card.role),
    ]);
  }

  function roleName(role: NonNullable<ConfirmCardData['role']>): string {
    switch (role) {
      case 'reader':
        return t({ comment: 'A role, as a value on an AI assistant confirmation card: can only see the list.', message: 'Reader' });
      case 'writer':
        return t({ comment: 'A role, as a value on an AI assistant confirmation card: can add and change items.', message: 'Writer' });
      case 'owner':
        return t({ comment: 'A role, as a value on an AI assistant confirmation card: can also share, rename and delete the list.', message: 'Owner' });
    }
  }

  const ending = (() => {
    if (!outcome) return null;
    if (outcome.status === 'applied') {
      return (
        <View style={styles.outcomeRow}>
          <CheckIcon color={colors.text} size={16} />
          <Text style={[styles.second, styles.done]}>
            {t({ comment: "On an AI assistant confirmation card once confirmed: the action happened. Say it without a subject.", message: 'Done' })}
          </Text>
        </View>
      );
    }
    if (outcome.status === 'cancelled') {
      return (
        <Text style={styles.second}>
          {t({ comment: 'On an AI assistant confirmation card: the user said no, or wrote something else instead, so nothing happened. Say it without a subject.', message: 'Cancelled' })}
        </Text>
      );
    }
    const { reason } = outcome;
    return (
      <Text style={[styles.second, styles.failed]}>
        {reason !== null
          ? t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen, and why. {reason} is the server's explanation, already in the user's language.", message: `Not done: ${reason}` })
          : t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen. Say it without a subject.", message: 'Not done' })}
      </Text>
    );
  })();

  const answered = decision !== undefined;
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{copy.title}</Text>
      <View style={styles.table}>
        <View style={styles.labels}>
          {rows.map(([label]) => (
            <Text key={label} style={styles.label}>
              {label}
            </Text>
          ))}
        </View>
        <View style={styles.values}>
          {rows.map(([label, value]) => (
            <Text key={label} numberOfLines={1} style={styles.value}>
              {value}
            </Text>
          ))}
        </View>
      </View>
      {copy.note ? <Text style={[styles.second, styles.note]}>{copy.note}</Text> : null}
      {ending ? (
        <View style={styles.ending}>{ending}</View>
      ) : (
        <View style={styles.actions}>
          <PillButton
            label={copy.noLabel}
            visibleLabel={cancel}
            size="md"
            disabled={answered || busy}
            onPress={() => onDecide('cancel')}
            style={styles.half}
          />
          <PillButton
            label={copy.yesLabel}
            visibleLabel={decision === 'confirm' ? copy.doing : copy.yes}
            variant={card.kind === 'invite' || card.kind === 'set_role' ? 'filled' : 'danger'}
            size="md"
            disabled={answered || busy}
            onPress={() => onDecide('confirm')}
            style={styles.half}
          />
        </View>
      )}
    </Card>
  );
}

// Measured off step 6's images: padded 16/14/16, the heading 16/22 semibold, the rows 4 apart under
// it, the note 8 below them, the buttons 14 below, the outcome line 12 below.
const useStyles = themedStyles((colors) => ({
  card: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  table: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  labels: {
    gap: 4,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  values: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  value: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  second: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  note: {
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 14,
  },
  half: {
    flex: 1,
  },
  ending: {
    marginTop: 12,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  done: {
    color: colors.text,
  },
  failed: {
    color: colors.error,
  },
}));
