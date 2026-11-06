import { themedStyles } from '../../state/ThemeContext';
import { fonts, radius, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  // 24pt in from the edge: where both mockups put the track, level with List detail's checkboxes.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 24,
    paddingVertical: spacing.sm,
    alignSelf: 'flex-start',
  },
  rowPressed: {
    opacity: 0.7,
  },
  track: {
    width: 36,
    height: 22,
    borderRadius: radius.pill,
    padding: 2,
    justifyContent: 'center',
    backgroundColor: colors.switchTrack,
  },
  trackChecked: {
    backgroundColor: colors.primary,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
    backgroundColor: colors.switchKnob,
  },
  knobChecked: {
    alignSelf: 'flex-end',
    backgroundColor: colors.onPrimary,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 17,
    // `text`, not `textMuted`: this sits on the sky, and `textMuted` on `skyTop` falls short of AA
    // (a pre-existing gap, flagged in task 20 step 1 — no reason to make a new use of it).
    color: colors.text,
  },
}));
