import type { StyleProp, ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import { themedStyles } from '../state/ThemeContext';
import { fonts, radius, spacing } from '../theme';

/**
 * Something worth knowing that is not a refusal — Sharing's daily-cap note (task 47): `ErrorBanner`'s
 * frame and margins with the error colour taken out, a `surfaceOutline` ring and `text` ink on
 * `bannerSurface`, the family of Sign in's notice. It goes where a refusal would, and one replaces the
 * other. No `alert` role: nothing failed.
 */
export function Notice({ message, style }: { message: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();

  return (
    <View style={[styles.notice, style]}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  notice: {
    marginHorizontal: 20,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.bannerSurface,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
  },
}));
