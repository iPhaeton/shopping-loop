import { Circle, Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { STARS } from './constants';
import type { Props } from './types';

/**
 * The sky gradient behind the header and first bands — bounded to `height`, not full-screen, so
 * the screen's own background (the last band's color) is what a bottom overscroll reveals, and
 * this is what a top overscroll reveals. Night draws a fixed star field on top. Purely decorative:
 * the caller's wrapper hides it from screen readers — on web these props on the `<Svg>` itself reach
 * a DOM element, which React warns about.
 */
export function Sky({ height, width = 400 }: Props) {
  const { name, colors } = useTheme();

  return (
    <Svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      pointerEvents="none">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.skyTop} />
          <Stop offset="1" stopColor={colors.skyHorizon} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#sky)" />
      {name === 'night'
        ? STARS.map(([xPercent, yPercent, r, opacity], i) => (
            <Circle
              key={i}
              cx={(xPercent / 100) * width}
              cy={(yPercent / 100) * height}
              r={r}
              fill={colors.celestial}
              opacity={opacity}
            />
          ))
        : null}
    </Svg>
  );
}
