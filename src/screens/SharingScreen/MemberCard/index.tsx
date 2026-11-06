import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Card } from '../../../components/Card';
import { DangerConfirm } from '../../../components/DangerConfirm';
import { TrashIcon } from '../../../components/icons';
import { IconButton } from '../../../components/IconButton';
import { PillButton } from '../../../components/PillButton';
import { RolePicker } from '../../../components/RolePicker';
import { leaveList, removeMember, setMemberRole } from '../../../lib/membersApi';
import type { Member } from '../../../lib/membersApi/types';
import { useTheme } from '../../../state/ThemeContext/useTheme';
import type { Role } from '../../../state/types';
import { roleBadge } from '../helpers';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

/** A member's name, falling back to their email for an account that hasn't cleared the name gate
 * yet (pre-migration rows) — never the reverse. */
function displayNameFor(member: Member): string {
  return member.name ?? member.email;
}

/** A member row's role picker options, as VoiceOver names them. */
function setRoleOf(name: string, role: Role): string {
  switch (role) {
    case 'reader':
      return t({ comment: "VoiceOver only: the Reader option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to reader` });
    case 'writer':
      return t({ comment: "VoiceOver only: the Writer option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to writer` });
    case 'owner':
      return t({ comment: "VoiceOver only: the Owner option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to owner` });
  }
}

export function MemberCard({
  member,
  userId,
  listId,
  manageable,
  soleOwner,
  pending,
  run,
  confirmingLeave,
  setConfirmingLeave,
  confirmingRemoveUserId,
  setConfirmingRemoveUserId,
}: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  const { colors } = useTheme();

  const leaveListLabel = t({
    comment: 'Button: leaves the list, for a member who is not an owner. Fits about 12 characters in its confirm, half of a row.',
    message: 'Leave list',
  });
  const loseAccess = t({
    comment: 'The confirm before leaving a list, or removing yourself from it: what it costs.',
    message: "You'll lose access to this list until someone invites you again.",
  });

  const you = member.userId === userId;
  const locked = pending || (you && soleOwner);
  const name = displayNameFor(member);
  const confirmingRemove = confirmingRemoveUserId === member.userId;

  return (
    <Card style={parentStyles.member}>
      <View style={parentStyles.memberRow}>
        <Avatar id={member.userId} name={name} />
        <Text style={styles.name} numberOfLines={1}>
          {you
            ? t({
                comment:
                  "The person's own row among a list's members. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                message: `${name} (you)`,
              })
            : name}
        </Text>

        {manageable ? (
          confirmingRemove ? null : (
            <IconButton
              label={t({
                comment: "VoiceOver only: the bin button on a member's row, which removes them from the list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                message: `Remove ${name}`,
              })}
              fill={colors.controlFill}
              disabled={locked}
              onPress={() => setConfirmingRemoveUserId(member.userId)}>
              <TrashIcon color={colors.text} />
            </IconButton>
          )
        ) : you ? (
          confirmingLeave ? null : (
            <PillButton
              label={leaveListLabel}
              tone="danger"
              disabled={pending}
              onPress={() => setConfirmingLeave(true)}
            />
          )
        ) : (
          <View style={parentStyles.badge}>
            <Text style={parentStyles.badgeText}>{roleBadge(member.role)}</Text>
          </View>
        )}
      </View>

      {manageable ? (
        confirmingRemove ? (
          <DangerConfirm
            sentence={
              you
                ? loseAccess
                : t({
                    comment: "The confirm before removing someone from a list: what it costs them. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                    message: `${name} will lose access to this list until someone invites them again.`,
                  })
            }
            label={t({
              comment: "VoiceOver only: the button that confirms removing someone from a list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
              message: `Confirm remove ${name}`,
            })}
            visibleLabel={
              pending
                ? t({ comment: 'The Remove button while the removal is being sent. Fits about 12 characters.', message: 'Removing…' })
                : t({
                    comment: 'Button (verb) in a confirm: removes the member from the list. Fits about 12 characters, half of a row.',
                    message: 'Remove',
                  })
            }
            pending={pending}
            onConfirm={() => {
              // Cleared either way, not just on refusal: on success this member's row
              // is simply gone next render, but the id would otherwise sit in state
              // and wrongly re-open the confirm view if the same account is re-invited
              // later and lands back on the same userId.
              void run(() => removeMember(listId, member.userId)).then(() => {
                setConfirmingRemoveUserId(null);
              });
            }}
            onCancel={() => setConfirmingRemoveUserId(null)}
          />
        ) : (
          <View style={styles.memberPicker}>
            <RolePicker
              value={member.role}
              labelFor={(role) => setRoleOf(name, role)}
              disabled={locked}
              size="compact"
              onChange={(role) => void run(() => setMemberRole(listId, member.userId, role))}
            />
          </View>
        )
      ) : you && confirmingLeave ? (
        <DangerConfirm
          sentence={loseAccess}
          label={t({ comment: 'VoiceOver only: the button that confirms leaving a list.', message: 'Confirm leave list' })}
          visibleLabel={
            pending
              ? t({ comment: 'The Leave list button while leaving is being sent. Fits about 12 characters.', message: 'Leaving…' })
              : leaveListLabel
          }
          pending={pending}
          onConfirm={() => {
            void run(() => leaveList(listId)).then((ok) => {
              if (!ok) setConfirmingLeave(false);
            });
          }}
          onCancel={() => setConfirmingLeave(false)}
        />
      ) : null}
    </Card>
  );
}
