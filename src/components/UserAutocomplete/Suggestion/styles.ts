import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { spacing } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  suggestion: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 15,
  },
  suggestionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  name: {
    flex: 1,
  },
}));
