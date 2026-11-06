import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  intro: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  tryAsking: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  examples: {
    marginTop: 8,
    gap: 8,
    alignItems: 'flex-start',
  },
}));
