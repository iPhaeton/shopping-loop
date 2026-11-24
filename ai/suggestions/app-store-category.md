# Suggestion — App Store category: Productivity first, Shopping second

**Status:** proposal, not an approved step. Kept at the owner's request on 2026-11-14.

**Date:** 2026-11-14, written against commit `3178f39` on `main`. The store has 1.0.1, live since
2026-11-10, listed as "ShoppingLoop: Grocery List".

**Now.** Primary category **Shopping**, no secondary. From the iTunes Lookup API, `genres` for
id `6818991409`, the same in the US, PL, GB and DE storefronts.
[app-store-listing.md](../marketing/app-store-listing.md) records no category.

## Proposal

- **Primary category:** Productivity.
- **Secondary category:** Shopping.

Listonic and Out of Milk use this pair.

**Expected effect: small.** Of the listing changes, ratings matter more
([app-rating.md](app-rating.md)). Don't make a build for this alone. Set it with the next version
that ships for another reason.

## Why

**What Apple says a category does** ([Choosing a category](https://developer.apple.com/app-store/categories/)):

- **Primary category:** "the category in which the app appears when people browse the App Store
  or filter search results", and it decides Apps tab or Games tab placement.
- **Secondary category:** Apple describes no effect, except for Games, Entertainment (Screen Time
  allowance) and Kids. The product page shows only the primary.
- **Search ranking:** Apple never says a category affects it.

So the real choice is the primary category. A secondary of Shopping keeps the app labelled for what
it is used for.

**Who browses which category.**
- **Shopping:** people looking for stores and deals (Amazon, Temu, Flipp, Żabka, ALDI). A list
  app sits among retailers.
- **Productivity:** people looking for list, note and to-do apps, which is what ShoppingLoop is.

**What the competition uses.** iTunes Search API, top 22–25 results, 2026-11-14, `genres` as
primary / secondary.

| storefront · search | primary category counts | leaders by rating count |
|---|---|---|
| US · `grocery list` | Productivity 13, Shopping 7, Food & Drink 2 | AnyList (Productivity / Food & Drink), Our Groceries (Shopping / Lifestyle), List Ease (Productivity / Lifestyle) |
| US · `shared shopping list` | Productivity 14, Shopping 9 | Our Groceries, AnyList, List Ease, Shopping List - Grocery & Todo (Shopping / Lifestyle) |
| PL · `lista zakupów` | Shopping 10, Productivity 9, Food & Drink 2, Lifestyle 1 | Listonic (Productivity / Shopping); most Shopping-primary results are retailers and leaflet apps |
| DE · `einkaufsliste` | Productivity 9, Shopping 8, Utilities 2, Health & Fitness 1 | Bring! (Productivity / Lifestyle), pon (Shopping / Productivity), Die Einkaufsliste (Shopping / Productivity) |

Other pairs among the leaders: Bring! is Productivity / Lifestyle and Out of Milk is
Productivity / Shopping.

- **Secondary categories used (US `grocery list`):** Lifestyle 6, Shopping 6, Utilities 4,
  Food & Drink 3.
- **What the table shows and doesn't show:** the apps that rank are mostly Productivity first.
  That is a pattern, not evidence that the category helps them rank.
- **Earlier research:** [aso-keyword-research.md](../marketing/aso-keyword-research.md)
  (2026-09-16) already noted that 3 of 4 top competitors are Productivity-primary and called it
  "worth a deliberate choice later".

## How

1. In App Store Connect, open the app, then **General → App Information → Category**. Set
   Primary to Productivity and Secondary to Shopping.
2. **When it can be changed.** In Apple's
   [Required, localizable and editable properties](https://developer.apple.com/help/app-store-connect/reference/app-information/required-localizable-and-editable-properties)
   table, the "Editable" column means "can be changed at any time without a new version".
   - Primary Category is marked Required only. Secondary Category has no marks.
   - Name and Subtitle are not marked Editable either, and those are known to need a new version.
   - So expect the category fields to be editable only while a new version is being prepared.
     If the field is editable now, change it now.
3. **The next version.** It is the next store build, 1.0.2. This change is App Store Connect
   metadata, not code, but Apple ties it to a version. An over-the-air update
   ([ota-updates.md](ota-updates.md)) would not unlock it.
4. **After it is live.** Add a "Category" row to
   [app-store-listing.md](../marketing/app-store-listing.md), which should mirror what is live.

## Alternatives

- **Keep Shopping primary and add Productivity as secondary.** The smallest change, and it keeps
  the Shopping browse placement. Per Apple, the secondary adds nothing measurable. Not preferred.
- **Food & Drink as the secondary.** AnyList uses it, but it carries meal planning and recipes.
  ShoppingLoop has neither, so it fits less well than Shopping. Not taken.
- **Lifestyle as the secondary.** The most common secondary among the US leaders, but it is
  vague. Not taken.

## Measure

- **App Store Connect → Analytics:** impressions from "App Store Browse" before and after the
  version goes live.
- **Search positions** are not expected to move. If they do, the change is not the only cause.
