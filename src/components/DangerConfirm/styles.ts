import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  confirm: {
    marginTop: 10,
  },
  confirmText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 10,
  },
  half: {
    flex: 1,
  },
}));
