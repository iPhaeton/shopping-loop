# Step 8 — implementation log: the public pages and the App Store privacy-label checklist

Spec: [description-step-8.md](description-step-8.md). Written 2026-11-24. Draft legal text: the five `site/free` pages
below. **Then, on request 4, one app change:** the consent sheet's line 2 and `CONSENT_VERSION` 3 (last section). That
is against the spec's "changing the app's string is step 7c's or step 9's, never this step's"; the owner asked. No
server or config change. Nothing committed, nothing uploaded to Cloudflare Pages. **The owner reviews the drafts and
decides what is published, and when** (review points below).

User requests and answers, verbatim, in order:

1. "Implement this step ai/tasks/36-ai-chat/description-step-8.md"
2. Asked in planning, after the look-ups, because item 5 conflicted (the spec: "If they conflict, stop and ask the
   owner"), and because item 6 contradicted the consent sheet:
   - minors (13+ app against Anthropic's under-18 rules): "Keep 13+, safeguards later";
   - where inference runs (`global` against the sheet's "in the USA"): "Describe 'global'".
3. The plan approved as written.
4. After the step's summary (which proposed "to Anthropic, a US company" and said it re-asks every account, version 3):
   "The consent sheet's "in the USA" is no longer accurate - fix it"

## Look-ups (all read 2026-11-24)

Quotes as fetched, by WebFetch unless noted. A page's own date is in brackets; "—" means it shows none.

| # | fact | quote | source |
|---|---|---|---|
| 1 | **Anthropic is a processor**, under a DPA that comes with the Commercial Terms: nothing to sign | DPA B.1: "With respect to Customer Personal Data, Customer is the controller and Anthropic is Customer's processor." Commercial Terms §C: data "will be processed in accordance with the Anthropic Data Processing Addendum … which is incorporated into these Terms by reference." The Terms take effect "on the earlier of the date that Customer first electronically consents … and the date that Customer first accesses the Services." No controller role is claimed for any purpose (trust and safety, billing) | [commercial-terms](https://www.anthropic.com/legal/commercial-terms) [eff. 2025-06-17]; [data-processing-addendum](https://www.anthropic.com/legal/data-processing-addendum) [eff. 2025-02-24] |
| 1a | **The contracting entity** | "Anthropic Ireland, Limited if Customer resides in the European Economic Area ("EEA"), Switzerland or UK, and Anthropic, PBC if Customer resides anywhere else." | commercial-terms |
| 2 | **Transfer safeguard: SCCs, and Anthropic is not on the DPF list** | DPA A.8: SCCs "Module Two (controller to processor) or Module Three (processor to processor)"; I.1: "incorporated by reference and will be deemed to have been executed by the parties"; Clause 17 law "the Republic of Ireland". UK Addendum (Schedule 3 B) and Swiss Addendum (C). DPF not mentioned in the DPA, the Terms or Anthropic's privacy policy §5 ("We rely on standard contractual clauses"). **DPF list:** a search for "Anthropic" in the list's own search box answered "Query returned no results.", under the default filter and under ALL. A control search for "Microsoft" found Microsoft Corporation, EU-U.S. DPF "Active", "1 of 1 participants (filtered from total of 3709 participants)". Read through Playwright, since WebFetch gets only an empty JavaScript shell there | data-processing-addendum; [dataprivacyframework.gov/list](https://www.dataprivacyframework.gov/list) [—]; [anthropic.com/legal/privacy](https://www.anthropic.com/legal/privacy) [eff. 2026-09-10] |
| 3 | **Retention of API inputs and outputs** | "For Anthropic API users, we automatically delete inputs and outputs on our backend within 30 days of receipt or generation, except:" a service with longer retention under the customer's control (Files API); a zero data retention agreement; "If we need to retain them for longer to enforce our Usage Policy (UP)"; "In compliance with the law". If flagged: "We retain inputs and outputs for up to 2 years" and "trust and safety classification scores for up to 7 years". Feedback: 5 years (the app sends none; it has no feedback path) | [privacy.claude.com 7996866](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) [2026-07-01] (old privacy.anthropic.com URL 301s here) |
| 4 | **No training by default** | "By default, we will not use your inputs or outputs from our commercial products (e.g. Claude for Work, Anthropic API, Claude Gov, etc.) to train our models." Exceptions: explicit feedback, or opting in. Commercial Terms §B: "Anthropic may not train models on Customer Content from Services." | [privacy.claude.com 7996868](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training) [2026-08-18] |
| 5 | **Minors** | AUP: "We define a minor or child to be any individual under the age of 18 years old, regardless of jurisdiction." Organisations "providing minors with the ability to directly interact with products that incorporate our API(s)" "must comply with the additional guidelines outlined in our Support article". The article lists: "Age verification systems to ensure only intended users can access the product"; "Content moderation and filtering to block inappropriate or harmful content"; "Monitoring and reporting mechanisms to identify and address potential issues"; "Educational resources and guidance for minors on safe and responsible use of the product"; a child-safety system prompt Anthropic "may provide", "which organizations serving minors should implement"; compliance with laws such as COPPA, which "should be clearly stated on the organization's website or similar public-facing documentation"; "Organizations must disclose to their users that they are interacting with an AI system rather than a human." Anthropic "will periodically audit". No minimum age is set. The Commercial Terms say nothing about minors | [aup](https://www.anthropic.com/legal/aup) [eff. 2026-11-12]; [support.claude.com 9307344](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) [2026-03-16] |
| 6 | **Where inference runs** | "Inference geo: Only `"us"` and `"global"` are available." `global`: "Default. Inference may run in any available geography for optimal performance and availability." "Workspace geo: Controls where data is stored at rest …"; "Currently, `"us"` is the only available workspace geo." `us` inference "is priced at 1.1x the standard rate". `claude-haiku-5-5` is among the supported models. **`supabase/functions/chat` sets no `inference_geo`** (grep), so the chat runs on `global` unless the workspace's `default_inference_geo` says otherwise | [data-residency](https://platform.claude.com/docs/en/build-with-claude/data-residency) [—] |
| 7 | **GDPR Art. 8(1)** (for review point 1) | PL, official: "zgodne z prawem jest przetwarzanie danych osobowych dziecka, które ukończyło 16 lat. Jeżeli dziecko nie ukończyło 16 lat, takie przetwarzanie jest zgodne z prawem wyłącznie w przypadkach, gdy zgodę wyraziła lub zaaprobowała ją osoba sprawująca władzę rodzicielską lub opiekę nad dzieckiem … Państwa członkowskie mogą przewidzieć w swoim prawie niższą granicę wiekową, która musi wynosić co najmniej 13 lat." (Playwright; WebFetch got an empty 202). EN: "lawful where the child is at least 16 years old"; "Member States may provide by law for a lower age … not below 13 years." | [EUR-Lex PL](https://eur-lex.europa.eu/legal-content/PL/TXT/HTML/?uri=CELEX:32016R0679); [gdpr-info.eu/art-8-gdpr](https://gdpr-info.eu/art-8-gdpr/) (EUR-Lex EN failed) |
| 7a | **Poland kept 16** | Web search only: a draft act's 13 was dropped, and the 2018 act sets no age, so 16 applies. **No statement from UODO found**: uodo.gov.pl failed TLS for WebFetch | [Bird & Bird, Poland](https://childreninthedigitalworld.twobirds.com/home/poland); [Lex Mundi, Poland](https://www.lexmundi.com/guides/data-privacy-guide/jurisdictions/europe/poland/) |

Not on the pages, and not recipients: **Mistral and Scaleway.** Step 4's open-weight hosts saw only fixture data, in
the owner's local evals. They join the pages before any decision moves real users to one (spec).

## The app facts the pages state, checked in the code

| claim | where |
|---|---|
| the usage counter keeps 90 days and goes with the account | `purge_ai_usage(p_older_than interval default interval '90 days')`, nightly `45 3 * * *` (`supabase/migrations/20261027000000_ai_usage.sql`, `…000001_purge_ai_usage_schedule.sql`); `ai_usage.user_id … references auth.users on delete cascade` |
| the counter's columns: turns, calls, input/output/cache tokens, cost; no text | the same migration |
| no conversation on the server | `chat-runs-as-the-caller-conversation-on-the-device` (KB); cloud logs carry no user id (`chat/index.ts:144` adds `user=` only when local) and no text |
| memory only on the device; gone on close, sign-out, New chat, turning it off | nothing in `src/state/ChatContext/` or `src/screens/ChatScreen/` touches AsyncStorage, SecureStore or web storage (grep); `AssistantCard`'s note: "Turning it off clears the chat" |
| the consent record | `user_metadata.ai_chat_consent { version: CONSENT_VERSION (2), at }`, `null` when turned off (`src/state/ChatContext/index.tsx:522`, `:532`; `constants.ts:9`) |
| turning it on or off writes a sign-in history record | local `psql`: the eval accounts' consent `at` times match `user_modified` rows in `auth.audit_log_entries` (by `payload->>'actor_id'`) 0.03–0.07 s later |
| the daily limit resets at midnight UTC, shown in local time | `CHAT_DAILY_LIMIT_USD` default 0.25 (`chat/protocol/index.ts:66`); "today" is the database's `current_date`, in UTC (KB); the app's notice "You've used today's assistant allowance. It resets at {time}." with `resetTime(locale)` (`src/lib/serverMessages/constants.ts`) |
| what goes with every message besides the text | the context block, `contextMessage()` (`chat/prompt/index.ts`): now, time zone, app language, screen, the open list's handle and role, theme, list sort, item sort; plus the transcript, which the app sends back each request |
| names reach the model only through the second model | `chat-model-sees-handles-never-text-or-ids`, `chat-quarantined-model-reads-typed-text-the-main-model-never-sees` (KB) |
| it asks first: six actions always, and changes resting on what the second model read | `chat/tools/index.ts:36–39`; `chat-marks-make-a-call-wait-for-a-card` (KB). The pages give the first group's examples and describe the second as "a change that rests on names or text the second model read" |
| it can't change the name, sign out or delete the account | `chat/tools/index.ts:33–35` |
| Anthropic gets no user identifier | no `metadata`/`user_id` in `chat/adapters/anthropic.ts` or `anthropicMessages/index.ts` (grep) |
| the age limit | App Store rating 13+ (commit `2da0625`, "Update age rating to 13+", 2026-11-09); `site/free` privacy "under 13", terms "at least 13" |

**The spec's "not meant for children under 16"** is `site/payed`'s line, a second page set that isn't published. The
live pages and the store say 13. `site/payed` was left untouched.

## Decisions

Item 5 was decided by the owner ("Keep 13+, safeguards later"), and item 6 too ("Describe 'global'"). The rest are mine:

- **The pages state the per-turn context** (time, time zone, language, screen, role, theme, sorts, and the conversation
  so far). The spec's "always: your messages" leaves them out. They are always sent, so the page says so. It doesn't
  contradict the sheet, which doesn't say "only".
- **The consent record's legal basis is Art. 6(1)(c) with Art. 7(1)**: the controller must be able to show consent.
  The spec named none.
- **Where things sit:**
  - the AI notes are a section of their own, "The AI assistant" / "Asystent AI", between Your rights and Children, in
    the spec's order;
  - the terms clause is a paragraph in §2, so no section is renumbered and Support's `/terms#6-reporting-illegal-content`
    still resolves;
  - the FAQ goes after "Does it work offline?".
- **Anthropic is named as a brand**, as Supabase and Resend are. Anthropic Ireland, Limited is left out (review point 6).
- **The Polish text avoids gendered past forms**, as the existing PL pages do ("samodzielnie", "wyrażono zgodę").

## What changed

| file | change |
|---|---|
| `site/free/privacy.md` | **What we collect:** after "Invitations by email address", four entries:<ul><li>**What you send to the AI assistant** (the sheet's two sentences without ", in the USA"; the context; the two models);</li><li>**Other people's data in the assistant**, then "We keep no conversation", then one `Legal basis:` paragraph: 6(1)(a) for your own data, 6(1)(f) for others';</li><li>**Your choice about the assistant** (6(1)(c)+7(1));</li><li>**The assistant's usage counter** (6(1)(f)).</li></ul>**Sign-in history:** "or turning the AI assistant on or off".<br>**Who can see:** list co-members' use of the assistant; Anthropic among the processors, no training.<br>**Transfers:** Anthropic a US company; stores in the USA, "its models may run in other countries too, wherever Anthropic has capacity"; not DPF-certified, SCCs.<br>**How long:** conversations not kept; the choice until off or account deletion; the counter 90 days; Anthropic 30 days, 2 years if flagged, scores 7 years, longer by law. Account deletion removes the choice and the counter, and Anthropic's copies keep their own period.<br>**Device:** memory only.<br>**Rights:** "withdraw your consent" (Art. 7(3)).<br>**New `## The AI assistant`:** an AI that can be wrong; acts only as you could; asks first; daily limit at midnight UTC; no training.<br>**Children:** "The same age limit applies to the AI assistant. If you are under 16, ask a parent or guardian before you turn on the assistant." |
| `site/free/pl/privacy.md` | The same, in Polish. Section `## Asystent AI` (id `asystent-ai`). |
| `site/free/terms.md` | §2: a bullet ("if you turn it on, ask the AI assistant to do these things for you, in your own words"), and a **"The AI assistant."** paragraph: as is; can be wrong or misunderstand; your permissions; confirms some changes first; you're responsible for what you confirm and ask; daily limit at midnight UTC; link to `/privacy#what-we-collect-and-why`. |
| `site/free/pl/terms.md` | The same; link to `/pl/privacy#jakie-dane-zbieramy-i-po-co`. |
| `site/free/support.md` | Five `###` questions: what it is and can do; what it sends and to whom (link to the privacy section); how to turn it off; why it stopped answering (the limit and its UTC reset, and New chat for a long or outdated chat); how to undo (Show deleted and restore, ask it, confirm-first). |

"Last updated" stays `[[TODO` on all four legal pages (already so since task 47 step 5).

## The consent sheet against the privacy page

The privacy page carries the sheet's line 2 word for word (whitespace-normalised `grep -F`), **minus ", in the USA"**.
The Account card's note ("Your messages go to Anthropic. So do list names, item titles, people's names and email
addresses, when the assistant must read them to answer.") names no place and agrees as it stands.

**The app's string should change, not the page.** The owner chose "Describe 'global'", so "in the USA" over-claims
while inference is `global`. Proposed line 2:

> It always sends your messages to Anthropic, a US company. It also sends list names, item titles, and people's names
> and email addresses, including what other members typed, but only when it must read them to answer you.

Changing it bumps `CONSENT_VERSION` to 3, per its own comment, and every account is asked again. Do it **before step
9 translates the catalog**, or the line is paid for twice. Either step 9 or a small step before it, never this one.

## Review points for the owner

1. **Art. 8 GDPR for 13–15-year-olds.** The assistant's basis for the user's own data is consent (6(1)(a)). In Poland a
   child under 16 can't give that consent alone (look-up 7, 7a). The drafted Children line asks under-16s to ask a
   parent or guardian first. That is a request, not a check, and Art. 8(2) expects "reasonable efforts" to verify it.
   The alternatives are a different basis for minors, or a minimum age of 16 for the assistant. The owner's call.
2. **The legal bases:** 6(1)(a) for your own data, 6(1)(f) for other people's (the spec's), 6(1)(c)+7(1) for the
   consent record (mine), and 6(1)(f) for the counter.
3. **The terms clause is legal text**, not a description. In particular, "provided as is" sits beside §10, which keeps
   every liability the law doesn't allow to be limited. The EU consumer-law reading is the owner's.
4. **The consent sheet's "in the USA"** should change (above). **Done on request 4** (last section).
5. **Anthropic's minors safeguards block production** (the owner: "Keep 13+, safeguards later"). Before the chat reaches
   users under 18 in production, a task must deliver:
   - Anthropic's child-safety system prompt;
   - content filtering and monitoring/reporting;
   - age verification, or a reasoned answer to it;
   - guidance for minors;
   - **a public statement of compliance with child-privacy law, on these pages.**

   The pages claim none of these today. The AI disclosure exists (the consent sheet's first line, the prompt's rule 1).
6. **The contracting entity:** if the Console account's billing address is in Poland, the processor is Anthropic
   Ireland, Limited (look-up 1a). The pages say "Anthropic". The owner confirms the account's country and whether to
   name the entity.
7. **Publishing coupling.** `site/free` now describes the assistant, so the next site upload, for any reason, publishes
   it, though the chat is local only (staging from step 10, production later, D8). TestFlight staging testers will use
   the assistant under the live pages, so step 10 needs these pages live, or a note to testers.
8. **Notice before effect.** The terms promise 14 days' notice of a change (§11), and the privacy policy promises notice
   in the app or by email before a change that matters takes effect.
9. **App Review 5.1.2(i)**, as extracted (not verbatim, below): "Data collected from apps may only be shared with third
   parties to improve the app or serve advertising". Sending messages to a processor to provide the feature the user
   asked for is the usual reading. The owner decides whether App Review notes should say so.
10. The four "Last updated" `[[TODO`s are the owner's.

## App Store privacy-label checklist (for the production task; nothing changed in App Store Connect)

Sources, read 2026-11-24:
- [App privacy details](https://developer.apple.com/app-store/app-privacy-details/) [—];
- [Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)
  [—], read through Playwright for the verbatim lines below;
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) [2026-10-16].

The 5.1.2(i) quote is a model extract, not checked character for character.

Apple's tests:
- **"Collect"** means "transmitting data off the device in a way that allows you and/or your third-party partners to
  access it for a period longer than what is necessary to service the transmitted request in real time". Anthropic
  keeps API data up to 30 days, so **the assistant's data counts as collected**, although the server keeps none.
- **Free text maps to "Other User Content"**: "Mark 'Other User Content' to represent generic free form text fields".

The label as planned for release (`ai/suggestions/app-store-release.md` phase 6): email address, name, other user
content, user ID, purchase history. All linked, no tracking, app functionality. The owner checks what the live label
says.

| data the chat adds | Apple's type (category) | linked | tracking | purpose | note |
|---|---|---|---|---|---|
| the user's messages | **Other User Content** (User Content) | yes | no | App Functionality | free text, not "Emails or Text Messages" (that is email or message content) |
| list names and item titles | **Other User Content** | yes | no | App Functionality | already declared for sync; the purpose is unchanged |
| other people's names | **Name** (Contact Info) | yes | no | App Functionality | already declared, since every account's display name is collected. **Not "Contacts"**: Apple's "Contacts" is "a list of contacts in the user's phone, address book, or social graph", and the app reads no address book. Whether list co-membership is a "social graph" is the owner's reading |
| email addresses, the user's and other people's | **Email Address** (Contact Info) | yes | no | App Functionality | already declared |
| the usage counter | **Product Interaction** (Usage Data) | yes | no | App Functionality | per account and day; enforces the limit. Not Analytics |
| the consent record | none new | — | — | — | account metadata, behind Email Address and User ID |

- **The third party: Anthropic.** The label has no field naming recipients. Anthropic is named on the consent sheet, on
  Account's AI assistant card and in the privacy policy.
- **5.1.2(i):** "You must clearly disclose where personal data will be shared with third parties, including with
  third-party AI, and obtain explicit permission before doing so." The disclosure and permission are the consent sheet
  (`src/components/ConsentSheet/index.tsx`). It shows over the Chat screen before the first message and over Account
  when the switch is turned on, and only its Turn on button enables the assistant. Withdrawal is Account's AI assistant
  card (`src/screens/AccountScreen/AssistantCard/index.tsx`). The server refuses without consent (`consent_required`).
- **Age-rating questionnaire:** no question names AI. Checked against the verbatim definitions:
  - "Unrestricted Web Access" ("Users can navigate to any webpage within the app or freely browse the web"): no, the
    assistant has no web tools (D3);
  - "Messaging and Chat" ("Users can directly communicate with one another through features within the app"): no, the
    assistant talks only to its user;
  - "User-Generated Content" ("broad distribution of content created by users"): unchanged;
  - "Dating and Relationships" ("persistent character, avatar, or conversational companion that engages the user in
    sexual or romantic exchanges, whether scripted or generated"): no, its scope rule keeps it to the app, shopping,
    cooking and the household;
  - "Health or Wellness Topics" ("calorie tracking, dieting advice, or exercise recommendations"): not a feature. A
    cooking answer could touch diet, but only infrequently, so the owner decides.

  **No answer changes.** The questionnaire itself is in App Store Connect, behind sign-in, so the owner re-reads it
  there.
- **Voice (task 46 step 4)** adds its own check: does speech recognition change any answer? Voice isn't built yet, as
  task 46 is at step 1, so it isn't covered here.

## Verification

- `npm run site:build` refused, as expected, on exactly the four "Last updated" `[[TODO`s.
  `npm run site:build -- --draft` built.
  - The link check passed for the new heading links, `/privacy#what-we-collect-and-why` and
    `/pl/privacy#jakie-dane-zbieramy-i-po-co`.
  - `site/dist` holds `privacy.html`, `pl/privacy.html`, `terms.html`, `pl/terms.html` and `support.html`.
- **Legal basis lines:** `Legal basis:`/`Podstawa prawna:` lines number 14 in each privacy markdown and open 14 `<p>`s
  in its HTML. None is joined to the paragraph above.
- **Ids present:** `the-ai-assistant`, `asystent-ai`, and the five FAQ ids (`what-is-the-ai-assistant-and-what-can-it-do`,
  `what-does-it-send-and-to-whom`, `how-do-i-turn-the-assistant-off`, `why-did-the-assistant-stop-answering-today`,
  `the-assistant-did-something-i-didnt-want-how-do-i-undo-it`).
- **The sheet's wording:** `grep -F` of the sheet's line 2, minus ", in the USA", over the whitespace-joined privacy
  page: present.
- **`npm run kb:audit`:** 110 entries, 0 errors, 45 warnings.
  - Every warning is "ground moved" from commits before this step, plus INDEX at 1,942 of 1,800 words.
  - `site-pages-markdown-conventions` and `support-address-and-mail-domains` are `ok` and still hold: the new FAQ uses
    `###`, every label line has its blank line, Support stays English only, and the pages name only
    support@shopping-loop.com.
- **Not run:** `npm test`, typecheck and `rules:check`, since no code changed.
- **Shell:** `npm` needed `source ~/.nvm/nvm.sh && nvm use 24` (`agent-shell-has-a-bare-path`).
- **Side effect:** `backlog/chat.txt` showed as modified during the session. It wasn't touched by this step and was left
  alone.

## KB

Handed to `kb-writer` in one batch: the Anthropic facts above, with their dates, and the owner's two decisions.

- **New:** [anthropic-is-the-chats-processor](../../kb/entries/anthropic-is-the-chats-processor.md). It holds:
  - look-ups 1–6, each with its URL and its 2026-11-24 read date;
  - the DPF list's Playwright-only gotcha;
  - "Describe 'global'" and the over-claiming sheet line;
  - "Keep 13+, safeguards later" as a production blocker, and the Art. 8 note.

  Its `verify:` fails once the sheet's line or `CONSENT_VERSION` changes, which is the signal to revise it. It is
  `indexed: false`, because INDEX.md is over its word budget.
- **Changed:**
  - `site-pages-markdown-conventions`: a related link and `last_verified` only. The writer reported a sentence
    added there, but the diff holds none; the word-for-word rule lives in the new entry and in
    `chat-phone-side-streams-and-keeps-the-conversation-in-memory`;
  - `scope-boundaries`: a step 8 row, the assistant open from 13, with the safeguards unbuilt and blocking production;
  - `chat-runs-as-the-caller-conversation-on-the-device`: a related link.
- **Confirmed, unchanged:** `support-address-and-mail-domains`.
- **Dropped:** Mistral and Scaleway's absence from the pages, which lives as one sentence in the new entry.

`npm run kb:check` after it: 0 errors, 4 budget warnings that predate it.

## Request 4: the consent line fixed (same day)

**What the user sees:** the consent sheet's second line now reads "It always sends your messages to Anthropic, a US
company. It also sends list names, …". Every account that agreed to version 1 or 2 sees the sheet again before its
next message, and its Turn on saves version 3.

| file | change |
|---|---|
| `src/components/ConsentSheet/index.tsx` | line 2: ", in the USA." became ", a US company." Its Lingui comment is unchanged. |
| `src/state/ChatContext/constants.ts` | `CONSENT_VERSION` 2 → 3, and the comment records why |
| `src/state/ChatContext/index.test.tsx` | the fixture consent and the saved consent are version 3; "asks again" is `it.each([1, 2])` |
| `src/screens/ChatScreen/index.test.tsx` | the sheet's line 2 as asserted |
| `src/locales/*` | `i18n:extract` + `i18n:compile`. One msgid changed in all 22 catalogs (44 files, 45 lines). Every non-English `msgstr` was already empty, so no translation was lost |
| `ai/ux/source/mock.js` | `CONSENT_LINES[1]` reworded |
| `ai/ux/primary/chat-consent-quiet-horizon{,-moonlit}.png` | re-rendered (`render.sh`), replaced in place. Control: `chat-screen` re-rendered `cmp`-identical to `ai/ux/primary/`; `chat-consent` reports `"clipped":[],"ellipsized":[]`, and line 2 is still 6 lines |
| `site/free/privacy.md`, `site/free/pl/privacy.md` | "to Anthropic, a US company." / "do Anthropic, amerykańskiej firmy.", so the English page repeats line 2 word for word, with nothing left out |
| KB | `anthropic-is-the-chats-processor`: title, `verify:` (the sheet says "a US company", has no "in the USA", version 3, and the privacy page holds the whole line), the paragraph, and the DPF sentence ("never write DPF" contradicted the page; now "never claim the DPF for it"). `chat-phone-side-streams-and-keeps-the-conversation-in-memory`: consent is version 3 since step 8 |

The Account card's note names no place and is unchanged. The server takes any version from 1 (`admit`), so it is
unchanged too. Not checked in the running app on web or a phone: the change is one string and a constant, the tests
assert both, and the mockup's fit report covers the layout.

**Verification:**
- `npm test`: 91 suites, 2,305 tests passed;
- `npm run typecheck`: clean;
- `npm run rules:check`: 0 to fix;
- `npm run i18n:check`: PASS;
- `npm run kb:check`: 0 errors;
- `npm run kb:audit`: 0 errors. One warning is new: `anthropic-is-the-chats-processor`'s ground moved, because
  `ConsentSheet` has uncommitted changes. It clears on commit;
- `npm run site:build -- --draft`: built, with 14 of 14 legal-basis paragraphs on each privacy page.
