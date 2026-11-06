import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** An arrow pointing down: newest first. */
export function ArrowDownIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M6.5 13.5L12 19l5.5-5.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
