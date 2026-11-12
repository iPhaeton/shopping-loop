/**
 * What a card's call did: `applied`, `partly_applied` (a batch, with its `counts`), `cancelled`, or
 * anything else as not done, with `reason` already in the user's language where the screen knows the
 * database's words (`serverMessage`).
 */
export type CardOutcomeData = { status: string; reason: string | null; counts?: { done: number; total: number } };

export type Props = {
  outcome: CardOutcomeData;
};
