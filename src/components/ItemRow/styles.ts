import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';
import { ROW_HEIGHT } from './constants';

// Geometry from the mockup: a 60pt row, the checkbox at x 24, the title at x 64, and the two
// 36pt icon buttons at x 280 and 328 — 12pt apart, 26pt in from the right edge.
export const useStyles = themedStyles(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    gap: spacing.md,
    paddingRight: 26,
  },
  // The padding lives on the tappable half so the whole title row stays a comfortable target.
  tap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingLeft: 24,
    paddingVertical: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  // A row with a note (task 49) is a column: the checkbox row, the note, and then the two buttons,
  // placed back over the checkbox row. That order is the one a screen reader follows, and step 2
  // settled it: the title, the note, the pencil, the bin. 14 below the note, from the mockup.
  noted: {
    paddingBottom: 14,
  },
  // `tap` outside a row: never `flex`, which in a column would stretch it downwards. It stops 122
  // short of the right edge — the two buttons, their gaps and the 26 inset — exactly where `tap`
  // stops on a row with no note.
  tapNoted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: ROW_HEIGHT,
    marginRight: 122,
    paddingLeft: 24,
    paddingVertical: spacing.md,
  },
  // Over the checkbox row, as tall as it is (measured), so the buttons centre on the title.
  actions: {
    position: 'absolute',
    top: 0,
    right: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A reader's rows and a binned row: still showing done or not, visibly not for tapping.
  checkboxInactive: {
    opacity: 0.45,
  },
  title: {
    flex: 1,
    fontFamily: fonts.sansMedium,
    fontSize: 19,
  },
  // Struck through and lighter in weight, but the band's full ink: dimmed any further, a done title
  // would fall below AA on the bands where the ink only just clears it.
  titleDone: {
    fontFamily: fonts.sans,
    textDecorationLine: 'line-through',
  },
}));
