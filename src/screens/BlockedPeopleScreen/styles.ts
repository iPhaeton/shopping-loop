import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

// Measured off the Blocked people mockups (task 28 step 2): Notifications' frame and cards — x
// 20–370, 10pt apart, the first 12 under the title, padded 14/13 — holding the 36pt avatar, the name
// 13 after it, and the small Unblock pill, centred on the row.
export const useStyles = themedStyles((colors) => ({
  content: {
    flexGrow: 1,
  },
  item: {
    paddingHorizontal: 20,
  },
  first: {
    marginTop: 12,
  },
  card: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  name: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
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
