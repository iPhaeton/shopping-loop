import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  track: {
    flexDirection: 'row',
    height: 44,
    padding: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.controlFill,
  },
  trackCompact: {
    height: 40,
  },
  trackSmall: {
    height: 36,
  },
  trackSurface: {
    borderColor: colors.surfaceOutline,
    backgroundColor: colors.surface,
  },
  disabled: {
    opacity: 0.45,
  },
  option: {
    flex: 1,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A third of a 204pt track is 65pt: 6 a side leaves "Reader" at 15.5pt (about 49) its room, where
  // the regular 10 would cut it short.
  optionSmall: {
    paddingHorizontal: 6,
  },
  optionChecked: {
    backgroundColor: colors.primary,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  textSmall: {
    fontSize: 15.5,
  },
  textChecked: {
    fontFamily: fonts.sansMedium,
    color: colors.onPrimary,
  },
}));
