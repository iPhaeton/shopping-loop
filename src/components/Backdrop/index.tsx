import { BlurTargetView } from 'expo-blur';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlurTargetContext } from './context';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A screen drawn over fixed art — the sign-in landscape, Account's sky: the art fills
 * the screen and never scrolls, and `children` (the screen's own scrolling content) lie on top.
 *
 * The art sits in a `BlurTargetView`, which is what Android's blur samples (expo-blur's `blurTarget`);
 * on iOS and web it is a plain `View`. The target has to mount before any `Card` does — `BlurView`
 * reads the ref once, on mount — which rendering it first, as an earlier sibling, guarantees.
 *
 * The wrapper, not just the drawing, is `pointerEvents="none"` and hidden from screen readers: on
 * web an absolute layer with the default `auto` eats taps meant for the content above it.
 *
 * **The status bar stays on the art.** The art's own top slice is drawn a second time over the status
 * bar, on top of the content: since the art is fixed to the screen, the slice matches what lies behind
 * it pixel for pixel, so at rest it is invisible — and whatever scrolls up under the clock (a title,
 * a card) disappears beneath it rather than showing through.
 */
export function Backdrop({ art, children }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const target = useRef<View>(null);

  return (
    <View style={styles.screen}>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <BlurTargetView ref={target} style={StyleSheet.absoluteFill}>
          {art}
        </BlurTargetView>
      </View>
      <BlurTargetContext.Provider value={target}>{children}</BlurTargetContext.Provider>
      <View
        style={[styles.statusBar, { height: insets.top }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {art}
      </View>
    </View>
  );
}
