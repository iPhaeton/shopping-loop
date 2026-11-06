import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { radius } from '../../theme';

export const useStyles = themedStyles((colors) => ({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surfaceOutline,
    boxShadow: `0px 4px 18px ${colors.barShadow}`,
  },
  // Inside the border: an absolute child is laid out in the padding box, so its corners are the
  // card's radius less the 1pt rim.
  clip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.lg - 1,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.cardFill,
  },
}));
