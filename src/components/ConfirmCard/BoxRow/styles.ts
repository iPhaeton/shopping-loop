import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

// A bullet: the dot 8 before its text. A rename: the current title, then the arrow 6 before the new
// one, a point under it. Titles wrap in full: since step 7a none passes 100 characters. A note (task
// 49 step 4): the item's title as a rename's current one, then the note in full a point under it,
// its line breaks kept; a note removed says so in the secondary colour.
export const useStyles = themedStyles((colors) => ({
  bullet: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  text: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  from: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  to: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 1,
  },
  arrow: {
    marginTop: 3,
  },
  note: {
    marginTop: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  removed: {
    color: colors.textSecondary,
  },
}));
