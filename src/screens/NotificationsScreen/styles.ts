import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius, spacing } from '../../theme';

// Measured off the Notifications mockups (task 28 step 2): cards at x 20–370, 10pt apart, the first
// 12 under the title, padded 14/13 as Sharing's member cards are; a 36pt avatar, the text 13 after
// it; Decline and Accept half each, 11 apart, 12 under the text, Block full width 10 under them.
// The Block confirm takes all three's place as Sharing's confirm does: the warning 10 under the
// text, its two pills half each, 11 apart, 10 under it.
export const useStyles = themedStyles((colors) => ({
  content: {
    flexGrow: 1,
  },
  item: {
    paddingHorizontal: 20,
  },
  first: {
    marginTop: 12,
  },
  card: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
  },
  avatar: {
    marginTop: 2,
  },
  // The bell's dot, on the avatar's top right, its ring in `surface` — the card's own base under its
  // `cardFill` — so it reads as cut out of the disc.
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
  },
  text: {
    flex: 1,
  },
  sentence: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  strong: {
    fontFamily: fonts.sansSemiBold,
  },
  muted: {
    color: colors.textSecondary,
  },
  meta: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  joined: {
    fontFamily: fonts.sansSemiBold,
    color: colors.text,
  },
  chevron: {
    alignSelf: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 12,
  },
  half: {
    flex: 1,
  },
  block: {
    marginTop: 10,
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
  pressed: {
    opacity: 0.6,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.xl * 2,
  },
  // Lists' `loadingMore`: 12 above and below, centred under the last card.
  loadingMore: {
    paddingVertical: spacing.md,
  },
  footer: {
    flexGrow: 1,
  },
  // As on Account: room enough that the sun does not crowd the last card on a page that fills the
  // screen.
  spacer: {
    flex: 1,
    minHeight: 64,
  },
}));
