import { themedStyles } from '../../state/ThemeContext/themedStyles';

export const useStyles = themedStyles(() => ({
  // iOS turns this into the control's layer `zPosition`: drawn above the list's content, so the
  // pinned, opaque headers never cover the spinner.
  above: {
    zIndex: 1,
  },
}));
