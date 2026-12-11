/**
 * The kinds that confirm with the danger button: the four the UI confirms first (task 36 step 6).
 * The kinds that wait only on a mark (step 7b's eight and those added since) confirm `filled`, since the
 * UI asks nothing before any of them.
 */
export const DANGER: readonly string[] = ['remove_member', 'leave_list', 'withdraw_invitation', 'block'];

/** The kinds whose box lists the items the call touches, as bullets. */
export const BULLETS: readonly string[] = ['delete_items', 'tick_items', 'untick_items', 'restore_items'];
