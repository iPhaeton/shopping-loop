import { themedStyles } from '../../state/ThemeContext';
import { fonts, spacing } from '../../theme';

// Measured off the Account mockups: cards at x 20–370, 10pt apart, content 21pt in from their
// edges; the first card's top at y 172, under the title.
export const useStyles = themedStyles((colors) => ({
  content: {
    flexGrow: 1,
  },
  cards: {
    marginTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  card: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  value: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 23,
    color: colors.text,
  },
  divider: {
    height: 1,
    marginVertical: 14,
    backgroundColor: colors.divider,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  nameText: {
    flex: 1,
  },
  nameError: {
    marginHorizontal: 0,
    marginTop: 10,
  },
  nameField: {
    height: 48,
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  half: {
    flex: 1,
  },
  // The long label takes whatever Cancel leaves, both on tighter sides than a pill usually has — the
  // mockup's 86pt Cancel and 208pt for a 182pt label.
  snug: {
    paddingHorizontal: 18,
  },
  rest: {
    flex: 1,
    paddingHorizontal: 12,
  },
  appearanceCard: {
    paddingTop: 17,
    paddingBottom: 21,
  },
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
  appearanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  picker: {
    marginTop: 13,
  },
  // The Blocked people, sign-out and delete cards: lg pills, a confirm opening in place of the
  // danger one.
  pillCard: {
    paddingTop: 18,
    paddingBottom: 20,
    gap: 12,
  },
  // The delete card's failure, above its pill; the card's `gap` spaces it.
  cardError: {
    marginHorizontal: 0,
    marginTop: 0,
  },
  confirmText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  // The hidden-email sentence, in the confirm's type, under the address.
  relayNote: {
    marginTop: 8,
  },
  // The website's pages: 20 under the last card, centred, 24 apart, and 8 between lines when a long
  // language wraps them. `hitSlop` 12 makes each a 45pt target without spreading the lines.
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 24,
    rowGap: 8,
    marginTop: 20,
    paddingHorizontal: 20,
  },
  link: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
  // As on Sharing: room enough that the sun does not crowd the last card on a page that fills the
  // screen.
  spacer: {
    flex: 1,
    minHeight: 64,
  },
}));
