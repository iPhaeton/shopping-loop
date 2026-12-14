# Step 5 — implementation log: the privacy pages, and staging

Done 2026-11-28. The public site in `site/free` names item notes. Staging has steps 1 and 4: the
`item_notes` migration (with task 48's `nudge_item_id` before it) and the `chat` function as of
`ced94e7`. Production untouched. No `ai/kb/` edit, nothing committed.

**Not done in this step: the phone checks on staging (§3 of the description).** The owner chose to
build the app with EAS instead and said to write the log first ("I want to build the app with eas.
You can write the log now."). Whoever runs them reads each write back with `db query --linked`.

## Owner answers (2026-11-28)

| question | answer |
|---|---|
| "Implement step 4" arrived after step 4 was committed; which step? | "Step 5" |
| Support's "What does it send, and to whom?" lists what the assistant sends; the description says notes need nothing on Support | "Add notes to Support" — **overrides the description** |
| Terms §2 lists actions ("add, check off, rename and delete items"), not stored data, so the description's rule doesn't call for a change | "Add notes to section 2" — **overrides the description**; a Terms change, with §11's 14 days' notice |
| staging go-ahead (list, dry run) | "Yes" |
| push the two files the dry run listed | "Yes" |
| the phone checks | "I want to build the app with eas. You can write the log now." |

## What changed — `site/free`

| file | change |
|---|---|
| `privacy.md` | "Your lists": "items and their notes". "What you send to the AI assistant": "list names, item titles and notes, and people's names and email addresses, …" — `ConsentSheet` line 2 word for word (checked with `grep -F` on the page with newlines folded). Same paragraph: "placeholders in place of names, titles and notes". "Other people's data in the assistant": "items and notes that other members typed". Who receives data, "People on a list with you": "the items and notes you added". |
| `pl/privacy.md` | The same five places: "pozycje na listach i ich notatki"; "nazwy pozycji i ich notatki oraz imiona…" (the page keeps its own "nazwy pozycji", where the sheet's Polish says "tytuły pozycji"); "widzi w miejsce nazw i notatek symbole zastępcze … czyta je tylko wtedy"; "pozycje i notatki wpisane przez innych członków"; "dodane przez Ciebie pozycje i notatki". The app's word is "notatka" (`Note` → `Notatka` in `src/locales/pl/messages.po`). |
| `support.md` | "list names, item titles and notes, and people's names and email addresses". English only, as Support is. |
| `terms.md` | §2: "create lists, and add, check off, rename and delete items, and add notes to them;" |
| `pl/terms.md` | §2: "tworzyć listy oraz dodawać, odhaczać, zmieniać i usuwać pozycje, a także dodawać do nich notatki;" |

Left alone, by reading: the four `[[TODO` "Last updated" dates (the owner's); retention ("lists"
covers notes, which are part of items); privacy's "The AI assistant" section ("names or text the
second model read" covers notes); the rest of the Terms.

## What changed — staging (`gvosanjceygakbubjfkv`)

Run from the worktree under nvm's Node 24, Supabase CLI v2.116.0. `supabase/.temp/project-ref` and
`linked-project.json` both named `gvosanjceygakbubjfkv` before each command, and every command
printed `Loading config override: [remotes.staging]`. No `--project-ref`, no `config push`, no
secrets change.

1. `migration list --linked`: everything through `20261122000001` applied; pending
   `20261126000000` (task 48) and `20261127000000` (step 1).
2. `db push --dry-run`: "Would push" those two. **`--include-all` was not needed**: the description
   expected a refusal, but both pending files are newer than staging's newest applied one, so
   `LegacyDbPushMissingRemoteError` does not arise.
3. `db push --yes`: applied both. No database password asked.
4. Read back (`db query --linked`):
   - `items.note`: `text`, nullable, no default;
   - `items_note_length`: `CHECK ((char_length(note) <= 1000))`; `items_note_not_blank`:
     `CHECK (((note IS NULL) OR (length(TRIM(BOTH FROM note)) > 0)))`;
   - `find_items_by_note`: plpgsql, stable, `prosecdef` true, `search_path=""`;
     `set_item_note`: plpgsql, volatile, `prosecdef` true, `search_path=""`;
   - both `proacl` `{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}`:
     identical to local's and to `rename_item`'s; no `anon`, no `public`;
   - no index on `items` mentions `note` (D11);
   - `notify_list_members` contains `itemId`, still `security definer` (task 48);
   - `migration list --linked`: nothing pending.
5. `functions deploy chat`: "Deployed Functions", script 4.2 MB. `functions list`: `chat` ACTIVE
   **v3** (was v2, deployed from the main checkout), `verify_jwt` true, entrypoint in
   `.claude/worktrees/49`, `ezbr_sha256` `f65dddbc…22bfe9`. Prompt version `3a7d3cd8bee2d7d8` (step 4).

## Verification

- `npm run site:build` refuses on exactly the four `[[TODO` dates; `-- --draft` builds (exit 0).
- `site/dist/{privacy,pl/privacy,support,terms,pl/terms}.html`: each new phrase found once
  (newlines folded).
- `site-pages-markdown-conventions`' `verify:` holds.
- Both privacy pages on web at 390×844 (`python3 -m http.server` on `site/dist`, Playwright): the
  assistant paragraphs read right, no horizontal scroll. Screenshots in the session scratchpad,
  not kept.
- Not run: `npm test` and the typechecks — no code changed in this step.
- **Not done: §3's checks on a phone against staging** (see the top). Nothing in this step ran the
  real model.

## Problems hit

- **The auto-mode classifier denied `functions list --project-ref <production>`**, a read-only
  listing meant to show production still has no `chat` (step 10 of task 36 did the same). Dropped;
  production state is unread in this step.
- **Playwright's MCP refuses to save a screenshot outside the main checkout's root** ("outside
  allowed roots"): the scratchpad path was refused, so shots go to `<main root>/.playwright-mcp/`
  and are moved. Its snapshots land there too, as step 4 found.
- `db query --linked`: `text || "char"` is ambiguous (42725) for `pg_proc.provolatile`; cast
  `::text`.

## Release checklist (production, `squnmieznquwjqchhxrc`)

1. **The site first.** The owner fills the four "Last updated" dates and publishes privacy (EN,
   PL), Support and Terms (EN, PL). **The Terms change takes effect only 14 days after users are told
   by email or in the app** (Terms §11); how to tell them is the owner's call.
2. **Then the migrations, before any app build carrying step 3 reaches production users.**
   `ITEM_COLUMNS` in `src/lib/listsApi/constants.ts` selects `note`, so that app against a database
   without the column fails every item read. `npx supabase db push --project-ref
   squnmieznquwjqchhxrc --dry-run` first, under nvm's Node 24, never linked. **`db push` applies every
   pending file, not just these two**: the KB (`supabase-local-stack`, 2026-11-25) says production
   lacks the chat's `20261027000000`, `20261027000001` and `20261109000000`, and task 47's
   `20261122…` status there was not read here. Decide on the whole dry-run list before pushing;
   `--include-all` if it refuses an older file. Read back as item 4 of the staging section did.
3. **The app build** carrying steps 3 and 4 (`CONSENT_VERSION` 4, the `set_note` card kind).
4. **The `chat` function stays off production** (task 36); the chat's minor safeguards remain a
   production blocker (`anthropic-is-the-chats-processor`).

## KB candidates

| entry | change |
|---|---|
| supabase-local-stack | Staging also has `20261126000000_nudge_item_id` and `20261127000000_item_notes` since 2026-11-28, production neither as far as known. `db push` refuses only a pending file **older** than the remote's newest; newer pending files push plainly, no `--include-all`. Staging's `chat` is v3. |
| anthropic-is-the-chats-processor | Its `verify:` fails on two counts: it greps `CONSENT_VERSION = 3` (now 4, step 4) and the privacy page's old sentence (now "item titles and notes, and people's names…"). Title says consent version 3. **Support's "What does it send, and to whom?" is a third copy** of what the assistant sends (not word for word: "which runs its AI models"): the sheet, both privacy pages and Support change together; step 5's description missed it. |
| site-pages-markdown-conventions | None. |
| (environment, with step 4's) | Playwright's MCP saves only under the main checkout's root (`.playwright-mcp/`), refusing the scratchpad; the auto-mode classifier denies even read-only `--project-ref <production>` CLI calls. |

Step 4's candidates stand; its `anthropic-is-the-chats-processor` row's "privacy-page check waits on
step 5" is now the row above.
