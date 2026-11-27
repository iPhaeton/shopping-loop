import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../../theme';
import { FIELD_MAX_HEIGHT, FIELD_MIN_HEIGHT } from './constants';

// Step 2's editor: the rename bar 4 under the row's top, as it sat before, then 8, the note field,
// and 8 below it — all on the band's colour.
export const useStyles = themedStyles((colors) => ({
  editor: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  // `AddBar`'s surface, at the card radius rather than a pill, as the field is more than a line
  // tall. Its text sits 16 in, as the bar's does.
  field: {
    marginHorizontal: 20,
    minHeight: FIELD_MIN_HEIGHT,
    maxHeight: FIELD_MAX_HEIGHT,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
    boxShadow: `0px 3px 16px ${colors.barShadow}`,
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 22,
    // Set for the reason `AddBar`'s input sets it: iOS reuses native text inputs.
    letterSpacing: 0,
    textAlignVertical: 'top',
  },
}));
