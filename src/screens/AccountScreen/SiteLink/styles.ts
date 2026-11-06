import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  link: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
}));
