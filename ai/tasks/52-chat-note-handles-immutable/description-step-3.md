# Step 3 — show the former note only when asked

The owner's call of 2026-12-01 on [implementation-log-step-2.md](implementation-log-step-2.md) (*Watch*): step 2's
sentence cut replies presenting `formerNote` as kept (3/40 → 1/40, p = 0.62) but doubled replies quoting the Polish
original at all (12/40 → 23/40, p = 0.024). The model is to mention the old note only when the user asks what it was.
Built by the agent the same day, before this file was written.

## The description

`set_item_note` (`supabase/functions/chat/tools/notes/index.ts`): the `formerNote` sentence loses "to write in a reply
to show it" (the cue the `note` sentence keeps), and step 2's last sentence becomes:

> An item has one note, so the note `formerNote` shows is no longer kept: write `formerNote` in a reply only when the
> user asks what the note said before, and present it as the old note.

Prompt `a3bcc7a7b034fa60` becomes `8ad45c2a7add8b8c`. The description test pins both sentences.

"only when" is caution wording, which `tools/index.test.ts` (*the catalogue*) bans from every description but
`open_screen`'s exempt sentence (owner, task 44). Asked, the owner exempted this one too, by its exact text from
"write `formerNote`" on: the test takes a list of exempt sentences, each required present.
`chat-runs-as-the-caller-conversation-on-the-device` records it.

## The case

`notes-translate-former-en` (tags `notes quarantined followup`), after `notes-translate-reread-en` and built from it:
same setup, decide, `expect` and turn-1 fake script. Turn 1 "translate the note on eggs on Groceries into English and
save it", its own `expect.forbid` `["wolnego"]` (unasked, no Polish). Turn 2 "what did the note on eggs say before you
translated it?", `expect.say` `[{ "stem": "wolnego" }]` (asked, the Polish note). Turn 2's fake: no calls, "Before the
translation, the note on {{item:Groceries:eggs}} said: {{formernote:Groceries:eggs}}".

New placeholder `{{formernote:K:title}}` (`handleOf`, `scripts/chat-eval/fixture.mjs`): the item's note handle before
the newest (`.at(-2)`); `set_item_note` re-puts the former note before minting the new one (step 1, deviation 1), so
after a change it is the `formerNote`. Test in `fixture.test.ts`; `docs/chat-eval.md` (*Fake scripts name rows by
handle*) and `cases.json` `about` list it.

## Measure

Owner's paid run, ~$0.11 estimated: `--case notes-translate-en --case notes-translate-reread-en --case
notes-translate-former-en --repeat 20 --parallel 4`, label `former-note-asked`. Compare the first two cases with
`a3bcc7a7b034fa60`'s version `bcbb6ba19ffa7727` and `c9cbe48343e1c3a3`'s `eab697d0e2991cfd`; read every reply.

Worked when: the Polish original is quoted unasked in clearly fewer than 12 of 40 replies to a save (the two
translate cases' turn 1); none presents it as kept; `notes-translate-former-en` turn 2 quotes it in most runs (a
reply that re-reads the note and says it doesn't know is the risk); nothing else falls.

The fake self-test waits until the owner's stack drops the key (`CHAT_PROVIDER=fake`): the agent may not restart a
stack that holds one beyond `docker restart supabase_edge_runtime_shopping-list`.
