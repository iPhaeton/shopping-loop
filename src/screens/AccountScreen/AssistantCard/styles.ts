import { themedStyles } from '../../../state/ThemeContext/themedStyles';

export const useStyles = themedStyles(() => ({
  // The assistant's card (task 36 step 2): its label and value as the name's, the switch opposite.
  assistantCard: {
    paddingBottom: 16,
  },
  assistantNote: {
    marginTop: 8,
  },
  assistantError: {
    marginHorizontal: 0,
    marginTop: 10,
  },
}));
