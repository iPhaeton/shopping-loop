---
id: anthropic-is-the-chats-processor
title: Anthropic is the AI chat's processor under a DPA nobody signs, with SCCs and no EU–US DPF listing; the chat runs on `inference_geo` global, so the consent sheet, both privacy pages and Support say "a US company", never "in the USA", and ShoppingLoop's 13+ stays open to under-18s while Anthropic's minor safeguards are an unmet production blocker
type: decision
status: current
tags: [chat, anthropic, privacy, gdpr, minors, consent, site]
sources: [ai/tasks/36-ai-chat/implementation-log-step-8.md, supabase/functions/chat/adapters/anthropic.ts, src/components/ConsentSheet/index.tsx, src/state/ChatContext/constants.ts, ai/tasks/49-item-notes/implementation-log-step-4.md, 1ee08eb, ai/tasks/49-item-notes/implementation-log-step-5.md, f993586]
last_verified: 2026-11-29
verify: ! grep -rq inference_geo supabase/functions/chat && ! grep -q 'in the USA' src/components/ConsentSheet/index.tsx && grep -q 'CONSENT_VERSION = 4' src/state/ChatContext/constants.ts && grep -q 'Anthropic stores' site/free/privacy.md && s=$(grep -o "It always sends your messages to Anthropic, a US company\. It also sends list names, item titles and notes, [^\"]*" src/components/ConsentSheet/index.tsx) && tr '\n' ' ' < site/free/privacy.md | grep -qF "$s" && tr '\n' ' ' < site/free/support.md | grep -qF "${s#*company. }" && tr '\n' ' ' < site/free/pl/privacy.md | grep -q 'do Anthropic, amerykańskiej firmy\. Wysyła też nazwy list, nazwy pozycji i ich notatki oraz imiona'
related: [chat-runs-as-the-caller-conversation-on-the-device, site-pages-markdown-conventions, scope-boundaries]
indexed: false
---

What task 36 step 8 read about Anthropic on **2026-11-24**, for the privacy and terms pages and for
the production task. Terms change: re-read the source before relying on a number.

**Role and contract.** Anthropic is the chat's *processor*; ShoppingLoop is the controller (DPA B.1).
The DPA is "incorporated into these Terms by reference" (Commercial Terms §C), so nothing is signed
separately. An EEA customer contracts with Anthropic Ireland, Limited. Sources:
anthropic.com/legal/commercial-terms (eff. 2025-06-17), anthropic.com/legal/data-processing-addendum
(eff. 2025-02-24).

**Transfer safeguard.** SCCs Module Two/Three are "deemed to have been executed" (DPA A.8, I.1), with
UK and Swiss addenda. Anthropic is **not** on the EU–US Data Privacy Framework list: a search at
dataprivacyframework.gov/list answered "Query returned no results." under the default and ALL filters
(control "Microsoft" found, Active). **WebFetch gets an empty JavaScript shell from that list; use
Playwright and its `#TextField0` search box.** The pages say Anthropic isn't certified and name the
SCCs as its safeguard; never claim the DPF for it.

**Retention and training** (API data). Deleted "within 30 days"; up to 2 years if flagged for a Usage
Policy breach, classifier scores up to 7 years; longer when the law requires; zero retention only by
agreement (privacy.claude.com article 7996866, dated 2026-07-01; the old privacy.anthropic.com URL
301s there). Not used for training by default (article 7996868, 2026-08-18; Commercial Terms §B).

**Where inference runs.** `inference_geo` takes only `"us"` or `"global"`; the default `global` is
"any available geography"; storage at rest ("workspace geo") is US only; `us` costs 1.1× and Haiku 5.5
supports it (platform.claude.com data-residency page, undated). `supabase/functions/chat` sets none,
so the chat runs **global**. Owner decision 2026-11-24, "Describe 'global'": the privacy pages say
Anthropic stores the data in the USA and its models may run in other countries. **So the consent
sheet's line 2 ([ConsentSheet](../../../src/components/ConsentSheet/index.tsx)) says "to Anthropic, a
US company", not step 7c's "to Anthropic, in the USA", which over-claimed** (owner, 2026-11-24:
"fix it"). The rewording made `CONSENT_VERSION` 3; task 49 step 4 made it 4 by adding "item titles
and notes" (owner's answer "3. Yes", 2026-11-27), so everyone who accepted 3 is asked again. The
English privacy page repeats line 2 word for word and the Polish one translates it, as the sheet's
comment requires; Support's "What does it send, and to whom?" is a third copy, its second sentence
word for word (its first says "which runs its AI models"). **Reword the sheet, both privacy pages
and Support together, and bump the version.** Pinning
`inference_geo: "us"` would make "in the USA" true again, at 1.1× the token price, and would need the
sheet and the pages reworded once more.

**Minors.** Anthropic's Usage Policy (eff. 2026-11-12) defines a minor as under 18 and requires API
products minors can use to follow support.claude.com article 9307344 (2026-03-16): age verification,
content filtering, monitoring and reporting, guidance for minors, Anthropic's child-safety system
prompt, child-privacy law compliance stated on the website, AI disclosure. ShoppingLoop is 13+ (App
Store rating, site pages). **Owner decision 2026-11-24, "Keep 13+, safeguards later":** the assistant
stays open from 13, those safeguards are a **production blocker** for the chat, and the pages claim
none. Also GDPR Art. 8: Poland kept 16 (Bird & Bird, Lex Mundi; no UODO statement found), so
under-16s there need parental authorisation; the draft privacy page asks them to ask a parent. Flagged
for the owner, not settled.

**The pages.** The English and Polish privacy and terms pages and Support now describe the assistant
(uncommitted drafts when written). The next site upload publishes that text although the chat is not
in production (D8); publishing is the owner's call. Mistral and Scaleway are deliberately absent
(fixture-only evals); they go on the pages first if real users ever move to them.
