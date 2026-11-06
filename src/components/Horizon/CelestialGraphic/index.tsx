import { Circle, Defs, G, Path, RadialGradient, Stop, Svg } from 'react-native-svg';

import { CEL_RIGHT, SUN_FROM_RIGHT, SUN_LIFT } from '../constants';
import { CEL_H, CEL_R, CEL_W } from './constants';
import type { Props } from './types';

export function CelestialGraphic({ isDay, colors }: Props) {
  const cx = CEL_W - (SUN_FROM_RIGHT - CEL_RIGHT);
  const cy = CEL_H - SUN_LIFT;

  return (
    <Svg width={CEL_W} height={CEL_H} viewBox={`0 0 ${CEL_W} ${CEL_H}`}>
      <Defs>
        <RadialGradient id="glow" cx={cx} cy={cy} r={CEL_R * 2.2} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.celestial} stopOpacity={isDay ? 0.55 : 0.2} />
          <Stop offset="1" stopColor={colors.celestial} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={CEL_R * 2.2} fill="url(#glow)" />
      <Circle cx={cx} cy={cy} r={CEL_R} fill={colors.celestial} />
      {isDay ? (
        <G stroke={colors.textMuted} strokeWidth={1.6} strokeLinecap="round" fill="none">
          <Path d={`M${cx - 66} ${cy - 28} q6 -5 12 0`} />
          <Path d={`M${cx - 50} ${cy - 34} q6 -5 12 0`} />
          <Path d={`M${cx - 38} ${cy - 18} q6 -5 12 0`} />
        </G>
      ) : null}
    </Svg>
  );
}
