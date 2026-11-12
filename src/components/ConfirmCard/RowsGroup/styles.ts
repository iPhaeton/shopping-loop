import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

// A list's name 4 above its items, one line; bullets 4 apart, renames 8.
export const useStyles = themedStyles((colors) => ({
  group: {
    gap: 4,
  },
  heading: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  bullets: {
    gap: 4,
  },
  pairs: {
    gap: 8,
  },
}));
