import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { themedStyles } from '../../state/ThemeContext';
import { fonts, staging } from '../../theme';

/** The pill's height; its bottom edge sits on the safe area's top. */
const HEIGHT = 14;

/**
 * A `STAGING` pill over every screen while the app talks to the staging database — the dev phone
 * and TestFlight builds — so a tester can tell the installed build from the App Store's. `App.tsx`
 * draws it only when `onStaging()` says so, which comes from the cloud address, never from a flag
 * that could disagree with it.
 *
 * It sits just above `insets.top`, centred under the notch or the Dynamic Island: every screen's
 * content starts at or below that line, so the strip holds only the status bar's clock and icons, at
 * the sides. On web the inset is 0, and it sits at the top edge. Drawn once, last, so it is above
 * every screen; system sheets, alerts and the launch screen still cover it.
 *
 * Not part of the design: its two colours (`staging` in `src/theme/index.ts`, outside `Palette`) are the
 * same in Day and Night, and the word is not translated — testers only. It takes no taps and is
 * hidden from VoiceOver, so the accessibility tree, and every query that goes through it, match
 * production's.
 */
export function StagingMarker() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.strip, { top: Math.max(0, insets.top - HEIGHT) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text style={styles.pill} allowFontScaling={false}>
        STAGING
      </Text>
    </View>
  );
}

const useStyles = themedStyles(() => ({
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  pill: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    overflow: 'hidden',
    paddingHorizontal: 7,
    backgroundColor: staging.fill,
    color: staging.ink,
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    lineHeight: HEIGHT,
    letterSpacing: 0.6,
  },
}));
