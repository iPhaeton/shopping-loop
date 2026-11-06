import { View } from 'react-native';

import { useStyles } from './styles';
import type { Props } from './types';

/** The switch's track and knob alone: Account's assistant card draws the same one (task 36). */
export function SwitchTrack({ checked }: Props) {
  const styles = useStyles();
  return (
    <View style={[styles.track, checked && styles.trackChecked]}>
      <View style={[styles.knob, checked && styles.knobChecked]} />
    </View>
  );
}
