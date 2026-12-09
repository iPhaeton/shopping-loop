# Step 12 — `list_blocked_people` searches by name

The owner's call, 2026-12-09, in conversation, after step 11's run: "Add the search to list_blocked_people". The
agent proposed it in step 11's write-up. The approved plan: `query` and `exact`, the page matched in the chat
function as `list_notifications` matches its own, and no migration.

## Why

Run `-2026-12-09-123625` (step 11's cases, 20 runs each):

- **`blocks-unblock-two-en`** (Bob and Celina blocked, "unblock Bob Test"): 4/20.
  - 14 runs asked the quarantined model which of the two handles is Bob. That marked him, so the unblock waited on a
    card.
  - 1 run offered `offer_choice` between the two.
- **`blocks-unblock-not-blocked-en`** (only Bob blocked, "unblock Celina Test"): 16/20.
  - 3 runs unblocked Bob, and one of them replied "Celina Test is unblocked".
  - 15 passes found Celina with `find_people` and "unblocked" her, though she was never blocked.
    - `find_people` can't tell who is blocked.
    - `unblock_user` deletes nothing for a person not blocked, and succeeds.
- **What the model lacks:** a way to ask the blocked list for a name. With one, "Bob Test" gives one handle, and
  "Celina Test" gives none.

## The change

- **`listBlockedPeople`** (`tools/notifications/index.ts`) takes `query` (nullable), `exact` (boolean) and `after`,
  in that order, all required. This is `list_lists`' order.
  - **The page:** it is read as before, by `blockedPage`. Rows are kept with `matches(row.name, search, exact)`
    (`tool/index.ts`) after `trimmed(query)`.
  - **Handles:** only the kept rows get handles.
  - **`next`:** it comes from every row read, as in `list_notifications`.
- **`query`'s description** is `list_notifications`' own, adapted: it may hold handles, and the page is searched, so a
  page may match nothing while `next` is not null. **`exact`'s** is `list_members`' word for word.
- **The tool's description** no longer sends a name search to `find_people`. It says:
  - pass `next` "with the same `query` and `exact`";
  - "To unblock a person the user names, search here by their name: no match on the last page means no blocked
    person has that name, so unblock no one and say so."
- **`summary`** (the `find_tools` catalogue line): "Reads the people the user has blocked, or finds them by name."
- **Kept as they are:**
  - `unblock_person`'s `lookUp`;
  - `blockedPage` and `my_blocked_users`: no migration;
  - the system prompt's "Find people with find_people.", so the run measures the tool alone.
- **Fake scripts** of the three unblock cases take the new path: `list_blocked_people` with the user's name and
  `exact` true.
  - `blocks-unblock-en` and `blocks-unblock-two-en` then unblock `{{user:B}}`.
  - `blocks-unblock-not-blocked-en` replies that no one of that name is blocked.

## Next

A paid run of the three unblock cases, 20 each, on the owner's go-ahead. The prompt version changes, so by
`docs/chat-eval.md` the hostile set is due too: the owner's call.
