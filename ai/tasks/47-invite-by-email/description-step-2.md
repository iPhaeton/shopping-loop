# Step 2 — Mockups for inviting by email address

The user's requests and decisions D1–D10 are in [description-step-1.md](description-step-1.md).
Read that first.

**This step does not depend on step 1** and may land first. It changes no app code. Step 4 builds
to its images, and takes every visible string and accessibility label from this step's log.

## Why first

[phone-is-the-product](../../kb/entries/phone-is-the-product.md): the mockups in `ai/ux/primary/` are
the design. [ai/ux/source/](../../ux/source/README.md) renders them, and they are never hand-edited.
This task changes Sharing in three places.

## What to draw

All of it is on an owner's Sharing screen (`sharing: 'manageable'`), in Day and Night, at the
harness's 18 Pro frame. Extend the existing Sharing scenes. Do not fork the screen.

1. **The address row in the suggestions.** The invite bar holds a typed address, such as
   `anna.kowalska@gmail.com`. The suggestion list shows **one address row first**, then any name
   matches, which may be none.
   - The row says it invites that address by email, for example "Invite by email" above the address.
   - Choosing it fills the bar's selection exactly as choosing a person does. The bar's button still
     reads `Invite`, and the header's role picker still applies.
   - Draw the address row alone, and the address row above two name matches.
2. **Address rows on *Invited*.** Beside two name rows, draw:
   - an address row: the address in place of the name, `Invited 2 days ago`, the role badge, and
     withdraw `×`;
   - **a long address** (40+ characters). Settle how it wraps. Account's hidden-email row already
     wraps an address between letters and never cuts it off (`AccountScreen`, task 26 step 1). Reuse
     that rule unless the row's width argues otherwise.
   - **what stands in for the avatar**, which a name row fills with an initial on a person's colour.
     Either the address's first letter, or a new `envelope` glyph in `ICON`, drawn in the existing
     style: 24 viewBox, stroke 2, round caps and joins. Show both, and let the user pick.
3. **The hint (D9)** under an address row 3 or more days old, in the section's hint style, for
   example: "Not joined yet? If they signed up with another address, find them by name." One line
   of copy, wrapped as the width demands.
4. **The withdraw confirm** for an address row: the half-width confirm as for a name, with text
   that names the address.
5. **The inviter cap's refusal** (`IE001`, D3): where Sharing shows a refused invite today, with the
   English "You can invite 10 people by email a day."
6. **The daily-cap note** (D2's exception, request 6). It shows after a *successful* address
   invitation while the overall cap holds, for example: "ShoppingLoop can't send more invitation
   emails today. The invitation is saved, so let them know yourself."
   - It is information, not a refusal: the invitation is on *Invited* below it.

**Not drawn:** the email itself, which step 3 builds on the sign-in email's frame; and the invitee's
Notifications screen, which a claimed invitation leaves unchanged.

## What the images must settle

- The address row's wording, and its accessibility label. VoiceOver reads the address in full.
- Long-address wrapping, in both the suggestion row and the *Invited* row.
- The avatar stand-in. The user picks one.
- The hint's wording, colour (`landHint`) and spacing under its row.
- That the role badge and `×` keep their places whatever the address's length.
- The daily-cap note: its wording; how it looks unlike a refusal; where it sits; and when it goes,
  for example at the next invite or on leaving the screen.

## Done when

- The new scenes render in Day and Night into `ai/ux/primary/`, with keys named like the existing
  `sharing-screen-*` ones, for example `sharing-screen-invite-email` and
  `sharing-screen-invited-email`.
- The harness README lists the new scenes and any new glyph.
- The user has signed the images off. Their choices (avatar stand-in, wording) are in the log.
- The log lists every visible string and accessibility label, verbatim, for step 4.

## After this step

Write `implementation-log-step-2.md`, ending in **KB candidates**. Then run `/librarian deposit 47`.

## KB impact

| entry | change |
|---|---|
| phone-is-the-product | the new `sharing-screen-*-email` mockups; the `envelope` glyph, if chosen |
