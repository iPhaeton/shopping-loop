import { useLingui } from '@lingui/react/macro';
import { Pressable, Text, View } from 'react-native';

import { AddressStand } from '../../AddressStand';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

/** The row offering to invite the email address typed (task 47), above any name the search found. */
export function AddressSuggestion({ email, disabled, onSelect }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  return (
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
      style={({ pressed }) => [styles.addressSuggestion, pressed && parentStyles.pressed]}>
      <AddressStand email={email} size={30} />
      <View style={styles.addressText}>
        <Text style={styles.addressLead}>
          {t({
            comment:
              'Above an email address in the suggestions under the invite field on Sharing: tapping invites that address. Fits about 35 characters.',
            message: 'Invite by email',
          })}
        </Text>
        <Text style={parentStyles.suggestionText}>{email}</Text>
      </View>
    </Pressable>
  );
}
