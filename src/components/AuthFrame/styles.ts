import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';
import { CARD_TOP, NAME_H, NAME_TOP } from './constants';

export const useStyles = themedStyles((colors) => ({
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  name: {
    height: NAME_H,
    fontFamily: fonts.serif,
    fontSize: 43,
    lineHeight: NAME_H,
    textAlign: 'center',
    color: colors.text,
  },
  card: {
    marginTop: CARD_TOP - NAME_TOP - NAME_H,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
  },
}));
