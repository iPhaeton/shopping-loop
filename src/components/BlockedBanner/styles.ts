import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

// The same notice card as `ErrorBanner`, without the error color: nothing failed here. The actions
// wrap, because the filled restore pill alone is most of a narrow phone's width.
export const useStyles = themedStyles((colors) => ({
  banner: {
    marginHorizontal: 20,
    marginTop: spacing.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bannerSurface,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
