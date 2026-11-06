import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** An arrow pointing up: oldest first. */
export function ArrowUpIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 19V5M6.5 10.5L12 5l5.5 5.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
