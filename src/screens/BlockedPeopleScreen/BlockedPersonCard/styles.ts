import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

// Measured off the Blocked people mockups (task 28 step 2): Notifications' frame and cards — x
// 20–370, 10pt apart, the first 12 under the title, padded 14/13 — holding the 36pt avatar, the name
// 13 after it, and the small Unblock pill, centred on the row.
export const useStyles = themedStyles((colors) => ({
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
}));
