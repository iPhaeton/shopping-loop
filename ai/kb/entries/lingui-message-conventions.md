---
id: lingui-message-conventions
title: Writing a Lingui message — never `t(plural())`, plural values as plain identifiers, `<Trans>` inside a `<Text>` and never around user-typed text, text as functions, comments the translator obeys
type: convention
status: current
tags: [i18n, lingui, ui, copy]
sources: [ai/tasks/37-coding-rules/implementation-log-step-6.md, ai/tasks/29-languages/implementation-log-step-1.md, ai/tasks/29-languages/implementation-log-step-2.md, ai/tasks/29-languages/implementation-log-step-4.md, ai/tasks/29-languages/implementation-log-step-5.md, 2674b0a, 868b797, 4286ff7, d7d66a4]
last_verified: 2026-11-24
verify: ! grep -rq --exclude-dir=locales 't(plural' src App.tsx && ! grep -rqE --exclude-dir=locales "import \{[^}]*\bplural\b[^}]*\} from '@lingui/react/macro'" src App.tsx && ! grep -q 'defaultComponent=' App.tsx && grep -q 'useLingui();' src/state/ThemeContext/index.tsx && grep -q 'useLingui();' src/navigation/RootNavigator/index.tsx && grep -q 'useLingui();' src/components/SortButtons/SortButton/index.tsx && grep -q "context: 'short'" src/components/RolePicker/index.tsx
related: [translation-workflow, server-messages-recognised-on-the-phone, queries-go-through-a11y-labels, languages-are-checked-on-web]
---

Every string the app shows goes through Lingui (`src/i18n/`, catalogs under `src/locales/`). The
macros accept several shapes that compile and look right in English but break in a translation.
How a message reaches a catalog and a translator: [translation-workflow](translation-workflow.md).

## The traps

- **Never `t(plural(…))`.** `plural()` from `@lingui/core/macro` is already a complete lookup
  (`i18n._({…})`). Wrapping it in `t` looks its *English result* up a second time.
- **`plural` comes from `@lingui/core/macro`, not `@lingui/react/macro`**, which does not export it.
  `SyncBanner` once imported it from the wrong one.
- **The plural's value must be a plain identifier.** `plural(list.count, …)` produces
  `{0, plural, …}`, which a translator cannot read. Write `const count = list.count;
  plural(count, …)` to get `{count, plural, …}`.
- **`<Trans>` always sits inside a `<Text>`.** `App.tsx`'s `I18nProvider` has no
  `defaultComponent`, deliberately: with `Text` as the default, every `<Trans>` would add a nested
  host `Text`.
- **A message carrying user-typed text renders through `t`, never `<Trans>`.** `<Trans>` runs
  `formatElements` over the translated string *after* it interpolates the values. A list or person
  named `a<b>c</b>` loses its tags, and `x<0/>` loses the `<0/>`. To bold a user's value inside a
  sentence, use a `msg` descriptor rendered with a runtime `<Trans {...d} />` and element values.
- **Text in a module constant never changes language.** Every module constant that held text is now
  a function, called at render. A component that renders a helper's output (`ThemeProvider`,
  `RootNavigator`, `SortButton`) must call `useLingui()` itself, or it will not re-render on a
  switch. Text already stored in state keeps its language until something replaces it.

## Shapes to reuse

| need | shape |
|---|---|
| a whole message per variant | a `switch` that returns `t(...)` for each case (`roleBadge`, `inviteAs`, `setRoleOf`, `roleLead`, `noticeFor`), never fragments glued together |
| a list read aloud | `spokenList(parts)` (`src/i18n/spokenList.ts`) |
| a count whose English does not change with it | a plural with `other` only. Translations still need their forms |
| bold user values in a sentence | a `msg` descriptor + runtime `<Trans {...d} />` |

- **Same English, same meaning → one message.** Use `context` only where the meaning differs.
- **`#` groups digits in `en`.** That is a known English change, at ≥ 1000 only.
- `RolePicker`'s small invite picker has its own `context: 'short'` role messages (about 6
  characters, period abbreviations allowed). Member rows keep the full words (about 9). English
  reads the same in both, so do not merge them.

## Comments are instructions

Translations come from a model, and **the model trusts a comment over the English**. One wrong
comment ("To Do Last: done items go last") produced 9 wrong pairs. Write each comment as an exact
description of what the control does.

- **Every message with a person's name repeats the same wording**: the name is shown as typed and
  never inflected, and the person's gender is unknown, so avoid a gendered past tense.
  `NotificationsScreen`'s messages are the model to copy.
- **A message on a tight control says how much fits**: "Fits about N characters (M in Cyrillic)",
  measured from the control's px room with the real fonts. The model obeys it. When a translation
  overflows, try a shorter translation first. Change the layout only after that fails.
  One owner exception (2026-11-24): the chat confirmation card's two buttons shrink an overflowing
  label (`PillButton`'s opt-in `fit`, floor `FIT_MIN_SCALE` 0.8), so no `--force` for those.
- **A comment edit needs only `npm run i18n:extract`.** The `msgid` is unchanged, so existing
  translations stay. They are not re-checked against the new comment, though: `--force` the ones
  that the old comment misled ([translation-workflow](translation-workflow.md)).

Server text that the client recognises and translates is a separate matter:
[server-messages-recognised-on-the-phone](server-messages-recognised-on-the-phone.md).
