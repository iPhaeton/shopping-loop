import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  // Task 47's address row: as tall as its address needs, never cut — an address wraps (at a hyphen,
  // or between characters) rather than lose its end, which is the part that tells two apart.
  addressSuggestion: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 15,
    paddingVertical: spacing.sm,
  },
  addressText: {
    flex: 1,
  },
  addressLead: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
}));
