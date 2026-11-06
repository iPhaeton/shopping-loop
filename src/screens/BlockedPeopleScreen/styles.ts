import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { spacing } from '../../theme';

export const useStyles = themedStyles(() => ({
  content: {
    flexGrow: 1,
  },
  item: {
    paddingHorizontal: 20,
  },
  first: {
    marginTop: 12,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.xl * 2,
  },
  // As on Notifications: 12 above and below, centred under the last card.
  loadingMore: {
    paddingVertical: spacing.md,
  },
  footer: {
    flexGrow: 1,
  },
  spacer: {
    flex: 1,
    minHeight: 64,
  },
}));
