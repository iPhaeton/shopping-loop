import { Path, Rect, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A microphone: the AI assistant's composer button that starts listening (task 46). */
export function MicIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={9}
        y={3}
        width={6}
        height={11}
        rx={3}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
