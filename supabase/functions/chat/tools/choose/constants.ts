/** The choose tool's name: `checkInput` pairs it with the choose card kind. */
export const CHOOSE_TOOL = 'offer_choice';

/** A choose card offers 2 to 10 rows (design point 11). */
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 10;

/** The question, in code points, as the model writes it, handles and all. */
export const MAX_CHOICE_QUESTION = 200;

/** The rows a card can offer: lists, items and people. */
export const CHOICE_LETTERS: readonly string[] = ['L', 'I', 'P'];
