import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 10,
    paddingLeft: 24,
    paddingRight: 20,
  },
  // `textSecondary`, not `textMuted`: this is body text on the sky, and it has to meet AA there.
  text: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 20,
    color: colors.textSecondary,
  },
}));
