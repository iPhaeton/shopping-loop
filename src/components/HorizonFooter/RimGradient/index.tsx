import { LinearGradient, Stop } from 'react-native-svg';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { RIM_H } from '../constants';
import type { Props } from './types';

export function RimGradient({ edge, index: i, dy }: Props) {
  const { colors } = useTheme();

  return (
    <LinearGradient
      id={`hfRim${i}`}
      x1="0"
      y1={Math.min(...edge.map(([, y]) => y)) + dy}
      x2="0"
      y2={Math.max(...edge.map(([, y]) => y)) + dy + RIM_H}
      gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
      <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
    </LinearGradient>
  );
}
