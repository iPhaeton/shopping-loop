import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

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
  // The editor spans the row edge to edge; `AddBar` sets its own 20pt sides inside it.
  editor: {
    flex: 1,
    marginRight: -26,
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
