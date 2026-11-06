import { themedStyles } from '../../../state/ThemeContext/themedStyles';

export const useStyles = themedStyles((colors) => ({
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  done: {
    color: colors.text,
  },
  failed: {
    color: colors.error,
  },
}));
