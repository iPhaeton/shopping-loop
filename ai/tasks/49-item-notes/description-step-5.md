# Step 5 — The privacy pages, and staging

The user's requests and D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. This step needs steps 3 and 4.

## 1. The public site — `site/free`

By [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md), English
and Polish (`site/free/privacy.md`, `site/free/pl/privacy.md`) together:

- **"Your lists"** names notes: "list names, items **and their notes**, whether an item is done, …".
- **"What you send to the AI assistant"**: it also sends item notes, only when it must read them to
  answer you. Notes, like titles, may be what other members typed.
- Read Terms (`terms.md`, `pl/terms.md`) for any list of what users store. Change it only if it
  lists one. Support is English-only by design, and notes need nothing there.
- Leave the `[[TODO` dates alone (the owner's). `npm run site:build`, and check the two pages render.

A privacy change is published before its feature reaches production. The owner publishes the site,
not the agent.

## 2. Staging — the CLI's link

**Only on the owner's go-ahead in conversation**, and never production
([supabase-local-stack](../../kb/entries/supabase-local-stack.md)):

1. `npx supabase migration list --linked`. If task 48's migration is pending too, `db push` refuses
   files out of order. Push with `--include-all`, which applies the pending files in order.
2. Push step 1's migration. Read back the column, both checks, and the ACLs of `set_item_note` and
   `find_items_by_note` (`db dump --linked`). There is no index on `note` (D11).
3. Deploy the `chat` function with step 4's tools.

## 3. Verification on staging

On the owner's dev phone or a TestFlight build (`preview`, staging):

- set, fold, unfold, edit and clear a note;
- see a second member's note arrive;
- ask the assistant to read a note, to find an item by a word in its note across lists, and to set
  a note through its card.

Every run of the real model is paid: one launch per go-ahead.

## Out of this task

Production; translating any string past the owner's go-ahead; notes on the Lists screen; a note when
adding an item (D4); copying a note when the assistant copies an item; a database search of notes for the app, which searches on the phone (D8).

## The release checklist (end the log with it)

- the migration to production, `--project-ref squnmieznquwjqchhxrc`, after the privacy pages are
  live;
- the app build carrying step 3;
- the chat function stays off production (task 36).

## After this step

Write `implementation-log-step-5.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| supabase-local-stack | which migrations staging has, only if the entry names them |
| site-pages-markdown-conventions | none expected |
