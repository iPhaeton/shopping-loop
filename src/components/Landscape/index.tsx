import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { STARS } from '../Sky/constants';
import {
  BIRDS,
  CEL_Y,
  EDGES,
  MOON_R,
  STAR_FIELD_H,
  SUN_R,
  TRACED_H,
  TRACED_INSET_TOP,
  TRACED_W,
} from './constants';
import { RimGradient } from './RimGradient';
import { smooth } from './utils';

/**
 * The land behind Sign in and Set name, drawn from their mockups: the sky, the sun (with three birds)
 * or the moon (among stars) rising mid-screen behind a hill, and the five horizon bands below it
 * running to the bottom of the screen — the same colors, in the same order, as the rows of Lists.
 *
 * Fixed to the screen, never scrolled; `Backdrop` holds it and hides it from touches and screen
 * readers. One SVG at the real size — sizes by number, not percent, which iOS would draw once and
 * keep — so the disc stays round on every width. Ids are prefixed because on web every SVG on the page
 * shares one id space.
 */
export function Landscape() {
  const { name, colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDay = name === 'day';
  const sx = width / TRACED_W;
  // A taller status bar than the 17e's moves the upper land down with the title and card.
  const shift = insets.top - TRACED_INSET_TOP;
  const cx = width / 2;
  const cy = CEL_Y + shift;
  const r = isDay ? SUN_R : MOON_R;

  const bands = EDGES.map(({ fromBottom, points }) => {
    const dy = fromBottom ? height - TRACED_H : shift;
    const ys = points.map(([, y]) => y + dy);
    return {
      land: `${smooth(points, sx, dy)} L${width},${height} L0,${height} Z`,
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  });

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="lsSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.skyTop} />
          <Stop offset="1" stopColor={colors.skyHorizon} />
        </LinearGradient>
        <RadialGradient id="lsGlow" cx={cx} cy={cy} r={r * 2.2} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.celestial} stopOpacity={isDay ? 0.55 : 0.2} />
          <Stop offset="1" stopColor={colors.celestial} stopOpacity={0} />
        </RadialGradient>
        {bands.map(({ top, bottom }, i) => (
          <RimGradient key={i} index={i} top={top} bottom={bottom} />
        ))}
      </Defs>
      <Rect x={0} y={0} width={width} height={STAR_FIELD_H + shift + 20} fill="url(#lsSky)" />
      {isDay
        ? null
        : STARS.map(([xPercent, yPercent, starR, opacity], i) => (
            <Circle
              key={i}
              cx={(xPercent / 100) * width}
              cy={(yPercent / 100) * (STAR_FIELD_H + shift)}
              r={starR}
              fill={colors.celestial}
              opacity={opacity}
            />
          ))}
      <Circle cx={cx} cy={cy} r={r * 2.2} fill="url(#lsGlow)" />
      <Circle cx={cx} cy={cy} r={r} fill={colors.celestial} />
      {isDay ? (
        <G stroke={colors.textMuted} strokeWidth={1.5} strokeLinecap="round" fill="none">
          {BIRDS.map(([dx, dy], i) => (
            <Path key={i} d={`M${cx + dx},${cy + dy} q3.75,-4 7.5,0 q3.75,-4 7.5,0`} />
          ))}
        </G>
      ) : null}
      {bands.map(({ land }, i) => (
        <G key={i}>
          <Path d={land} fill={colors.bands[i]} />
          <Path d={land} fill={`url(#lsRim${i})`} />
        </G>
      ))}
    </Svg>
  );
}
