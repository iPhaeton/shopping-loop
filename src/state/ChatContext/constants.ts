/** How long a send waits for this phone's queued writes to land, so the assistant reads them. */
export const OUTBOX_WAIT_MS = 5000;

/** The consent this app asks for (D9). A new wording would be a new version, asked again. */
export const CONSENT_VERSION = 1;

/** The tools that only read. Any other tool, device actions included, makes changes. */
export const READS: ReadonlySet<string> = new Set([
  'list_lists',
  'list_items',
  'list_members',
  'find_people',
  'list_notifications',
  'list_blocked_people',
  'get_account',
]);

export const SCREENS: readonly string[] = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'];
