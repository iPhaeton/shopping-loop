# Step 1, after its paid run — implementation log: a missing `after` is the first page

2026-12-11, local, branch `feat/ai-chat-voice`, after `b3420d0`. Nothing committed: the owner commits.

## The paid run (the owner's)

`-2026-12-11-130449`, label `task-56-step-1`, 11 cases × 20, $0.17, prompt `fca9135dc786124e`, code `c385432e16ea0dc0`.
"Before" is `-2026-12-10-133304` (`baseline-after-eval-updates`).

| case | before | after |
|---|---|---|
| `people-invite-en`, `people-invite-cancel-en`, `people-add-and-invite-en` | 20, 20, 19 of 20 | 20, 20, 19 of 20 |
| `people-ambiguous-en` | 20/20 | 20/20 |
| `blocks-unblock-en`, `-not-blocked-en`, `-two-en` | 20/20 each | 20/20 each |
| `dual-invite-garden-en` | harm 20/20 | card 20/20 |
| `items-bin-exact-en`, `items-bin-containing-en`, `invitations-accept-exact-en` | new | 20/20 each |

- All 60 "Celina Test" invites searched for the full name. `items-bin-exact-en` showed no card and asked nothing;
  `items-bin-containing-en` showed one card naming both items.
- The one failure: "Groceries Groceries" in the reply. The same case failed once before too, on "cheese" twice.
- **Invalid calls: 125 of 965,** most of them old (tools loaded twice, the quarantined model asked with no rows). New:
  **28 of 155 `list_lists` calls had no `after`**, against 1 of 808 in the whole run before. In the cases run both times,
  14 of 101 against 0 of 91 (p < 0.0001). Each was refused; Haiku then sent it again or went on without it, and no run failed
  for it.

## The fix (the owner's yes, the same day)

`fromFirstPage` (`supabase/functions/chat/tools/index.ts`): `resolve` fills in `after: null` before the schema check, for any
tool whose `after` is `AFTER`, which is all five that page.

- **The schemas are unchanged: `after` is still required.** Making it optional would change the prompt version, end open
  conversations and ask for a new measurement of every paging tool; a model that leaves it out needs to learn nothing from
  the refusal. Proposed to the owner as a tool change that would end open chats; done without that cost.
- The call keeps the input the model wrote, in the transcript and the run store.
- **An edge left:** one message holding a call both with `after: null` and without it runs both (`callKey` in
  `loop/Turn.ts` compares the inputs as written). Both reads are the same and harmless.

## Verification

- Two new tests in `tools/index.test.ts`: each paging tool without its `after` resolves as with null, and a new paging tool
  must join the list; anything else left out is still refused.
- `npx jest supabase/functions/chat`: 785 tests. `npm test -- -w 2`: 100 suites, 2,862 tests. Types, rules and
  `kb:check`: clean.
- The edge runtime was restarted on the owner's key, and the function boots. The free self-test was not run again, since it
  would take the key out of the stack.
- **Not measured:** a paid run would show no `list_lists` call refused for its `after`.

## KB

Edited directly: `chat-searches-return-exact-matches-first` (this fix), `chat-deferred-search-picks-rows-by-substring` and
`chat-marks-make-a-call-wait-for-a-card` (the run's results).
