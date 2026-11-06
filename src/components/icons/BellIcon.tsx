import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A bell: the Lists header's way to Notifications. */
export function BellIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 4 1 6 2.5 7H4c1.5-1 2.5-3 2.5-7z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M10 20.5a2 2 0 0 0 4 0" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
