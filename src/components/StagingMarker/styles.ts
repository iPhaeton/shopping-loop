import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts, staging } from '../../theme';
import { HEIGHT } from './constants';

export const useStyles = themedStyles(() => ({
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  pill: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    overflow: 'hidden',
    paddingHorizontal: 7,
    backgroundColor: staging.fill,
    color: staging.ink,
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    lineHeight: HEIGHT,
    letterSpacing: 0.6,
  },
}));
