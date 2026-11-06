import { Text, View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A write the database *refused*, or a read that came back with nothing to show. Not a write that
 * merely has not landed yet — those are queued and retried, and `SyncBanner` says so quietly.
 *
 * By the time this renders, the state behind it has been re-fetched, so what the user sees
 * underneath is what the database holds.
 */
export function ErrorBanner({ message, style }: Props) {
  const styles = useStyles();

  return (
    <View accessibilityRole="alert" style={[styles.banner, style]}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}
