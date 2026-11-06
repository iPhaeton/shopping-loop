import { Circle, Svg } from 'react-native-svg';

import type { CloudPuffProps } from './types';

/** Two overlapping puffs, the sync banner's decoration rising from its own top-left corner. */
export function CloudPuff({ color, width = 50, height = 22 }: CloudPuffProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 50 22" fill="none">
      <Circle cx={16} cy={15} r={12} fill={color} />
      <Circle cx={32} cy={17} r={9} fill={color} />
    </Svg>
  );
}
