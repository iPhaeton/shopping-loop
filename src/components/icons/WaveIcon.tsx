import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A sound wave of five bars: the composer's Microphone while it listens (task 46). */
export function WaveIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 10v4M8 6.5v11M12 4v16M16 8v8M20 10.5v3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
