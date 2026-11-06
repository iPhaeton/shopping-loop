import { themedStyles } from '../../state/ThemeContext/themedStyles';
import { fonts } from '../../theme';

// Measured off step 6's images: padded 16/14/16, the heading 16/22 semibold, the rows 4 apart under
// it, the note 8 below them, the buttons 14 below, the outcome line 12 below.
export const useStyles = themedStyles((colors) => ({
  card: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  table: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  labels: {
    gap: 4,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  values: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  value: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  second: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  note: {
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 14,
  },
  half: {
    flex: 1,
  },
  ending: {
    marginTop: 12,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  done: {
    color: colors.text,
  },
  failed: {
    color: colors.error,
  },
}));
