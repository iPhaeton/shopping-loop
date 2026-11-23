import { View } from 'react-native';

import { bandAt } from '../../state/bands';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { AVATAR_BANDS } from '../Avatar/constants';
import { hash } from '../Avatar/utils';
import { EnvelopeIcon } from '../icons';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * What stands in for the avatar of an email address invited to a list (task 47): the envelope on the
 * address's own band, hashed as `Avatar` hashes an id, so an address keeps its colour across the
 * suggestions and *Invited*. Not the address's first letter, which would read as a person's initial
 * — and the inviter is never told whose account an address is (D2). Purely decorative, as `Avatar` is.
 */
export function AddressStand({ email, size = 36 }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const band = bandAt(colors, hash(email) % AVATAR_BANDS);

  return (
    <View
      style={[styles.disc, { width: size, height: size, backgroundColor: band.color }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <EnvelopeIcon color={band.ink} size={size === 36 ? 18 : 15} />
    </View>
  );
}
