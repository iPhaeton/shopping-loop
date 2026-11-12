import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

// Measured off step 7c's `chat-screen-choose*` images: padded 16/14/16, the question 16/22 semibold,
// the rows 12 under it and 8 apart (`ChooseRow`), and Cancel 14 under them, half a row less half the
// 11 gap.
export const useStyles = themedStyles((colors) => ({
  card: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  question: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  rows: {
    marginTop: 12,
    gap: 8,
  },
  cancelRow: {
    marginTop: 14,
  },
  // Half the row less half the 11 gap, as a confirmation card's Cancel: a `flex: 1` spacer beside it
  // would not take the pill's padding, and Cancel would come out wider (Part A's first render).
  half: {
    width: '50%',
    paddingRight: 5.5,
  },
  ending: {
    marginTop: 12,
  },
}));
