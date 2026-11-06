import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  row: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    marginTop: 12,
    paddingHorizontal: 20,
    fontFamily: fonts.serif,
    fontSize: 40,
    lineHeight: 52,
    color: colors.text,
  },
}));
