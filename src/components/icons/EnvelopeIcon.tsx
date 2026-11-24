import { Path, Rect, Svg } from 'react-native-svg';

import type { IconProps } from './types';

/** An envelope: stands in for the avatar of an email address invited to a list (task 47). */
export function EnvelopeIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3.5} y={5.5} width={17} height={13} rx={2} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M4.5 7.5l7.5 6 7.5-6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
