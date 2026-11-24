/** How long a send waits for this phone's queued writes to land, so the assistant reads them. */
export const OUTBOX_WAIT_MS = 5000;

/**
 * The consent this app asks for (D9). A new wording is a new version, asked again: version 2 is task
 * 36 step 7c's, which names email addresses and says names are sent only when the assistant must read
 * them (the owner, 2026-11-12). Version 3 is step 8's: "to Anthropic, a US company" in place of "in
 * the USA", since the model may run in other countries (`inference_geo` is left at `global`; the
 * owner, 2026-11-24). The server takes any version from 1, so only this app asks again.
 */
export const CONSENT_VERSION = 3;

/**
 * The tools that change nothing: the reads, the quarantined model's question (step 7b) and the
 * choose card's offer (step 7c). Any other tool, device actions included, makes changes.
 */
export const READS: ReadonlySet<string> = new Set([
  'list_lists',
  'list_items',
  'list_members',
  'find_people',
  'list_notifications',
  'list_blocked_people',
  'get_account',
  'ask_quarantined_model',
  'offer_choice',
]);

export const SCREENS: readonly string[] = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'];
