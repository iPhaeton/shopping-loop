import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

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
  label: {
    fontFamily: fonts.sans,
    fontSize: 17,
    // `text`, not `textMuted`: this sits on the sky, and `textMuted` on `skyTop` falls short of AA
    // (a pre-existing gap, flagged in task 20 step 1 — no reason to make a new use of it).
    color: colors.text,
  },
}));
