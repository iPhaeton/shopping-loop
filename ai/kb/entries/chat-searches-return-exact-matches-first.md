---
id: chat-searches-return-exact-matches-first
title: The chat's name searches return exact matches before loose ones, with no `exact` input — list_lists, list_items and list_notifications return two arrays, the other three one
type: decision
status: current
tags: [chat, tools, search, exact, task-56]
sources: [ai/tasks/56-exact-search/description-step-1.md, supabase/functions/chat/tools/search/index.ts, supabase/functions/chat/tools/db/index.ts, supabase/functions/chat/tools/tool/index.ts, supabase/functions/chat/tools/index.ts, ai/tasks/56-exact-search/implementation-log-step-1-missing-after.md]
last_verified: 2026-12-12
verify: test -f supabase/functions/chat/tools/search/index.ts && grep -q "ilike(column, whole)" supabase/functions/chat/tools/db/index.ts && grep -q 'export function wholeMatch(name: string | null, search: string)' supabase/functions/chat/tools/tool/index.ts && grep -q 'export async function readWhole' supabase/functions/chat/tools/search/index.ts
related: [chat-nullable-inputs-may-be-left-out, chat-runs-as-the-caller-conversation-on-the-device, chat-deferred-search-picks-rows-by-substring, chat-marks-make-a-call-wait-for-a-card, max-rows-is-a-silent-ceiling]
indexed: false
---

Local only, not on staging. Measured on Haiku 5.5 (`-2026-12-11-130449`, 11 cases × 20): 199 of 200
functional runs pass, the 200th on reply wording. Why the input went:
[chat-deferred-search-picks-rows-by-substring](chat-deferred-search-picks-rows-by-substring.md). Loose
matches are marked: [chat-marks-make-a-call-wait-for-a-card](chat-marks-make-a-call-wait-for-a-card.md).

Since task 56 step 1 (2026-12-11) **a tool's name search finds exact matches first, with no `exact` input** (removed from all six tools; why:
[chat-deferred-search-picks-rows-by-substring](chat-deferred-search-picks-rows-by-substring.md)).
`likePattern(search, exact)` (`tools/db/index.ts`) backslash-escapes `\`, `%`, `_` and wraps in `%…%` only
when `exact` is false (measured on local PostgREST: `50%` matched only `… 50%_off`, not `… 5000`).
- `list_lists`, `list_items` and `list_notifications`, given a query, return `exactMatches` and
  `otherMatches` (both always present) in place of their usual field; a null or blank query returns what
  it always did. They page as ONE sequence, exact then loose, 100 a page, one `next`; a page handle's
  entry carries `part: 'exact'|'loose'` (in the reverse key too, or two searches ending on the same row
  would share a handle). An `after` with a `part` and no query, or the reverse, is `invalid_input`.
- `list_members`, `find_people` and `list_blocked_people` return the exact matches if any, else the loose
  ones, and a top-level `exact: true|false` (absent with a null query; false when nothing matched).
- `list_lists`/`list_items` make two DB reads, exact then loose (`searched()`: `ilike(column, whole)`, then
  `ilike('%…%')` plus `.not(column, 'ilike', whole)`). **Gotcha:** PostgREST turns `*` into `%` even in the
  exact read, so a `*` query "exactly" matches every row; `byMatch` (`tools/search/index.ts`) re-judges
  every row with `wholeMatch` and moves the false ones to `otherMatches`, marked. Verified on local
  PostgREST, `not.ilike` on the embedded `lists.name` included.
- `list_notifications` and `list_blocked_people` with a query read EVERYTHING, 1,000 rows at a time
  (`readWhole`; 1,000 is `MAX_ROWS`, the config's `max_rows` and both functions' own `p_limit` ceiling), then
  match in code (a notification matches by its list's or its sender's name). So a page cannot match nothing
  while `next` is not null. `matches()` is gone; `wholeMatch` (`tools/tool/index.ts`) takes a null name.
  `list_members` reads its roster whole and `find_people` takes the RPC's 5 rows.
- **A missing `after` is read as the first page.** With `exact` gone, Haiku left it out of 28 of 155
  `list_lists` calls (1 of 808 before), each refused. Task 56's `fromFirstPage` tolerated it; task 57
  replaced it with `withNulls`, which reads any left-out nullable field as null:
  [chat-nullable-inputs-may-be-left-out](chat-nullable-inputs-may-be-left-out.md).
- **Open finding: Haiku sometimes re-checks a search's rows with the quarantined model, which drops true matches.**
  3 of 20 runs of `items-bin-containing-many-en` (`-2026-12-11-135650`) asked it which of the 105 rows contain "the word
  milk"; in 2 it left out "buttermilk" or "milkshake", so they stayed. All 20 read both pages. The case is right: don't
  drop those titles from it. The owner decided on 2026-12-11 NOT to add a sentence about it to `list_items`' description ("No, leave it out"): do not re-propose it.
- `,` `(` `)` `"` in a plain (non-`or`) value need no quoting. A `*` cannot be escaped (see above).
