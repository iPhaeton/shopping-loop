import { Path, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** A cross: clear a field. */
export function CloseIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
