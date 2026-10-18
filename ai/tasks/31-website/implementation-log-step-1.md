# Step 1 — implementation log (2026-10-18)

Spec: [description-step-1.md](description-step-1.md). Built as specified, with two deviations: the
emblem replaced the app icon (below), and the muted "Last updated" style was dropped.

## What changed

| File | Content |
|---|---|
| `scripts/site/render.mjs` | Pure: `slug`, `urlPathOf`, `langOf`, `findTodos`, `renderPage(markdown, { draft })` → `{ html, title, ids, links }`, `FOOTER`, `footerLinks(lang)`, `layout({ body, title, lang, path })`, `checkLinks(pages)`, `escapeHtml` |
| `scripts/site/style.css` | Copied to the output as `/style.css` |
| `scripts/site/render.test.ts` | 19 tests |
| `scripts/build-site.mjs` | CLI: `--src` (default `site/free`), `--out` (default `site/dist`), `--draft`. Refusals before anything is written; then `rmSync(out)` and write |
| `package.json` | `markdown-it` `^15.0.3` (dev; ships its own types, no `@types` needed), `"site:build"` |
| `site/free/index.md`, `site/free/404.md` | New. Home: tagline, four bullets, "an app for iPhone", support line; no App Store link yet |
| `site/free/{privacy,terms,support}.md`, `site/free/pl/{privacy,terms}.md` | D10 only: 11 `**Q?**` → `### Q?` + blank line; blank line before 22 `Legal basis:`/`Podstawa prawna:`/`Email:`/`E-mail:` lines that followed text. Done by a one-off script; no wording touched |

Output: 7 pages (`index`, `404`, `privacy`, `terms`, `support`, `pl/privacy`, `pl/terms`) plus
`style.css`, `emblem-day.svg`, `emblem-night.svg`, `emblem-day.png`.

## Decisions and problems

- **`assets/icon.png` and `assets/favicon.png` are Expo's template icons** (the blue "A" on a grid,
  from the first commit "Simple list"). `app.json`'s `icon` still points at them, so **the app has
  no real icon yet**, which blocks an App Store release. The site uses the launch emblem instead
  (`assets/splash/emblem-{day,night}.svg`, traced off the Quiet Horizon launch mockup, with no
  external references): a `<picture>` that switches to the night emblem under
  `prefers-color-scheme: dark`, at 96px in the home page's header and 28px beside the name on
  every other page. The favicon is `emblem-day.svg`, with `emblem-day.png` (608px) as the fallback
  for browsers that can't show an SVG favicon.
- **Dropped `h1 + p { color: secondary }`** (meant for the "Last updated" line). It also greyed
  Support's and the 404 page's first paragraph, and CSS can't tell them apart. Matching on the text
  ("Last updated", "Ostatnia aktualizacja") was rejected as a fragile magic prefix.
- **`a[href^="mailto:"] { white-space: nowrap }`**: the address broke at its hyphen at 390px, so
  it's kept on one line, as `otp-code.html` already does.
- **Links are collected after markdown-it normalizes them**, so a non-ASCII fragment arrives
  percent-encoded (`urz%C4%85dzeniu`). `checkLinks` decodes the fragment before comparing it with
  heading ids, which are written raw (`id="dane-przechowywane-na-twoim-urządzeniu"`). Browsers match
  the decoded fragment, which was checked below.
- **The mailto and TODO rewrites skip text inside a link**, so a link is never nested in another.
  The TODO highlight stops at the end of the line: a `[[TODO` that runs onto the next line is
  highlighted only up to the line break. `findTodos` works on raw lines, so the refusal is not
  affected.
- **`--out` safety**: the build refuses an output folder outside the repo, the source folder itself,
  or a folder that contains the source, because it empties the output folder first.
- **The footer's links are checked too** (`footerLinks(lang)` joins each page's `links`), so a
  source set without `pl/` pages fails the build instead of shipping dead footer links. A
  `site/payed` build would need its own `index.md` and `404.md`.
- **The Support page stays English-only**: the Polish footer says "Pomoc (po angielsku)".

## Verification

- `npx jest scripts/site`: 19/19. `npm run typecheck`: clean.
- Full `npx jest`: the first run had 8 failures in 6 suites. It ran while the preview server was
  being killed and Playwright was open. The next two runs passed 1209/1209 with nothing changed in
  between. The step touches no app code, and the lockfile diff adds only markdown-it and its
  dependencies (`linkify-it`, `mdurl`, `punycode.js`, `uc.micro`, plus nested `argparse` and
  `entities`).
- `npm run site:build`: exit 1, lists the 4 publication-date TODOs (`privacy.md:3`, `terms.md:3`,
  `pl/privacy.md:3`, `pl/terms.md:3`). `--draft`: 7 pages, TODOs in `<mark>`.
- Served with `npx --yes serve site/dist -l 4321`:
  - `/`, `/privacy`, `/pl/terms` and `/support` → 200;
  - `/privacy.html` → 301 to `/privacy`;
  - `/nope` → 404 with "Page not found".
- Playwright at 390×844, using `fetch` + `DOMParser` and an iframe per page:
  - `lang` is `pl` exactly on `/pl/*`;
  - no `src` or `href` points to another domain on any page;
  - `scrollWidth` is 390 on all 7 pages;
  - Support has 11 `h3`;
  - the `Legal basis`/`Podstawa prawna` paragraphs stand alone: 10 on each privacy page, and the
    `Email:`/`E-mail:` line on each terms page; none is joined to the paragraph above;
  - `mailto:support@` links: 7 per privacy page, 3 per terms and support page; `no-reply` is never
    linked;
  - `/terms#6-reporting-illegal-content`, `/privacy#data-stored-on-your-device`,
    `/pl/privacy#dane-przechowywane-na-twoim-urz%C4%85dzeniu` and
    `/support#how-do-i-delete-my-account` all land with their heading 16px from the top
    (`scroll-margin-top`).
- Screenshots in `screenshots/`: `home-light`, `home-dark`, `privacy-light`, `pl-terms-dark`
  (Polish letters, nested bold, the → arrow), `support-light`, `404-light`.

## Open

- The four publication dates (the user's).
- Uploading to Cloudflare Pages and attaching the domain: steps 3–4 of the chat plan, which need
  the user's Cloudflare login.
- A real app icon, before submission (see above). When it exists, the site can show it instead of
  the emblem.
- An App Store link on the home page, after approval.
