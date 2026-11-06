import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';
import { SKY_HEIGHT } from './constants';

export const useStyles = themedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  footer: {
    minHeight: SKY_HEIGHT,
  },
  loadingMore: {
    paddingVertical: spacing.md,
  },
  sky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  headerSky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  titleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  // The sort buttons' height and their gap above, kept as sky under the bin sentence.
  sortSky: {
    height: spacing.sm + 36,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 40,
    color: colors.text,
  },
  loadingBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
  },
}));
