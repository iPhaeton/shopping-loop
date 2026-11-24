import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, radius } from '../../../theme';
import { COMPOSER_LINE, COMPOSER_MAX_LINES, COMPOSER_PAD } from '../constants';

// Measured off task 36 step 2's chat images, and task 46 step 1's for the Microphone and the note.
export const useStyles = themedStyles((colors) => ({
  // A row above the pill, inset like the working line.
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingLeft: 4,
  },
  noteText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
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
  // Send's size, outlined: its glyph, not its ring, is what identifies it.
  mic: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micListening: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  // As `IconButton`'s `disabled`.
  micDisabled: {
    opacity: 0.45,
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
