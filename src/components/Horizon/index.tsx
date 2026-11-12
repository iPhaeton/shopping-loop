import { View } from 'react-native';
import { Defs, LinearGradient, Path, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { CelestialGraphic } from './CelestialGraphic';
import { HILL_H } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';
import { hillEdge } from './utils';

const HILL = `${hillEdge(1)} L100,${HILL_H} L0,${HILL_H} Z`;

/**
 * The strip behind the "Show deleted" switch: the sun by day (a warm glow, three small birds to
 * its left) or the moon by night (a soft halo), sinking behind a hill in `ground` — the color of
 * the band directly below, whose top edge this hill *is* (`Band` draws none for its first row).
 * Sun and hill live in one component so the hill can pass in front of the sun. `children` — the
 * switch row — renders on top, on the left; the graphic itself is decorative and hidden from
 * accessibility.
 *
 * Lists only. List detail draws `Hillside`, a fixed-height strip with a larger disc, over rows in the
 * same band colors and along the same {@link HILL_EDGE}.
 */
export function Horizon({ ground, children }: Props) {
  const { name, colors } = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.strip}>
      <View
        style={styles.celestial}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <CelestialGraphic isDay={name === 'day'} colors={colors} />
      </View>
      <View
        style={styles.hill}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height={HILL_H} viewBox={`0 0 100 ${HILL_H}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="hillRim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
              <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={HILL} fill={ground} />
          <Path d={HILL} fill="url(#hillRim)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}
