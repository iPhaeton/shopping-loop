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
  pressed: {
    opacity: 0.6,
  },
  suggestionText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
}));
