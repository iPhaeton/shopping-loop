/**
 * `2` since sharing: `List` gained a `role`, and the `v` check in `readCachedLists` is what stops a
 * blob written before that from rendering lists with `role: undefined` and a UI left to guess.
 * `outbox.ts`'s version deliberately did *not* move with it — a mismatch there discards unsent
 * writes.
 *
 * **`3` since deletion, and this one is not cosmetic.** `List` and `Item` gained `deletedAt`, which
 * a v2 blob rehydrates as `undefined` — and `undefined !== null` is `true`, so every cached row
 * would read as deleted and the first screen after an upgrade would be empty. That is the exact
 * failure this check exists to prevent, and it costs one fetch. `outbox.ts` stays at `1` again: the
 * new actions are additive and a v1 blob still replays.
 *
 * **`4` since pagination, for the same reason in the other direction.** `List` gained `nextLive`
 * and `nextBin`, which a v3 blob rehydrates as `undefined` — and `undefined !== null` reads as
 * "there is more", so the first scroll would ask for a page after a cursor that does not exist.
 * `Item` gained `createdAt` too. `outbox.ts` stays at `1` a third time: `item/added` deliberately
 * carries no timestamp, so a queued v1 op is still exactly what the reducer expects.
 *
 * **`5` since items stopped riding along with `fetchLists`.** `List` gained `itemsLoaded`, and
 * unlike the two bumps above a missing one is not actively dangerous — `undefined` reads as
 * falsy everywhere it is checked, so it fails closed to "not loaded" rather than lying. Bumped
 * anyway, on the same convention as every other shape change here: a v4 blob left alone would
 * make a deeply-scrolled cached list look never-opened and pay for a redundant re-fetch from page
 * 1, which is cheap but still wrong, and the fix costs nothing but one more dropped blob.
 *
 * **`6` since lists are paged too (task 23).** `List` gained `joinedAt`, which a v5 blob rehydrates
 * as `undefined` — and `undefined !== null` reads as "stamped", so an optimistic-looking list would
 * be counted as a loaded one. The blob also gained the list cursors beside `lists`, so a cold start
 * seeds state with how far each stream of lists was paged and the first `hydrate` re-reads that
 * many. `outbox.ts` stays at `1`: `list/created` is unchanged, and the reducer mints `joinedAt: null`.
 *
 * **`7` since the list limits (task 23 step 2).** The blob gained `counts` — how many live lists the
 * account owns and is on, as the database last said — so a cold start with no signal still knows
 * whether to show the Create bar or the sentence that replaces it at a limit. Missing, it would read
 * as `undefined`, and `undefined >= 100` is `false`: the bar would come back at the limit until the
 * first fetch, quietly. `outbox.ts` stays at `1` once more: no queued action changed shape.
 *
 * **`8` since the bin is its own view (task 24 step 2).** The bin is paged newest deletion first now,
 * so its cursors — `cursors.bin`, and every list's `nextBin` — are `(deletedAt, id)` positions. A v7
 * blob holds `(createdAt, id)` ones, which the new read would take as a place in the wrong order and
 * page from there. `outbox.ts` stays at `1`: no queued action changed shape.
 *
 * **`9` since item notes (task 49).** `Item` gained `note`, which a v8 blob rehydrates as `undefined`
 * — and `undefined !== null` reads as "has a note", so a row would carry a note block with nothing
 * in it, and an editor opened on it would see a change that is not there. `outbox.ts` stays at `1`:
 * `item/setNote` is a new action, and every queued v1 op still replays as it was.
 */
export const VERSION = 9;
