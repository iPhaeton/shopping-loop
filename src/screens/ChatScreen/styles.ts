import { themedStyles } from '../../state/ThemeContext';
import { fonts, radius } from '../../theme';
import { COMPOSER_LINE, COMPOSER_MAX_LINES, COMPOSER_PAD } from './constants';

// Measured off step 2's chat images at 390×844: the header as Sharing's, the title 10 under the row;
// entries x 20–370, 12 apart, padded 12; the composer the Add bar's surface, 8 above the safe area.
export const useStyles = themedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  // `SkyFill` ends on `skyHorizon` and the hill starts on it, so a gap between them vanishes.
  header: {
    backgroundColor: colors.skyHorizon,
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  row: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
  },
  rowTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.sansMedium,
    fontSize: 17,
    color: colors.text,
  },
  title: {
    marginTop: 10,
    paddingHorizontal: 20,
    fontFamily: fonts.serif,
    fontSize: 40,
    lineHeight: 52,
    color: colors.text,
  },
  collapsedGap: {
    height: 10,
  },
  body: {
    flex: 1,
  },
  conversation: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingLeft: 56,
  },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  userText: {
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 23,
    color: colors.onPrimary,
  },
  reply: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  replyText: {
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 23,
    color: colors.text,
  },
  quiet: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
  aside: {
    paddingLeft: 4,
  },
  note: {
    textAlign: 'center',
  },
  working: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 4,
  },
  error: {
    marginHorizontal: 0,
    marginTop: 0,
  },
  notice: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  noticeAction: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  dim: {
    opacity: 0.45,
  },
  intro: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  tryAsking: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  examples: {
    marginTop: 8,
    gap: 8,
    alignItems: 'flex-start',
  },
  composerSlot: {
    paddingTop: 8,
  },
  // The Add bar's surface, rounded so one line is a pill and more lines a rounded box.
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    minHeight: 52,
    marginHorizontal: 20,
    paddingLeft: 16,
    paddingRight: 3,
    paddingVertical: 3,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
    boxShadow: `0px 3px 16px ${colors.barShadow}`,
  },
  input: {
    flex: 1,
    maxHeight: COMPOSER_LINE * COMPOSER_MAX_LINES + 2 * COMPOSER_PAD,
    paddingTop: COMPOSER_PAD,
    paddingBottom: COMPOSER_PAD,
    paddingHorizontal: 0,
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: COMPOSER_LINE,
    // Set, not left to the default: iOS reuses native text inputs (see `AddBar`).
    letterSpacing: 0,
    textAlignVertical: 'top',
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    backgroundColor: colors.primaryDisabled,
  },
  pressed: {
    opacity: 0.8,
  },
}));
