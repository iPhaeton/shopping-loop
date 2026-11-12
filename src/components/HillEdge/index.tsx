import { useWindowDimensions, View } from 'react-native';
import { Defs, LinearGradient, Path, Rect, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { hillEdge } from '../Horizon/utils';
import { HILL_H } from '../Horizon/constants';
import type { Props } from './types';

/**
 * The hill's edge alone: `Hillside`'s {@link HILL_H}-tall foot, without the strip above it, the sun
 * or the birds. The Chat screen's header ends in it while the keyboard is up (task 36), when the full
 * header would leave too little of the conversation in view.
 */
export function HillEdge({ ground }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const land = `${hillEdge(width / 100, 0)} L${width},${HILL_H} L0,${HILL_H} Z`;

  return (
    <View
      style={{ height: HILL_H }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={HILL_H}>
        <Defs>
          <LinearGradient id="heRim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
            <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={HILL_H} fill={colors.skyHorizon} />
        <Path d={land} fill={ground} />
        <Path d={land} fill="url(#heRim)" />
      </Svg>
    </View>
  );
}
