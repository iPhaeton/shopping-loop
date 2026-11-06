import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

// One pill: a borderless input flush against a filled pill button, both riding inside a single
// outlined pill container. `container` owns its own horizontal placement (`marginHorizontal`, the
// 20pt both mockups put it at) the way the pre-mockup card did; vertical spacing between it and its
// neighbors is the caller's, since the rhythm differs between the Lists header, List detail's
// header, and an item row.
export const useStyles = themedStyles((colors) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    marginHorizontal: 20,
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
    boxShadow: `0px 3px 16px ${colors.barShadow}`,
  },
  input: {
    flex: 1,
    height: '100%',
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 17,
    // Set, not left to the default: iOS reuses native text inputs, and one that was the code
    // field keeps its letter spacing unless told otherwise. See `codeInput` in `SignInScreen`.
    letterSpacing: 0,
  },
  // Plain text in the full ink, not `textMuted`: on `surface` that falls short of AA.
  cancel: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  cancelText: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 17,
  },
  button: {
    height: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    backgroundColor: colors.primaryDisabled,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: colors.onPrimary,
    fontFamily: fonts.sansSemiBold,
    fontSize: 17,
  },
}));
