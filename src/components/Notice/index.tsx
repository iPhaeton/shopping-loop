import { Text, View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/**
 * Something worth knowing that is not a refusal — Sharing's daily-cap note (task 47): `ErrorBanner`'s
 * frame and margins with the error colour taken out, a `surfaceOutline` ring and `text` ink on
 * `bannerSurface`, the family of Sign in's notice. It goes where a refusal would, and one replaces the
 * other. No `alert` role: nothing failed.
 */
export function Notice({ message, style }: Props) {
  const styles = useStyles();

  return (
    <View style={[styles.notice, style]}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}
