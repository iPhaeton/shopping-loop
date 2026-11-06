import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  wrap: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
  },
  puff: {
    position: 'absolute',
    top: -14,
    left: 20,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 14,
    paddingRight: spacing.lg,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.bannerSurface,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 16,
    // `text`, not `textMuted`: `textMuted` falls short of AA on this surface (flagged in task 20
    // step 1's log) and the mockup reads this sentence in the full-strength ink.
    color: colors.text,
  },
}));
