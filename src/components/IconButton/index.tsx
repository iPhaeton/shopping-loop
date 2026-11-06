import { Pressable, View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A round icon button — the Lists header's three, the delete/restore control on a `ListRow`, the
 * rename/delete/restore controls on an `ItemRow`, a Sharing member's remove and an invitation's
 * withdraw, and every screen's drawn back button. `fill`,
 * `outline`, and the icon's own color all come from the caller, since which combination is legible
 * depends on the band, sky or card underneath. With neither, the circle is only a hit target around
 * its glyph.
 */
export function IconButton({
  label,
  value,
  fill,
  outline,
  disabled = false,
  dot = false,
  onPress,
  children,
}: Props) {
  const styles = useStyles();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={value === undefined ? undefined : { text: value }}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        fill !== undefined && { backgroundColor: fill },
        outline !== undefined && { borderWidth: 1, borderColor: outline },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      {children}
      {dot ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}
