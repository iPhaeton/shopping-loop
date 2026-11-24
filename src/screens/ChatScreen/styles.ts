import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

// Measured off step 2's chat images at 390×844: the header as Sharing's, the title 10 under the row;
// entries x 20–370, 12 apart, padded 12; the composer (`Composer`) 8 above the safe area.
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
  working: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 4,
  },
  composerSlot: {
    paddingTop: 8,
  },
}));
