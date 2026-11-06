import { Text, View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/**
 * `ink` overrides both lines' color — for a caller rendering this over a horizon band, where a
 * contrast-picked ink (`bandAt`, `src/state/bands/index.ts`) is what stays AA-legible, not the default
 * `text`/`textSecondary` pair meant for a plain surface.
 */
export function EmptyState({ title, hint, ink }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, ink && { color: ink }]}>{title}</Text>
      <Text style={[styles.hint, ink && { color: ink }]}>{hint}</Text>
    </View>
  );
}
