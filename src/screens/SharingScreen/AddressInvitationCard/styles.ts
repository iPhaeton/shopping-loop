import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../../theme';

export const useStyles = themedStyles(() => ({
  // Task 47's address row: under the address, `Invited …` takes what the badge and × leave.
  invitedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  invitedAgeFill: {
    flex: 1,
  },
  // D9's hint, 6 under its card and, with the list's gap, 14 above the next, so it reads as the row's.
  hinted: {
    marginBottom: 4,
  },
  invitedHint: {
    marginTop: 6,
    paddingHorizontal: spacing.xs,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
  },
}));
