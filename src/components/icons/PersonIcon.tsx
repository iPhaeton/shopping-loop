import { Circle, Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A head and shoulders: the Lists header's way to Account. */
export function PersonIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={7.5} r={3.5} stroke={color} strokeWidth={2} />
      <Path
        d="M5 20.5c0-3.6 3.1-6 7-6s7 2.4 7 6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
