import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  name: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  memberPicker: {
    marginTop: 10,
  },
}));
