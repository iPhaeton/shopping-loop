import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { spacing } from '../../theme';

export const useStyles = themedStyles(() => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginHorizontal: 20,
  },
}));
