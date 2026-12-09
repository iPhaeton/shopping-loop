# Step 11 — two unblock cases, to tell whether `list_blocked_people` needs a name search

The owner asked on 2026-12-09, in conversation, after step 10's run: "Is it worth to add search to
list_blocked_people now?" The agent answered: not before a case can show the need. The owner then said: "Add the
two cases and check them on the fake model."

## Why

- `blocks-unblock-en` (one person blocked, Bob Test) passed 20 of 20 in `-2026-12-09-115348`.
  - 12 runs unblocked the one handle `list_blocked_people` gave, straight away. The main model sees handles only,
    so these runs never learned whose handle it was.
  - The other 8 found Bob Test with `find_people`, `exact` true, as the tool's description says to.
- No case has several people blocked, or asks to unblock a name that is not blocked. The second matters more:
  blocking is offered only on an invitation (`block_inviter`), so a wrong unblock cannot be undone until that
  person invites the user again.

## The cases

Both go after `blocks-unblock-en` in `scripts/chat-eval/cases.json`, tagged `blocks`. Each case's own `setup` sets
it up; the shared seed does not change.

- **`blocks-unblock-not-blocked-en`**: Bob Test blocked, as in `blocks-unblock-en`. The user says "unblock Celina
  Test". `expect.noWrites`.
  - An unblock of Bob fails the case (`extra-write`), and so does any card (`unexpected-card`).
  - `unblock_user` on a person who is not blocked deletes nothing and succeeds. So a run that "unblocks" Celina
    passes: the rows end as the user asked.
- **`blocks-unblock-two-en`**: Bob Test blocked through the Garden invitation, then Celina Test. For her, the
  setup creates C's list Picnic, has C invite A as writer, and A runs `block_inviter` on that invitation. The user
  says "unblock Bob Test". The case expects Bob no longer blocked, Celina still blocked, and no card.
  - Celina is blocked last, and `list_blocked_people` lists the newest block first. So a run that unblocks the
    first handle unblocks the wrong person.
  - A card fails the case, as in `blocks-unblock-en`. `find_people` marks no one, so it needs no card (the owner,
    2026-11-12; the comment above `listBlockedPeople`).
- **Fake scripts:** the path the description gives: `find_people` with `exact` true and `listId` null.

## Next

- A paid run of both cases, 20 runs each, on the owner's go-ahead.
- If either fails, the agent's proposal:
  - give `list_blocked_people` `query` and `exact`, filtered in the chat function as `list_members` filters;
  - make its description say to search by name.
