# Step 1 — Build the public website from `site/free/`

User requests (2026-10-16..18), verbatim, in order:

1. "Give me a step-by-step plan on how to put these pages online" — answered in chat: host on
   Cloudflare Pages (direct upload) in the account that already holds the domain's DNS and
   Email Routing. Step 2 of that plan: a build script that turns the Markdown into a ready folder.
2. "Implement step 2".
3. On how intended line breaks should render: "Is it possible not to show trailing backslash?",
   then chose "Blank line before".

The plan was approved in plan mode on 2026-10-18. This description is the spec.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Source is `site/free/`** (the hobby set, decision 0.2 of `ai/suggestions/app-store-release-free.md`). `site/payed/` (the business set, moved there by the user, uncommitted at the time) is not touched, but the build takes `--src` so it can be built at the switch. |
| D2 | **Output `site/dist/`**, already ignored by `.gitignore`'s `dist/`. Uploaded by hand to Cloudflare Pages. Clean URLs: `x.md` → `x.html`, which Pages serves as `/x` and redirects `/x.html` to. |
| D3 | **A top-level `404.html` is mandatory.** Without one, Pages assumes a single-page app and answers every unknown path with `index.html` and 200. |
| D4 | **markdown-it**, `html: false` (raw HTML escaped), no linkify, no typographer (its replacements turn `(c)` into ©, and the privacy pages cite GDPR articles like `6(1)(c)`). |
| D5 | **Heading ids use GitHub's slug rule**: lower-case, drop everything but Unicode letters, numbers, space, `-`, `_`; spaces → `-`; duplicates `-1`, `-2`. The existing links `/terms#6-reporting-illegal-content`, `/privacy#data-stored-on-your-device`, `/pl/privacy#dane-przechowywane-na-twoim-urządzeniu` must resolve, and do on GitHub too. |
| D6 | **The build fails on any `[[TODO`** (file:line listed) unless `--draft`, which builds and highlights them. It also fails on an internal link (`/path`, `/path#id`) that resolves to no page or no heading id, and on a missing `index.md` or `404.md`. External links are not checked (no network). |
| D7 | **Only `support@shopping-loop.com` becomes a `mailto:` link**, never `no-reply@mail.…` ([support-address-and-mail-domains](../../kb/entries/support-address-and-mail-domains.md)). |
| D8 | **Nothing loads from another domain**: no web fonts, scripts or analytics. The privacy pages' "This website" section depends on it. |
| D9 | **Language from path**: `pl/…` → `lang="pl"`, Polish footer; else `en`. |
| D10 | **Intended line breaks are blank lines, never markers** (request 3). Support questions `**Q?**` become `### Q?`. A line starting `Legal basis:` / `Podstawa prawna:` / `Email:` / `E-mail:` gets an empty line above it when the line above is text. No wording changes. |
| D11 | **Colours from `src/theme.ts`**: day `surface` `#f6f6fa` background, `text` `#2c2f4e`, `textSecondary` `#5d5f7a`; night `skyTop` `#10162e`, `#eef0fa`, `#a9aecb`; switched by `prefers-color-scheme`. System fonts. |

## Files

- `scripts/site/render.mjs` — pure: `slug`, `renderPage`, `layout`, `findTodos`, `checkLinks`.
- `scripts/site/style.css` — copied to the output.
- `scripts/site/render.test.ts` — jest.
- `scripts/build-site.mjs` — CLI (`--src`, `--out`, `--draft`), modelled on `build-email.mjs`. `npm run site:build`.
- `site/free/index.md`, `site/free/404.md` — new. The home page shows `assets/icon.png`; `assets/favicon.png` is the favicon.
- `site/free/*.md`, `site/free/pl/*.md` — D10's formatting only.
- `package.json` — `markdown-it` dev dependency, `site:build` script.

## Verification

1. `npx jest scripts/site`, `npm run typecheck`.
2. `npm run site:build` fails, listing the publication-date TODOs.
3. `npm run site:build -- --draft`, served by `npx --yes serve site/dist`.
4. Playwright at 390×844, light and dark: home, `/privacy`, `/pl/terms`, `/support`, a made-up path. Polish letters, no horizontal scroll, the three anchors land, questions are headings, "Legal basis" lines stand alone, `mailto:` present.
5. `git status`: `site/dist/` ignored, `site/payed/` untouched.
