import { LinearGradient, Stop } from 'react-native-svg';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { RIM_H } from '../constants';
import type { Props } from './types';

export function RimGradient({ index: i, top, bottom }: Props) {
  const { colors } = useTheme();

  return (
    <LinearGradient
      id={`lsRim${i}`}
      x1="0"
      y1={top}
      x2="0"
      y2={bottom + RIM_H}
      gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
      <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
    </LinearGradient>
  );
}
