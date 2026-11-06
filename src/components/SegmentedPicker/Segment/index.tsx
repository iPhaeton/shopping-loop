import { Pressable, Text } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

export function Segment<T extends string>({ option, value, labelFor, disabled, size, onChange }: Props<T>) {
  const styles = useStyles();
  const checked = option.value === value;

  return (
    <Pressable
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
}
