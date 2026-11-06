import { useWindowDimensions, View } from 'react-native';
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { SUN_FROM_RIGHT } from '../Horizon/constants';
import { smooth } from '../Landscape';
import {
  BIRDS,
  CEL_Y,
  FOOTER_H,
  FRONT,
  HILL,
  MOON_R,
  RIM_H,
  SUN_R,
  TRACED_BOTTOM,
  TRACED_W,
} from './constants';
import { useStyles } from './styles';

/**
 * The foot of Account: a small sun (with its birds) or moon sinking behind a hill at the
 * right, and one more band of land in front, down to the bottom. It closes the page rather than
 * framing the screen: it sits after the last card, pushed to the bottom of a short page and scrolled
 * to on a long one, over the fixed sky of the `Backdrop` behind — so the glow and the space around
 * the disc are see-through, and only the land is solid.
 *
 * Below it, a block of the front band's color carries on past the bottom, so an iOS bounce at the end
 * of the page shows more land rather than the sky.
 */
export function HorizonFooter() {
  const { name, colors } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const isDay = name === 'day';
  const sx = width / TRACED_W;
  const dy = FOOTER_H - TRACED_BOTTOM;
  const cx = width - SUN_FROM_RIGHT;
  const cy = CEL_Y + dy;
  const r = isDay ? SUN_R : MOON_R;
  const land = (edge: readonly (readonly [number, number])[]) =>
    `${smooth(edge, sx, dy)} L${width},${FOOTER_H} L0,${FOOTER_H} Z`;

  return (
    <View
      style={styles.footer}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={FOOTER_H}>
        <Defs>
          <RadialGradient id="hfGlow" cx={cx} cy={cy} r={r * 1.6} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colors.celestial} stopOpacity={isDay ? 0.6 : 0.22} />
            <Stop offset="1" stopColor={colors.celestial} stopOpacity={0} />
          </RadialGradient>
          {[HILL, FRONT].map((edge, i) => (
            <LinearGradient
              key={i}
              id={`hfRim${i}`}
              x1="0"
              y1={Math.min(...edge.map(([, y]) => y)) + dy}
              x2="0"
              y2={Math.max(...edge.map(([, y]) => y)) + dy + RIM_H}
              gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
              <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
            </LinearGradient>
          ))}
        </Defs>
        <Circle cx={cx} cy={cy} r={r * 1.6} fill="url(#hfGlow)" />
        <Circle cx={cx} cy={cy} r={r} fill={colors.celestial} />
        {isDay ? (
          <G stroke={colors.textMuted} strokeWidth={1.4} strokeLinecap="round" fill="none">
            {BIRDS.map(([bx, by], i) => (
              <Path key={i} d={`M${cx + bx},${cy + by} q3.25,-3.5 6.5,0 q3.25,-3.5 6.5,0`} />
            ))}
          </G>
        ) : null}
        <Path d={land(HILL)} fill={colors.bands[0]} />
        <Path d={land(HILL)} fill="url(#hfRim0)" />
        <Path d={land(FRONT)} fill={colors.bands[1]} />
        <Path d={land(FRONT)} fill="url(#hfRim1)" />
      </Svg>
      <View style={styles.below} />
    </View>
  );
}
