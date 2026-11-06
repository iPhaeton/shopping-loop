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
  // Lists' `loadingMore`: 12 above and below, centred under the last card.
  loadingMore: {
    paddingVertical: spacing.md,
  },
  footer: {
    flexGrow: 1,
  },
  // As on Account: room enough that the sun does not crowd the last card on a page that fills the
  // screen.
  spacer: {
    flex: 1,
    minHeight: 64,
  },
}));
