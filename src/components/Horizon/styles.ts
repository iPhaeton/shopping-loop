import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { CEL_RIGHT, HILL_H } from './constants';

export const useStyles = themedStyles(() => ({
  // The bottom padding keeps the switch clear of the hill's rise; `minHeight` includes it, so the
  // switch still centers in the same 64pt it always had.
  strip: {
    minHeight: 64 + 8,
    paddingBottom: 8,
    justifyContent: 'center',
  },
  celestial: {
    position: 'absolute',
    right: CEL_RIGHT,
    bottom: 0,
  },
  hill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: HILL_H,
  },
}));
