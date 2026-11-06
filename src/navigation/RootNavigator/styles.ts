import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { EMBLEM_SIZE } from './constants';

export const useStyles = themedStyles((colors) => ({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.skyTop,
  },
  sky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  emblem: {
    width: EMBLEM_SIZE,
    height: EMBLEM_SIZE,
  },
  // Below the emblem without moving it off the screen's centre, where the splash drew it.
  spinner: {
    position: 'absolute',
    top: '50%',
    marginTop: EMBLEM_SIZE / 2 + 28,
  },
}));
