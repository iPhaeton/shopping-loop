import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';
import { SIZE } from './constants';

export const useStyles = themedStyles((colors) => ({
  button: {
    position: 'absolute',
    right: 20,
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 3px 16px ${colors.barShadow}`,
  },
  pressed: {
    opacity: 0.85,
  },
}));
