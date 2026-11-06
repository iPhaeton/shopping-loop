import { themedStyles } from '../../../state/ThemeContext/themedStyles';
import { fonts, radius } from '../../../theme';

export const useStyles = themedStyles((colors) => ({
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingLeft: 56,
  },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  userText: {
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 23,
    color: colors.onPrimary,
  },
  reply: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  aside: {
    paddingLeft: 4,
  },
  note: {
    textAlign: 'center',
  },
  error: {
    marginHorizontal: 0,
    marginTop: 0,
  },
  notice: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  noticeAction: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  dim: {
    opacity: 0.45,
  },
}));
