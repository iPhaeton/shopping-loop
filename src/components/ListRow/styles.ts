import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, spacing } from '../../theme';

export const useStyles = themedStyles(() => ({
  tap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    paddingTop: 28,
    paddingBottom: 20,
    minHeight: 104,
  },
  rowPressed: {
    opacity: 0.85,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.sansMedium,
    fontSize: 22,
  },
  summary: {
    fontFamily: fonts.sans,
    fontSize: 15,
  },
  // Reserves room for the icon button, which renders in its own absolutely positioned layer below
  // so it stays a separate accessible element rather than nesting inside the row's own Pressable.
  actionSpacer: {
    width: 36,
  },
  // Stretches the full row height and centers within it, rather than a fixed `top` offset, so a
  // two-line wrapped name doesn't throw off the button's vertical position.
  action: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: spacing.lg + 16 + spacing.md,
    justifyContent: 'center',
  },
}));
