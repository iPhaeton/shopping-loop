import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Circle, Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { FILL_STARS } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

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
export function SkyFill({ initialHeight = 224 }: Props) {
  const { name, colors } = useTheme();
  const styles = useStyles();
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
