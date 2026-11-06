import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

// A notice card in the pill language: the sync banner's fill, rounded to `radius.lg` because the
// message can run to several lines, and the error color carried by the ring and the text alone. The
// margins suit a banner across a screen; one inside a card (Account's name, the sign-in forms) passes
// `style` to drop them.
export const useStyles = themedStyles((colors) => ({
  banner: {
    marginHorizontal: 20,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.bannerSurface,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.error,
  },
}));
