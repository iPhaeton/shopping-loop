import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius } from '../../theme';

export const useStyles = themedStyles(() => ({
  disc: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
  },
  initialSmall: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
  },
}));
