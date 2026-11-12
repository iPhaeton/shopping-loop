import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

// Shaped as the composer: the `md` pill's ring and height (46, radius 23), its text 16/22 medium,
// left-aligned and wrapping, padded 11/18; picked, the primary fill with a 16 check.
export const useStyles = themedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: colors.outline,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  picked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  faded: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.6,
  },
  name: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sansMedium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  pickedName: {
    color: colors.onPrimary,
  },
}));
