import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A speech bubble: the floating button that opens the AI assistant (task 36). */
export function ChatIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 4.5h11a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H11l-4.5 3.5v-3.5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
