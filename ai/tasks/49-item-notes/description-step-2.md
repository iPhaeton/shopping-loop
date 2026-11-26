# Step 2 — Mockups for item notes

The user's requests and D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first.

**This step does not depend on step 1** and may land first. It changes no app code. Step 3 builds
to its images, and takes every visible string and accessibility label from this step's log.

## Why first

[phone-is-the-product](../../kb/entries/phone-is-the-product.md): the mockups in `ai/ux/primary/` are
the design, rendered by the harness in `ai/ux/source/` (its `README.md`; `mock.js` holds `ItemRow`,
`AddBar`, `Keyboard` and `SCENES`) and never hand-edited. Notes change the list screen's rows, and
the row editor gains a second field.

## What to draw

Everything goes on the list screen (`ListDetailScreen`), in Day and Night, at the harness's 18 Pro
frame. Extend the existing `list-detail-screen` scenes with new keys. Do not fork the screen. Use
the item names of the existing scene (Groceries: Oat milk, Sourdough bread, Eggs, …).

1. **Notes at rest** (`list-detail-screen-notes`). On a writer's list:
   - a row with a one-line note ("Free range, 12");
   - a row whose note runs to exactly 2 lines, which has no unfold control;
   - a row with a longer note, folded at 2 lines with "…" and the unfold control;
   - a done row with a note: settle whether the note dims or strikes through with the title;
   - rows with no note, which keep today's height and layout exactly.

   Settle the note's type size, its colour (the band's `ink` at a lower emphasis, through tokens
   only, [theme-tokens-only](../../kb/entries/theme-tokens-only.md)), its indent (under the title,
   past the checkbox), and whether it runs under the pencil and bin buttons or stops short of them.
   AA contrast on every band, Day and Night, as `bandAt` keeps for the title.
2. **One note unfolded** (`list-detail-screen-notes-open`): the long note in full, 1,000 characters
   at worst (D2), with the control in its folded-back state. Draw a long one, about 600 characters,
   and settle how the row grows and where the control sits.
3. **The editor** (`list-detail-screen-note-editing`): the pencil's editor open on an item that has
   a note. The title field, the multi-line note field under it, holding the note, and Save. Draw it
   with the iOS `Keyboard` up. Also draw an empty note field with its placeholder
   (`-note-editing-empty`). Settle:
   - how tall the note field grows before it scrolls;
   - where Save sits;
   - how Cancel works today (the editor's `onCancel`) and whether that still holds;
   - that the row stays visible above the keyboard.
4. **A reader's list** (`list-detail-screen-notes-reader`): notes shown, folding still works, no
   pencil.
5. **The bin** (`list-detail-screen-bin-notes`): a binned row with a note, folded, with Restore. No
   editor.
6. **A search matching a note** (`list-detail-screen-search-note`, D8): one row matches by its title,
   one by its note alone and shows that note unfolded.

## What the images must settle

- The unfold control's look (a chevron in `ICON`, drawn in the existing style: 24 viewBox, stroke
  2, round caps and joins; or a word). The owner picks if there are two candidates.
- Every visible string, verbatim: the note field's placeholder, and the control's word if it has
  one.
- Every accessibility label and hint, verbatim. VoiceOver always reads the whole note. The note is a
  button with `expanded` state, and its hint says what a tap does in each state. Tapping the note
  never ticks the item: the note sits outside the checkbox's `Pressable`.
- That a row with no note is pixel-identical to today's.

## Done when

- The new scenes render in Day and Night into `ai/ux/primary/`, keyed as above.
- The harness README lists the new scenes, any new glyph, and any new `ItemRow` or `AddBar`
  parameter.
- The owner has signed the images off. Their choices are in the log.
- The log lists every visible string and accessibility label, verbatim, for step 3.

## After this step

Write `implementation-log-step-2.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| phone-is-the-product | the new `list-detail-screen-*note*` mockups; the unfold glyph, if one is added |
