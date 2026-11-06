import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  track: {
    flexDirection: 'row',
    height: 44,
    padding: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.controlFill,
  },
  trackCompact: {
    height: 40,
  },
  trackSmall: {
    height: 36,
  },
  trackSurface: {
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
  },
  disabled: {
    opacity: 0.45,
  },
}));
