# App Store listing — version 1.0

**Status:** draft for the first submission
([app-store-release-free.md](../suggestions/app-store-release-free.md), Phase 5 step 6). Not yet
entered in App Store Connect. After that, App Store Connect holds the live text: when you change
it there, change it here too, so the next version starts from what is live.

**Date:** 2026-10-24, written against commit `9c89ec7`. Every feature claim was checked against
the app's interface text (`src/locales/en/messages.po`, `src/locales/pl/messages.po`), the site's
home page and the Privacy Policy. When a feature changes, re-check the description.

## Where each field goes

| Field | Page in App Store Connect | Limit | Notes |
|---|---|---|---|
| Subtitle | App Information, per language | 30 characters | |
| Promotional text | the version page, per language | 170 characters | can be changed at any time without a new review |
| Description | the version page, per language | 4,000 characters | changes need a new version |
| Keywords | the version page, per language | 100 **bytes** | ą, ć, ę, ł, ń, ó, ś, ź, ż count as 2; changes need a new version |
| Support URL, Marketing URL | the version page, per language | | |
| Copyright | the version page, once | | Apple adds the © itself |
| What's New | the version page | | stays empty: a first version doesn't show it |

To add Polish, use the language menu at the top right of App Information or the version page,
then fill in both pages for Polish.

## The same in both languages

| Field | Value |
|---|---|
| Support URL | `https://shopping-loop.com/support` (the Support page is English-only on purpose) |
| Marketing URL | `https://shopping-loop.com` |
| Copyright | `2026 Ilya Bohaslauchyk` |
| Privacy Policy URL | `https://shopping-loop.com/privacy`; for Polish, `https://shopping-loop.com/pl/privacy` if App Store Connect lets you set it per language |

## English

**Subtitle** (21/30)

```
Shared shopping lists
```

**Promotional text** (160/170)

```
Free, with no ads and nothing to buy. Share a list with the people you shop with, and every change shows up on their phones straight away. It works offline too.
```

**Keywords** (97/100 bytes)

```
grocery,groceries,family,household,flatmates,roommates,couple,checklist,todo,sync,offline,errands
```

**Description** (1,456/4,000)

```
ShoppingLoop keeps one shopping list for everyone you shop with. Add milk on your phone, and it's on everyone else's before they reach the shop.

Share a list
• Find people by their display name and invite them to a list.
• Invite each person as a reader, who sees the list; a writer, who adds and ticks off items; or an owner, who can also rename the list and decides who's on it.
• Nothing appears on anyone's screen until they accept. They can decline, and block anyone whose invitations they don't want.
• Leave a list whenever you like.

Always up to date
• Changes show up on everyone's phone straight away.
• No signal in the shop? Keep adding and ticking off items. Your changes are sent as soon as you're back online.

Find things fast
• Search your lists, and the items on a list.
• Sort by name, by date added, or with what's still to do first.

Nothing lost by mistake
• Deleted lists and items wait in the bin for 30 days, so they can be brought back.

Looks and language
• Day and Night themes, or Auto, which switches between them with daylight.
• In 20 languages. The app follows your iPhone's language.

Simple and private
• Sign in with a six-digit code sent by email, or with Apple or Google. No password to remember.
• No ads, nothing to buy, no tracking.
• Sign out of every device at once, or delete your account, right in the app.

Questions or ideas? Write to support@shopping-loop.com.
Terms of Use: https://shopping-loop.com/terms
```

## Polish

**Subtitle** (21/30)

```
Wspólne listy zakupów
```

**Promotional text** (166/170)

```
Za darmo, bez reklam i zakupów w aplikacji. Udostępnij listę osobom, z którymi robisz zakupy, a każda zmiana od razu pojawi się na ich telefonach. Działa też offline.
```

**Keywords** (94 characters, 97/100 bytes)

```
zakupy,lista,sklep,spożywcze,rodzina,dom,współlokatorzy,para,checklista,synchronizacja,offline
```

**Description** (1,516/4,000)

```
ShoppingLoop to jedna lista zakupów dla wszystkich, z którymi robisz zakupy. Dopisz mleko na swoim telefonie, a pojawi się u domowników, zanim dotrą do sklepu.

Wspólne listy
• Znajdź osobę po jej nazwie wyświetlanej i zaproś ją do listy.
• Każdego zapraszasz jako czytelnika, który widzi listę, edytora, który dodaje i odhacza pozycje, albo właściciela, który może też zmienić nazwę listy i decyduje, kto ma do niej dostęp.
• Lista pojawia się u kogoś dopiero wtedy, gdy przyjmie zaproszenie. Zaproszenie można odrzucić, a jego nadawcę zablokować.
• Listę możesz opuścić w każdej chwili.

Zawsze aktualne
• Zmiany od razu pojawiają się na telefonach wszystkich osób na liście.
• Brak zasięgu w sklepie? Dodawaj i odhaczaj dalej. Zmiany zostaną wysłane, gdy tylko wrócisz do sieci.

Szybkie wyszukiwanie
• Szukaj wśród swoich list i pozycji na liście.
• Sortuj według nazwy, daty dodania albo tego, co zostało do kupienia.

Nic nie ginie przez przypadek
• Usunięte listy i pozycje czekają w koszu 30 dni, więc można je przywrócić.

Wygląd i język
• Motyw Dzień, Noc albo Auto, który przełącza się razem z porą dnia.
• 20 języków. Aplikacja używa języka Twojego iPhone'a.

Prosto i prywatnie
• Logowanie sześciocyfrowym kodem z e-maila, przez Apple albo przez Google. Bez haseł.
• Bez reklam, bez zakupów w aplikacji i bez śledzenia.
• W aplikacji wylogujesz się ze wszystkich urządzeń naraz albo usuniesz konto.

Pytania lub pomysły? Napisz na support@shopping-loop.com.
Regulamin: https://shopping-loop.com/pl/terms
```

## Why it reads this way

- **Keywords don't repeat the name or subtitle.** App Store search already covers those, so
  repeating them wastes keyword space. "Family", "sync" and "offline" are the high-signal terms
  from [aso-keyword-research.md](aso-keyword-research.md).
- **"Free" stays out of the subtitle and keywords.** App Review guideline 2.3.7 rules out pricing
  information in that metadata. It's fine in the promotional text and description.
- **The Polish uses the app's own words:** czytelnik, edytor, właściciel, pozycje, and a capital
  "Twój", as in `src/locales/pl/messages.po`.
- **No claim goes beyond the app.** Notifications are in-app only, so the text doesn't mention
  push. Auto estimates daylight from the time zone, so the text says "with daylight", not "at
  sunset".
