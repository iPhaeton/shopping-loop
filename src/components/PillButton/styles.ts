import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: {
    height: 36,
  },
  md: {
    height: 46,
    paddingHorizontal: 22,
  },
  lg: {
    height: 52,
    paddingHorizontal: 22,
  },
  pillFilled: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  pillFilledDisabled: {
    borderColor: colors.primaryDisabled,
    backgroundColor: colors.primaryDisabled,
  },
  pillDanger: {
    borderColor: colors.error,
    backgroundColor: colors.error,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
    letterSpacing: 0,
  },
  // Label sizes as the mockups draw them: 17 on a small outline pill (16 filled), 16 on a 46pt pill,
  // 17 on a 52pt one, whatever its weight.
  textTall: {
    fontFamily: fonts.sansMedium,
    fontSize: 16,
  },
  textLarge: {
    fontSize: 17,
  },
  textDanger: {
    color: colors.error,
  },
  textFilled: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
  textOnDanger: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    color: colors.onError,
  },
}));
