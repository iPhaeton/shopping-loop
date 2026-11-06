import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  button: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  // 12pt overall, its ring in `skyTop` so it reads as cut out of the outline it sits on — every
  // dotted button sits on the sky.
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.skyTop,
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.6,
  },
}));
