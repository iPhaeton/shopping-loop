import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  invitedText: {
    flex: 1,
  },
  // No `flex`, unlike `name`: in this column a basis of 0 would be a height of 0.
  invitedName: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  invitedAge: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
}));
