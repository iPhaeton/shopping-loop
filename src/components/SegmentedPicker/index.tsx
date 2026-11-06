import { Pressable, Text, View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A pill track of radio buttons, the checked one an inset `primary` pill. `RolePicker` and
 * `AccountScreen`'s Appearance. Segments share the width equally, so the checked pill does not
 * change size as it moves. Disabled fades the whole control — the sole owner's own role.
 */
export function SegmentedPicker<T extends string>({
  options,
  value,
  labelFor,
  disabled = false,
  track = 'card',
  size = 'regular',
  onChange,
}: Props<T>) {
  const styles = useStyles();

  return (
    <View
      style={[
        styles.track,
        size === 'compact' && styles.trackCompact,
        size === 'small' && styles.trackSmall,
        track === 'surface' && styles.trackSurface,
        disabled && styles.disabled,
      ]}>
      {options.map((option) => {
        const checked = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked, disabled }}
            accessibilityLabel={labelFor(option.value)}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              size === 'small' && styles.optionSmall,
              checked && styles.optionChecked,
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.text,
                size === 'small' && styles.textSmall,
                checked && styles.textChecked,
              ]}>
              {option.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
