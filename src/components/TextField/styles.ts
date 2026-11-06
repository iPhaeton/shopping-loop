import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  field: {
    // A no-op on native. On web a text input is not positioned by default, so inside a `Card` the
    // absolutely positioned blur layer painted over it and blurred the field itself.
    position: 'relative',
    height: 52,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    backgroundColor: colors.fieldFill,
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: 17,
    // Set, not left to the default: iOS reuses native text inputs, and one that was the code field
    // would keep its letter spacing — every placeholder after it came out spaced.
    letterSpacing: 0,
  },
}));
