import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  bar: {
    justifyContent: 'center',
    minHeight: 52,
    marginHorizontal: 20,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
    boxShadow: `0px 3px 16px ${colors.barShadow}`,
  },
  text: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 20,
  },
}));
