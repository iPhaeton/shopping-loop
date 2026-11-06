import { useContext, type RefObject } from 'react';
import type { View } from 'react-native';

import { BlurTargetContext } from './context';

/**
 * What a `Card` above this backdrop blurs, or `null` outside one — a suite rendering a card on its
 * own, say. Only Android reads the ref: iOS and web blur whatever lies behind natively.
 */
export function useBlurTarget(): RefObject<View | null> | null {
  return useContext(BlurTargetContext);
}
