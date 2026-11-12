import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  done: {
    color: colors.text,
  },
  failed: {
    color: colors.error,
  },
}));
