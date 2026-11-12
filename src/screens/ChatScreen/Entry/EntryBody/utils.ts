import type { CardOutcomeData } from '../../../../components/CardOutcome/types';
import type { ChatCardOutcome } from '../../../../lib/chatApi/types';
import { serverMessage } from '../../../../lib/serverMessages';

/**
 * A card's outcome as the card shows it: the database's own words where they came, translated where
 * this app knows them, and a batch's counts (step 7c).
 */
export function outcomeOf({ status, code, message, counts }: ChatCardOutcome): CardOutcomeData {
  return {
    status,
    reason: message ? serverMessage({ code, message }) : null,
    ...(counts ? { counts } : {}),
  };
}
