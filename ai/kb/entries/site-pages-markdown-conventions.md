---
id: site-pages-markdown-conventions
title: The public site is the markdown in site/free, built by `npm run site:build` — FAQ questions are `###` headings, a `Legal basis:`/`Email:` line needs a blank line above it, Support stays English-only, the `[[TODO` dates are the owner's, and the launch emblem stands in for the app icon
type: convention
status: current
tags: [site, privacy, terms, support, markdown]
sources: [ai/tasks/31-website/implementation-log-step-1.md, ai/tasks/32-in-app-links/implementation-log-step-1.md]
last_verified: 2026-10-19
verify: ! grep -qE '^\*\*[^*]+\?\*\*[[:space:]]*$' site/free/*.md site/free/pl/*.md && awk 'FNR==1{p=""} /^(Legal basis|Podstawa prawna|Email|E-mail):/ && p!="" {bad=1} {p=$0} END{exit bad}' site/free/*.md site/free/pl/*.md && test ! -e site/free/pl/support.md && grep -q "'Pomoc (po angielsku)'" scripts/site/render.mjs && ! awk '/^h1 \+ p \{/,/\}/' scripts/site/style.css | grep -q 'color' && grep -q 'rel="icon" type="image/svg+xml" href="/emblem-day.svg"' scripts/site/render.mjs && ! grep -qE '(icon|favicon)\.png' scripts/site/render.mjs && test "$(find site/free -mindepth 1 -type d)" = site/free/pl && test -e site/free/pl/privacy.md && test -e site/free/pl/terms.md && test -e site/free/privacy.md && test -e site/free/terms.md && test -e site/free/support.md && grep -qF "return locale === 'pl' && page !== 'support' ? " src/lib/siteLinks.ts && grep -qF '/pl/${page}` : `${SITE}/${page}`;' src/lib/siteLinks.ts && grep -q "export type SitePage = 'privacy' | 'terms' | 'support';" src/lib/siteLinks.ts && ! grep -q expo-web-browser package.json
related: [support-address-and-mail-domains, app-icon-is-still-expo-template, scope-boundaries]
---

The website (privacy, terms, support, a home page and a 404) is the markdown under
[site/free/](../../../site/free/), Polish pages in `site/free/pl/`. `npm run site:build` renders it
into `site/dist/` (gitignored) through [scripts/build-site.mjs](../../../scripts/build-site.mjs) and
[scripts/site/render.mjs](../../../scripts/site/render.mjs); `-- --draft` previews it with the
placeholders marked. The script's header says what it refuses. This entry holds what it cannot
check, for whoever edits these pages after a task.

**How the pages are written — markdown-it would quietly get these wrong:**

- **An FAQ question is a `### Q?` heading**, never a `**Q?**` line. A heading gets an id, so
  `/support#how-do-i-delete-my-account` works, and the stylesheet spaces and scrolls to it. A bold
  line is just text.
- **A `Legal basis:` / `Podstawa prawna:` / `Email:` / `E-mail:` line has a blank line above it.**
  Without one, markdown joins it onto the end of the paragraph above, and it no longer stands
  alone. Nothing fails; the page just reads wrong.
- Keep the English and Polish pages in step. A heading's id is its slug, Polish letters raw, and a
  link to it may carry them percent-encoded. The build checks links between pages and the footer's
  links. Nothing outside the site links to a heading yet.

**Things that look like gaps and are deliberate:**

- **Support is English-only.** There is no `pl/support.md`, and the Polish footer says
  "Pomoc (po angielsku)". Do not translate it unless asked.
- **No style greys the "Last updated" line.** `h1 + p { color }` also greyed Support's and the 404
  page's first paragraph, and CSS cannot tell them apart. Matching the text was rejected as fragile.
  Do not add it back.
- **The `[[TODO` placeholders are the owner's to fill** (the publication dates). The real build
  refuses to run while any is left. Do not invent a date to make it pass; use `--draft`.
- **The emblem, not the app icon.** The site's header and favicon use the launch emblem
  (`assets/splash/emblem-{day,night}.svg`, night under `prefers-color-scheme: dark`, and
  `emblem-day.png` as the favicon fallback). `assets/icon.png` is still Expo's template
  ([app-icon-is-still-expo-template](app-icon-is-still-expo-template.md)). When a real icon exists,
  the site can switch to it.

**The app links into the site, by a hand-written map.** Account's Privacy Policy, Terms of Use and
Support links get their addresses from `siteUrl` in
[src/lib/siteLinks.ts](../../../src/lib/siteLinks.ts): `pl` → `/pl/privacy`, `/pl/terms`; Support
always `/support`; every other language the English page. Nothing checks it against `site/free/`:
**a new site language, a renamed page, or a Polish Support page needs `siteUrl` changed too**, or
the app opens a 404 or the wrong language. The links open the browser through `Linking.openURL`;
an in-app `expo-web-browser` sheet was rejected because a new native module means a dev-client
rebuild, which only the user does.

`site/payed/` is a second set of pages. Building it (`--src site/payed`) needs its own `index.md`
and `404.md`, and `pl/` pages for the footer's links. The public contact address on every page is
[support@shopping-loop.com](support-address-and-mail-domains.md). After a task changes what the app
stores or does, update the English and Polish privacy and terms pages to match.

The `verify:` checks five things. No bold-line questions are left. Every label line has its blank
line. Support has no Polish page. The site neither greys `h1 + p` nor uses the template icon. And
`siteUrl`'s map still matches the pages there are.
