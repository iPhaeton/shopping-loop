import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Circle, Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext';
import { FILL_STARS, STARS } from './constants';
import { useFillStyles } from './styles';
import type { Props, SkyFillProps } from './types';

/**
 * The sky filling whatever region holds it — List detail's and Sharing's headers, down to their
 * `Hillside`: `skyTop` at the top edge to `skyHorizon` at the bottom, which is exactly what
 * `Hillside`'s flat sky continues from, however tall the region above it has grown. Night draws
 * {@link FILL_STARS}.
 * Purely decorative; the caller positions it and hides it from touches and screen readers.
 *
 * **It measures itself rather than sizing the SVG by percent.** A `height="100%"` drawing is laid
 * out once on iOS and kept: the header first renders while its items load, without the Add bar, and
 * the sky stayed that short once the bar arrived — what lies behind the list showed through behind the bar. Until
 * the first layout it draws at `initialHeight`, so a pushed screen's first frame is already sky.
 */
export function SkyFill({ initialHeight = 224 }: SkyFillProps) {
  const { name, colors } = useTheme();
  const styles = useFillStyles();
  const { width: windowWidth } = useWindowDimensions();
  const [size, setSize] = useState({ width: windowWidth, height: initialHeight });

  return (
    <View
      style={styles.fill}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== size.width || layout.height !== size.height) {
          setSize({ width: layout.width, height: layout.height });
        }
      }}>
      <Svg width={size.width} height={size.height} pointerEvents="none">
        <Defs>
          <LinearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.skyTop} />
            <Stop offset="1" stopColor={colors.skyHorizon} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={size.width} height={size.height} fill="url(#skyFill)" />
        {name === 'night'
          ? FILL_STARS.map(([xPercent, y, r, opacity], i) => (
              <Circle
                key={i}
                cx={(xPercent / 100) * size.width}
                cy={y}
                r={r}
                fill={colors.celestial}
                opacity={opacity}
              />
            ))
          : null}
      </Svg>
    </View>
  );
}

/**
 * The whole screen's sky, stars and all, for a `Backdrop` — Account's, which scrolls its cards and
 * `HorizonFooter` over it.
 */
export function ScreenSky() {
  const { width, height } = useWindowDimensions();
  return <Sky height={height} width={width} />;
}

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
