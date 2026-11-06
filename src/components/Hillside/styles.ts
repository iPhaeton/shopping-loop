import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { STRIP_H } from './constants';

export const useStyles = themedStyles(() => ({
  // The top padding puts the switch's track at y 240, where the mockup draws it.
  strip: {
    height: STRIP_H,
    paddingTop: 8,
  },
  art: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
}));
