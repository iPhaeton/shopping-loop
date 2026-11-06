import { Path, Svg } from 'react-native-svg';

import type { ChevronIconProps } from './types';

/** The row's own affordance to open it (`right`), or the way back out of a screen (`left`). */
export function ChevronIcon({ color, size = 16, direction = 'right' }: ChevronIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={direction === 'right' ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
