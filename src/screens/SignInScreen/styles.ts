import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

// Inside `AuthFrame`'s card. Measured off the two sign-in mockups: the title's capitals 31pt below
// the card's top edge, the field at y 507, each 52pt pill 14pt below the one above.
export const useStyles = themedStyles((colors) => ({
  notice: {
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.bannerSurface,
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
  },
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
  // The mockup's digits: the field's own 17pt, 22pt apart. `TextField` resets the spacing to 0 for
  // every other field, since iOS recycles native inputs.
  codeField: {
    textAlign: 'center',
    letterSpacing: 12,
  },
  action: {
    marginTop: 14,
  },
  // The native button has no intrinsic size: without a height it does not appear at all.
  apple: {
    height: 52,
  },
  link: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
  firstLink: {
    marginTop: 18,
  },
  lastLink: {
    marginTop: 4,
    marginBottom: 2,
  },
  linkText: {
    color: colors.primary,
    fontFamily: fonts.sansMedium,
    fontSize: 15.5,
    lineHeight: 22,
  },
  linkTextDisabled: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
  },
}));
