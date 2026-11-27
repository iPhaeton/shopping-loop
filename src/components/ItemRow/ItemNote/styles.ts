import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../../theme';
import { NOTE_LINE } from './constants';

// Geometry from step 2's mockups: the note starts 8 above the checkbox row's bottom (4 below the
// round buttons' bottom on a one-line title, the owner's gap from the pencil) at x 64, under the
// title, and runs under the pencil to 12 short of the bin's column, where a 36 pt slot holds the
// chevron on the note's last line. The slot is kept when empty, so a note wraps the same with or
// without a control.
export const useStyles = themedStyles(() => ({
  block: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: -8,
    paddingLeft: 64,
    paddingRight: 26,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: NOTE_LINE,
  },
  // The copy that is measured: over the note, at its width, never seen and never read out.
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    opacity: 0,
  },
  slot: {
    width: 36,
    height: NOTE_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
