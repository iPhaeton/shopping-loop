import { themedStyles } from '../../state/ThemeContext/themedStyles';

export const useStyles = themedStyles((colors) => ({
  // The sky's own top colour, for whatever the art has not painted yet on a first frame.
  screen: {
    flex: 1,
    backgroundColor: colors.skyTop,
  },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
}));
