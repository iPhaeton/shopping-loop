import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** An arrow pointing right: a rename's current title becomes the one after it. */
export function ArrowRightIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
