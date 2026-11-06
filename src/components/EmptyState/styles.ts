import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  container: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl * 2,
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 17,
    color: colors.text,
  },
  hint: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
  },
}));
