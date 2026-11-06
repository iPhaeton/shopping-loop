import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A pencil: rename an item in place. */
export function PencilIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M14.5 5.5l3 3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
