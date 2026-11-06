import { Rect, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A filled rounded square: stops the assistant's turn. */
export function StopIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={7.5} y={7.5} width={9} height={9} rx={2} fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}
