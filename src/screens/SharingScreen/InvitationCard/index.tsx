import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Card } from '../../../components/Card';
import { DangerConfirm } from '../../../components/DangerConfirm';
import { CloseIcon } from '../../../components/icons';
import { IconButton } from '../../../components/IconButton';
import { ago } from '../../../lib/ago';
import { withdrawInvitation } from '../../../lib/membersApi';
import { useTheme } from '../../../state/ThemeContext/useTheme';
import { invitedAge, roleBadge, withdrawLabel } from '../utils';
import { useStyles as useParentStyles } from '../styles';
import type { Props } from './types';

/** An invitation by name: as task 28 drew it. */
export function InvitationCard({
  invitation,
  now,
  pending,
  run,
  confirmingWithdrawId,
  setConfirmingWithdrawId,
}: Props) {
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  const { colors } = useTheme();

  const confirmingWithdraw = confirmingWithdrawId === invitation.invitationId;
  const name = invitation.name;
  const age = ago(invitation.createdAt, now);

  return (
    <Card style={parentStyles.member}>
      <View style={parentStyles.memberRow}>
        <Avatar id={invitation.userId} name={invitation.name} />
        <View style={parentStyles.invitedText}>
          <Text style={parentStyles.invitedName} numberOfLines={1}>
            {invitation.name}
          </Text>
          <Text style={parentStyles.invitedAge}>{invitedAge(age)}</Text>
        </View>
        <View style={parentStyles.badge}>
          <Text style={parentStyles.badgeText}>{roleBadge(invitation.role)}</Text>
        </View>
        {confirmingWithdraw ? null : (
          <IconButton
            label={t({
              comment:
                "VoiceOver only: the × button on an invitation, which withdraws it. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending, e.g. \"Withdraw the invitation for {name}\".",
              message: `Withdraw ${name}'s invitation`,
            })}
            fill={colors.controlFill}
            disabled={pending}
            onPress={() => setConfirmingWithdrawId(invitation.invitationId)}>
            <CloseIcon color={colors.text} size={16} />
          </IconButton>
        )}
      </View>

      {confirmingWithdraw ? (
        <DangerConfirm
          sentence={t({
            comment:
              "The confirm before withdrawing an invitation. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending.",
            message: `${name}'s invitation will be withdrawn.`,
          })}
          label={t({
            comment:
              "VoiceOver only: the button that confirms withdrawing an invitation. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending.",
            message: `Confirm withdraw ${name}'s invitation`,
          })}
          visibleLabel={withdrawLabel(pending)}
          pending={pending}
          onConfirm={() => {
            // Cleared either way, as a removal's confirm is.
            void run(() => withdrawInvitation(invitation.invitationId)).then(() => {
              setConfirmingWithdrawId(null);
            });
          }}
          onCancel={() => setConfirmingWithdrawId(null)}
        />
      ) : null}
    </Card>
  );
}
