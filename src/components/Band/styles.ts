import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { WAVE_H } from './constants';

export const useStyles = themedStyles(() => ({
  decoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: WAVE_H,
  },
}));
