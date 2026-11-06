import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginHorizontal: 20,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    height: 36,
    gap: spacing.xs,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
  },
  buttonOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  face: {
    fontFamily: fonts.sans,
    fontSize: 15.5,
    color: colors.text,
    letterSpacing: 0,
  },
  faceOn: {
    fontFamily: fonts.sansMedium,
    color: colors.onPrimary,
  },
}));
