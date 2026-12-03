/** How long a send waits for this phone's queued writes to land, so the assistant reads them. */
export const OUTBOX_WAIT_MS = 5000;

/**
 * The consent this app asks for (D9). A new wording is a new version, asked again: version 2 is task
 * 36 step 7c's, which names email addresses and says names are sent only when the assistant must read
 * them (the owner, 2026-11-12). Version 3 is step 8's: "to Anthropic, a US company" in place of "in
 * the USA", since the model may run in other countries (`inference_geo` is left at `global`; the
 * owner, 2026-11-24). Version 4 is task 49 step 4's: "item titles and notes", since the assistant
 * reads notes through the quarantined model (the owner, 2026-11-27). The server takes any version from
 * 1, so only this app asks again.
 */
export const CONSENT_VERSION = 4;

/**
 * The tools that change nothing: the reads, the notes' two reads (task 49 step 4), the quarantined
 * model's question (step 7b), the choose card's offer (step 7c) and `find_tools` (task 53), which only
 * loads a tool's definition for the model. Any other tool, device actions included, makes changes.
 * `call_tool` never reaches the app: the server names the tool it calls.
 */
export const READS: ReadonlySet<string> = new Set([
  'list_lists',
  'list_items',
  'read_notes',
  'find_items_by_note',
  'list_members',
  'find_people',
  'list_notifications',
  'list_blocked_people',
  'get_account',
  'ask_quarantined_model',
  'offer_choice',
  'find_tools',
]);

export const SCREENS: readonly string[] = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'];
