import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { AddressStand } from '../../../components/AddressStand';
import { Card } from '../../../components/Card';
import { DangerConfirm } from '../../../components/DangerConfirm';
import { CloseIcon } from '../../../components/icons';
import { IconButton } from '../../../components/IconButton';
import { ago } from '../../../lib/ago';
import { withdrawInvitation } from '../../../lib/membersApi';
import { useTheme } from '../../../state/ThemeContext/useTheme';
import { invitedAge, roleBadge, withdrawLabel } from '../utils';
import { useStyles as useParentStyles } from '../styles';
import { DAY_MS, INVITE_HINT_AFTER_DAYS } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * An invitation by email address (task 47), full width: the envelope for an avatar, centred on the
 * address — wrapped, never cut — over a line holding `Invited …`, the badge and `×`, so the badge
 * and `×` keep their place whatever the address's length. Under it, once it is old enough, D9's
 * hint that the person may have signed up with another address.
 */
export function AddressInvitationCard({
  invitation,
  now,
  hintColor,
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
  const email = invitation.email;
  const age = ago(invitation.createdAt, now);
  const hinted = now - Date.parse(invitation.createdAt) >= INVITE_HINT_AFTER_DAYS * DAY_MS;

  const card = (
    <Card style={parentStyles.member}>
      <View style={parentStyles.memberRow}>
        <AddressStand email={email} />
        <View style={parentStyles.invitedText}>
          <Text style={parentStyles.invitedName}>{email}</Text>
          <View style={styles.invitedLine}>
            <Text style={[parentStyles.invitedAge, styles.invitedAgeFill]}>{invitedAge(age)}</Text>
            <View style={parentStyles.badge}>
              <Text style={parentStyles.badgeText}>{roleBadge(invitation.role)}</Text>
            </View>
            {confirmingWithdraw ? null : (
              <IconButton
                label={t({
                  comment:
                    'VoiceOver only: the × button on an invitation sent to an email address, which withdraws it. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
                  message: `Withdraw the invitation to ${email}`,
                })}
                fill={colors.controlFill}
                disabled={pending}
                onPress={() => setConfirmingWithdrawId(invitation.invitationId)}>
                <CloseIcon color={colors.text} size={16} />
              </IconButton>
            )}
          </View>
        </View>
      </View>

      {confirmingWithdraw ? (
        <DangerConfirm
          sentence={t({
            comment:
              'The confirm before withdrawing an invitation sent to an email address. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
            message: `The invitation to ${email} will be withdrawn.`,
          })}
          label={t({
            comment:
              'VoiceOver only: the button that confirms withdrawing an invitation sent to an email address. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
            message: `Confirm withdraw the invitation to ${email}`,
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

  if (!hinted) return <View>{card}</View>;
  return (
    <View style={styles.hinted}>
      {card}
      <Text style={[styles.invitedHint, { color: hintColor }]}>
        {t({
          comment:
            'Under an invitation sent to an email address that nobody has answered for 3 days or more on the Sharing screen: the person may have signed up with a different address, and can then be found by their name in the invite field. "they" is one person whose gender is unknown: avoid gendered forms.',
          message: 'Not joined yet? If they signed up with another address, find them by name.',
        })}
      </Text>
    </View>
  );
}
