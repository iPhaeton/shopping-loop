# Suggestion — get a first download from someone the owner didn't tell

**Status:** proposal, not an approved step. Kept at the owner's request on 2026-11-14.

**Date:** 2026-11-14, written against commit `6b53597` on `main`. The store has 1.0.1, live since
2026-11-10.

**Goal.** As of 2026-11-14, only people the owner told about the app personally have downloaded
it. The goal is one download from anyone else.

**Now.**
- **Search.** A stranger finds the app only by typing its name. These are iTunes Search API
  positions, top 200, from 2026-11-14 ([app-rating.md](app-rating.md) has the full table):
  - US `shoppingloop`: 1.
  - US `grocery list` and `shared shopping list`: not in the top 186.
  - PL `lista zakupów`: 76.
  - DE `einkaufsliste`: not in the top 167.
- **Ratings.** 0 in every storefront checked.
- **Category.** Shopping only ([app-store-category.md](app-store-category.md)).
- **Listing languages.** The store listing exists in **English and Polish only**, but the binary
  speaks 20 languages.
  - **Binary.** `languageCodesISO2A` lists BE, BG, HR, CS, EN, FI, FR, DE, HU, IT, NB, PL, PT, RU,
    SR, SK, SL, ES, SV, UK.
  - **Listing.** `lookup?id=6818991409&country=pl&lang=pl_pl` returns "ShoppingLoop: Lista
    zakupów" with the Polish description.
  - The same lookup with `cz/cs_cz`, `de/de_de`, `ua/uk_ua`, `fr/fr_fr`, `es/es_es`, `it/it_it`,
    `sk/sk_sk`, `hu/hu_hu` and `se/sv_se` returns "ShoppingLoop: Grocery List" with the English
    description.
  - **Method.** Without `lang`, Lookup always returns English, even for `country=pl`. As a control,
    Bring! (id `580669177`) returns its German name with `de/de_de` and its English name with
    `de/en_us`.

## Proposal, in order

### 1. Post the app publicly, with a campaign link per post (now, free)

This is the fastest way to a first stranger.

- **Where:** places where people look for new apps, and groups where shared shopping is a real
  problem.
  - New-app venues: r/iosapps, r/SideProject, Product Hunt, and Polish communities such as Wykop.
  - Shared-shopping groups: flatmates, couples, expats.
  - Read each venue's self-promotion rules first.
- **Angle:** "a free shared shopping list with no ads, made by one person". Listonic, the PL
  leader, shows ads. The claims must stay within
  [app-store-listing.md](../marketing/app-store-listing.md)'s description, which was checked
  against the app.
- **Campaign links.** App Store Connect → Analytics → Campaigns generates a store link carrying a
  campaign token (`ct=`). Use one token per venue. Analytics then shows downloads per campaign.
  - The figures may under-count, so read a non-zero number as the signal.
- **Owner's action.** Agents may draft posts but never publish them, since posting is outward-facing.

### 2. Localize the store listing into the binary's other languages (1.0.2)

This is the main lever for strangers finding the app through search.

**Evidence.** iTunes Search API, top 10 results, 2026-11-14:

| storefront · search | `userRatingCount` of the top 10, ascending |
|---|---|
| US · `grocery list` | 1080, 1507, 4756, 8051, 10243, 10438, 28884, 54013, 81467, 86172 |
| CZ · `nákupní seznam` | 5, 8, 28, 31, 34, 100, 107, 124, 3942, 11780 |
| SK · `nákupný zoznam` | 0, 3, 7, 9, 20, 26, 64, 65, 80, 1199 |

- In smaller storefronts, apps with 0–30 ratings sit in the top 10. In the US, none has fewer than
  1,000.
- A localized name, subtitle and keywords give the app a match for the local search term at all.
  Today it has none outside English and Polish.
- Ranking also depends on ratings and downloads, so a first-page position is plausible, not
  promised.

**Per language**, in App Store Connect:
- **App Information:** Name (30 characters) and Subtitle (30).
- **Version page:** Keywords (100 bytes), Description and Promotional text.
- Field rules: [app-store-listing.md](../marketing/app-store-listing.md), "Where each field goes".
  Keep "Free" out of the name, subtitle and keywords (guideline 2.3.7).
- **Name pattern:** `ShoppingLoop: <local "shopping list" or "grocery list">`, like the live EN
  and PL names. "ShoppingLoop" is never translated
  ([scope-boundaries](../kb/entries/scope-boundaries.md)).
- **Keyword research per language:** search the local terms in that storefront with
  `lang=<xx_yy>`, read competitors' names, and check the rank afterwards.
- **Wording:** take terms from the app's own catalog (`src/locales/<lang>/messages.po`) where
  they apply, as the Polish listing did.
- **Which languages:** App Store Connect may not offer every binary language as a listing
  language (Belarusian, for example). Check its language menu.
- **Mirror.** Add each language's text to `app-store-listing.md`.

**When.**
- Name, subtitle and keywords change only with a new version, so this needs 1.0.2. No code
  change is needed.
- It is worth a version by itself. The category change rides along.
- An over-the-air update would not unlock these fields ([ota-updates.md](ota-updates.md)).

**Cost.**
- Drafting the translated store text is not a Lingui run; the paid-translation rule covers the
  app catalog.
- The text still goes to the owner for approval before it is entered.

### 3. Ratings from the people already told (now)

This doesn't bring strangers by itself. But a 0-rating page loses the stranger who does arrive.

- **Now:** send `https://apps.apple.com/app/id6818991409?action=write-review` to current users.
- **Later:** the in-app dialog in [app-rating.md](app-rating.md).

### 4. Apple Ads, if a guaranteed result is wanted (paid, owner's decision)

- Ads in App Store search, paid per tap, with a daily cap.
- Start in a cheaper storefront (PL, CZ) at a low cap. A few days should produce the first
  stranger install.
- Downloads stop when spending stops, so do 1 and 2 first.
- Every launch and budget is the owner's call.

### 5. A "send them the app" link on the Sharing screen (later; a scope decision)

Shared lists are the app's natural way to spread, but an invite reaches only an existing account.

- **Today:** `UserAutocomplete` (`src/components/UserAutocomplete.tsx`), used by
  `src/screens/SharingScreen.tsx`, shows nothing when the name search finds no one.
- **Change:** in that empty state, offer the iOS share sheet with the store link.
- **What it costs:**
  - **Scope.** It is not an invitation: no account is created and nothing is stored. But
    "inviting someone with no account" is out of scope
    ([scope-boundaries](../kb/entries/scope-boundaries.md)), so the owner decides whether this
    counts.
  - **Text.** It adds at least one Lingui message, which means a paid translation run on the owner's
    go-ahead ([lingui-message-conventions](../kb/entries/lingui-message-conventions.md)).
  - **Release.** It needs a new store version.

## Not proposed now

- **Website search traffic.** The site is not yet in Bing or DuckDuckGo as of 2026-11-14, and
  Search Console setup is pending. Volume will be low and slow. Keep it running, but don't expect
  the first stranger from it.
- **Google Ads.** The account in [google-ads.md](../marketing/google-ads.md) has no campaigns.
  Apple Ads targets App Store searchers directly, so it is the better first paid test.

## Measure

- **App Store Connect → Analytics:** first-time downloads by territory and by source (App Store
  Search, App Store Browse, Web Referrer, campaigns). A download from a territory where the owner
  told nobody, or from App Store Search, counts as a stranger.
- **Supabase, production:** the `accounts` / `new_7d` query in
  [measuring-usage.md](../marketing/measuring-usage.md). A display name the owner doesn't
  recognise in `public.users` is the clearest signal.
- **After 1.0.2:** rerun the search positions above for each localized storefront's main term.
