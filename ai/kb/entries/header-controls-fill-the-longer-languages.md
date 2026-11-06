---
id: header-controls-fill-the-longer-languages
title: Lists' and List detail's headers have no room for another control in the longer languages — the chat entry point floats for that reason
type: constraint
status: current
tags: [ui, layout, header, languages, chat]
sources: [ai/tasks/28-invitations/implementation-log-step-2.md, ai/tasks/29-languages/implementation-log-step-5.md, ai/tasks/36-ai-chat/description-step-1.md, ai/tasks/36-ai-chat/description-step-2.md, ai/tasks/36-ai-chat/implementation-log-step-2.md]
last_verified: 2026-11-06
verify: grep -q 'fits about 10 characters (9 in Cyrillic)' src/screens/ListsScreen/index.tsx && grep -q 'together about 19 characters (16 in Cyrillic)' src/screens/ListDetailScreen/index.tsx
related: [list-headers-are-pinned-and-opaque, lingui-message-conventions, phone-is-the-product]
indexed: false
---

**Do not add a control to Lists' or List detail's header row without redoing the fit in every
language.** Both are already full.

- **Lists' title row** is `My Lists` beside three round 36 pt buttons, 12 pt apart. The gap after
  the title is 67.6 pt at 390 wide, 79.6 at 402, 52.6 at 375 (step 28-2, "The header fits"). A
  fourth button takes 48 pt: 19.6 / 31.6 / 4.6 pt left even in English. The 10–11-letter
  translations of `My Lists` (es, fr, fi, hr, nb, pl, sv, be; `src/locales/*/messages.po`) would run
  into the buttons. The title's Lingui comment already says "fits about 10 characters (9 in Cyrillic)".
- **List detail's header** (Back, mode button, Rename, Share) already had Rename + Share pushing
  Share off screen in pl, be, ru, uk and bg (task 29 step 5); the joint limit in their comments is
  "together about 19 characters (16 in Cyrillic)", and the current Polish pair is 20. Another 48 pt
  overflows in pl, ru, es, hu and others even at 390.

**Consequence:** task 36's chat entry point is a floating button, the same on all six signed-in
screens (the owner's pick, 2026-10-28), not a header control. The same applies to any later control
on these two screens: float it, or shorten the labels, and check the longer languages on web at 390
([languages-are-checked-on-web](languages-are-checked-on-web.md)).
