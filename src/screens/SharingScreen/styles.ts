import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';
import { OVERSCROLL_SKY } from './constants';

// Measured off the Sharing mockups: the header as List detail's; cards at x 20–370, 10pt apart,
// their content 15pt in; a 36pt avatar, the name 13pt after it, the remove button at the card's
// right edge; the role picker 10pt below.
export const useStyles = themedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  keyboard: {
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
  top: {
    zIndex: 1,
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
    paddingHorizontal: 20,
  },
  title: {
    marginTop: 10,
    paddingHorizontal: 20,
    fontFamily: fonts.serif,
    fontSize: 40,
    lineHeight: 52,
    color: colors.text,
  },
  statusBarSky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  // With the title's 10 above it, the bar sits where List detail's Add bar does.
  slot: {
    marginTop: 14,
  },
  // Level with List detail's Show deleted track, and clear of the birds to the sun's left.
  invitePicker: {
    marginLeft: 20,
    marginTop: 1,
    width: 204,
  },
  body: {
    paddingHorizontal: 20,
  },
  heading: {
    marginTop: 11,
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 32,
    color: colors.text,
  },
  loading: {
    marginTop: spacing.xl,
  },
  members: {
    marginTop: 10,
    gap: 10,
  },
  member: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  name: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  badge: {
    height: 28,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline,
    justifyContent: 'center',
  },
  // The node still reads `owner`; only the eye sees `Owner`.
  badgeText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
    textTransform: 'capitalize',
  },
  memberPicker: {
    marginTop: 10,
  },
  // The Invited section, 24 under the hint or the last card, as the step-2 mockup draws it.
  invitedHeading: {
    marginTop: 24,
  },
  invitedText: {
    flex: 1,
  },
  // No `flex`, unlike `name`: in this column a basis of 0 would be a height of 0.
  invitedName: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  invitedAge: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  // Its colour is the screen's: `hintColor`, picked against the land.
  hint: {
    marginTop: 10,
    paddingHorizontal: spacing.xs,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
  },
  confirm: {
    marginTop: 10,
  },
  confirmText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 10,
  },
  half: {
    flex: 1,
  },
}));
