import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

// Measured off `chat-consent` (task 36 step 2): the card x 20–370, 8 above the safe area, padded 24 as
// Sign in's; the title serif 30/38; the lines 15.5/22, 10 apart; the link in Account's style.
export const useStyles = themedStyles((colors) => ({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.skyTop,
    opacity: 0.72,
  },
  card: {
    position: 'absolute',
    left: 20,
    right: 20,
    padding: 24,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 30,
    lineHeight: 38,
    color: colors.text,
  },
  lines: {
    marginTop: 12,
    gap: 10,
  },
  line: {
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.text,
  },
  linkRow: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  link: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
  error: {
    marginHorizontal: 0,
    marginTop: 16,
  },
  turnOn: {
    marginTop: 20,
  },
  notNow: {
    marginTop: 12,
  },
}));
