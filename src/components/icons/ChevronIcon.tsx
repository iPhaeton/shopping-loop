import { Path, Svg } from 'react-native-svg';

import { CHEVRON_PATHS } from './constants';
import type { ChevronIconProps } from './types';

/**
 * The row's own affordance to open it (`right`), the way back out of a screen (`left`), or whether an
 * item's note unfolds (`down`) or folds back (`up`).
 */
export function ChevronIcon({ color, size = 16, direction = 'right' }: ChevronIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={CHEVRON_PATHS[direction]}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
