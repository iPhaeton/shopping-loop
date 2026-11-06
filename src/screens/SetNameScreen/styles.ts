import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

// The same card as `SignInScreen`'s, measured off the same mockups.
export const useStyles = themedStyles((colors) => ({
  title: {
    fontFamily: fonts.serif,
    fontSize: 30,
    lineHeight: 38,
    color: colors.text,
  },
  hint: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  error: {
    marginHorizontal: 0,
    marginTop: spacing.lg,
  },
  field: {
    marginTop: 20,
  },
  action: {
    marginTop: 14,
  },
}));
