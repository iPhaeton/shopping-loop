import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { FOOTER_H } from './constants';

export const useStyles = themedStyles((colors) => ({
  footer: {
    height: FOOTER_H,
  },
  below: {
    position: 'absolute',
    top: FOOTER_H,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: colors.bands[1],
  },
}));
