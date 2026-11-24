import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';

// `Avatar`'s disc.
export const useStyles = themedStyles(() => ({
  disc: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
