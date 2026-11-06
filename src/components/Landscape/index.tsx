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
  RIM_H,
  STAR_FIELD_H,
  SUN_R,
  TRACED_H,
  TRACED_INSET_TOP,
  TRACED_W,
} from './constants';

/**
 * A smooth curve through `points` (a Catmull-Rom spline, as cubic Béziers), stretched to the real
 * width and moved down by `dy`.
 */
export function smooth(points: readonly (readonly [number, number])[], sx: number, dy: number): string {
  const p = points.map(([x, y]) => [x * sx, y + dy] as const);
  const at = (i: number) => p[Math.min(Math.max(i, 0), p.length - 1)];
  const n = (v: number) => +v.toFixed(2);
  let d = `M${n(p[0][0])},${n(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${n(c1[0])},${n(c1[1])} ${n(c2[0])},${n(c2[1])} ${n(p2[0])},${n(p2[1])}`;
  }
  return d;
}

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
          <LinearGradient
            key={i}
            id={`lsRim${i}`}
            x1="0"
            y1={top}
            x2="0"
            y2={bottom + RIM_H}
            gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colors.bandRim} stopOpacity={0.2} />
            <Stop offset="1" stopColor={colors.bandRim} stopOpacity={0} />
          </LinearGradient>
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
