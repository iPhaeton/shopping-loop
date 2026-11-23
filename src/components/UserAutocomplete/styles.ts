import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';
import { BAR_H, SUGGESTIONS_GAP } from './constants';

// A frosted card of 44pt rows hanging 6pt under the bar, in the bar's own 20pt margins, with a
// deeper shadow than a card resting on the land — it floats over the header and the roster.
export const useStyles = themedStyles((colors) => ({
  suggestions: {
    position: 'absolute',
    top: BAR_H + SUGGESTIONS_GAP,
    left: 20,
    right: 20,
    boxShadow: `0px 8px 28px ${colors.barShadow}`,
  },
  pressed: {
    opacity: 0.6,
  },
  suggestionText: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  // Plain text, a row's 44 for one line. `text`, not `textSecondary`: by night on the smallest phone
  // the moon glows through the card's blur under its end (3.99 there; step 2's address cue).
  noMatch: {
    paddingHorizontal: 15,
    paddingVertical: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
}));
