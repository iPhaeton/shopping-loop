import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  track: {
    width: 36,
    height: 22,
    borderRadius: radius.pill,
    padding: 2,
    justifyContent: 'center',
    backgroundColor: colors.switchTrack,
  },
  trackChecked: {
    backgroundColor: colors.primary,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
    backgroundColor: colors.switchKnob,
  },
  knobChecked: {
    alignSelf: 'flex-end',
    backgroundColor: colors.onPrimary,
  },
}));
