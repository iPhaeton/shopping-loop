import { Pressable, Text } from 'react-native';

import { FIT_MIN_SCALE } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A pill button. `outline` (the default) is the quiet one — Lists' Account, List detail's
 * Rename/Share, `BlockedBanner`'s Discard, Account's Sign out. `filled` is the one action a screen or
 * notice is asking for — Send code, Save name, restoring a binned list — in the same primary fill as
 * `AddBar`'s submit. `danger` is the confirmed destructive step (Remove, Leave list, sign out
 * everywhere); the button that only *opens* such a confirm stays `outline` with `tone="danger"`.
 *
 * Three heights, all measured off the mockups: `sm` 36 (header pills, Edit), `md` 46 (the two-button
 * rows of a confirm or an editor), `lg` 52 (a card's own action, as tall as its text field).
 *
 * Visible text and the a11y label may differ (`BlockedBanner`'s `Discard` is the precedent, and
 * List detail's `Rename`/`Share` read `Rename list`/`Share list`); by default they are the same. A
 * label that stays put while the visible text changes — `Saving…`, `Removing…` — is the same
 * mechanism.
 *
 * A label is one line, cut with `…`; with `fit` it first shrinks, as far as `FIT_MIN_SCALE` (task 36
 * step 9: the confirmation card's labels outgrew their half row in several languages).
 */
export function PillButton({
  label,
  visibleLabel = label,
  variant = 'outline',
  tone = 'default',
  size = 'sm',
  disabled = false,
  fit = false,
  icon,
  style,
  onPress,
}: Props) {
  const styles = useStyles();
  const filled = variant === 'filled';
  const danger = variant === 'danger';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.pill,
        styles[size],
        filled && styles.pillFilled,
        filled && disabled && styles.pillFilledDisabled,
        danger && styles.pillDanger,
        !filled && disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}>
      {icon}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={fit}
        minimumFontScale={fit ? FIT_MIN_SCALE : undefined}
        style={[
          styles.text,
          size !== 'sm' && styles.textTall,
          tone === 'danger' && styles.textDanger,
          filled && styles.textFilled,
          danger && styles.textOnDanger,
          size === 'lg' && styles.textLarge,
        ]}>
        {visibleLabel}
      </Text>
    </Pressable>
  );
}
