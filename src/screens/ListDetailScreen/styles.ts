import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';
import { OVERSCROLL_SKY } from './constants';

export const useStyles = themedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  pinned: {
    paddingBottom: spacing.sm,
    backgroundColor: colors.skyTop,
  },
  // `SkyFill` ends on `skyHorizon` and `Hillside` starts on it, so a gap between them vanishes.
  header: {
    backgroundColor: colors.skyHorizon,
  },
  overscrollSky: {
    position: 'absolute',
    top: -OVERSCROLL_SKY,
    left: 0,
    right: 0,
    height: OVERSCROLL_SKY,
    backgroundColor: colors.skyTop,
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  headerRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  headerPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  // A fixed line height, matching the rename bar that replaces it, so opening that bar moves
  // nothing below.
  title: {
    marginTop: 10,
    paddingHorizontal: 20,
    fontFamily: fonts.serif,
    fontSize: 40,
    lineHeight: 52,
    color: colors.text,
  },
  titleSlot: {
    marginTop: 10,
  },
  // With the title's 10 above it, this puts the Add bar at y 172, where the mockup draws it.
  slot: {
    marginTop: 14,
  },
  // The sort buttons' height and their gap above, kept as sky under the bin sentence.
  sortSky: {
    height: spacing.sm + 36,
  },
  // The binned-list notice: the same fill, as a card, since it has a button to hold.
  card: {
    marginHorizontal: 20,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bannerSurface,
  },
  cardAction: {
    alignItems: 'flex-start',
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
  },
  loading: {
    paddingTop: spacing.xl * 2,
  },
  footer: {
    paddingVertical: spacing.md,
  },
  statusBarSky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
}));
