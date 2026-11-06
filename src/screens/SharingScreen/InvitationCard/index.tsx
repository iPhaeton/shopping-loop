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
import { roleBadge } from '../helpers';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

export function InvitationCard({
  invitation,
  now,
  pending,
  run,
  confirmingWithdrawId,
  setConfirmingWithdrawId,
}: Props) {
  const styles = useStyles();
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
        <View style={styles.invitedText}>
          <Text style={styles.invitedName} numberOfLines={1}>
            {invitation.name}
          </Text>
          <Text style={styles.invitedAge}>
            {t({
              comment:
                'Under the name of someone invited to a list. {age} is how long ago, a whole phrase such as "5 min ago" or "just now". Avoid a participle that shows the gender of the person invited: their gender is unknown. Keep it to about 14 characters before the age: it sits beside a role badge.',
              message: `Invited ${age}`,
            })}
          </Text>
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
          visibleLabel={
            pending
              ? t({ comment: 'The Withdraw button while the withdrawal is being sent. Fits about 12 characters.', message: 'Withdrawing…' })
              : t({
                  comment: 'Button (verb) in a confirm: withdraws the invitation. Fits about 12 characters, half of a row.',
                  message: 'Withdraw',
                })
          }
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
