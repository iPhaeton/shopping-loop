import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { BOX_MAX } from './constants';

// Measured off step 7c's images: `controlFill`, radius 14, padded 8/12, 10 under what comes before;
// groups 12 apart.
export const useStyles = themedStyles((colors) => ({
  box: {
    marginTop: 10,
    maxHeight: BOX_MAX,
    borderRadius: 14,
    backgroundColor: colors.controlFill,
  },
  content: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
  },
}));
