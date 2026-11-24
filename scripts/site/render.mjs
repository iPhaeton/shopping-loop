/**
 * The public website (shopping-loop.com) from its Markdown (`site/free/`). Pure:
 * `scripts/build-site.mjs` reads the files, checks what these report and writes what they return.
 *
 * Hosted on Cloudflare Pages, which serves `privacy.html` as `/privacy`. Every page is self-contained
 * apart from `/style.css` and the site's own images (the icon, the App Store badge): nothing loads
 * from another domain, and the privacy pages' "This website" section says so.
 */

import MarkdownIt from 'markdown-it';

export const SUPPORT = 'support@shopping-loop.com';
const SITE = 'ShoppingLoop';
/**
 * The one address search engines should index the site under. `www.` and `http:` redirect here, but
 * Google had already indexed the `www.` pages and kept them as the originals until the pages named
 * their own address.
 */
const ORIGIN = 'https://shopping-loop.com';
/** The not-found page's address: written, but never linked to, indexed or listed in the sitemap. */
const NOT_FOUND = '/404';

/**
 * The app on the App Store. The home page's badge (`site/free/index.md`) links to the same product
 * page, written out there because Markdown cannot read this constant.
 */
export const APP_STORE_ID = '6818991409';

/** Apple's credit line, owed once on a site that shows the App Store badge (App Store Marketing Guidelines). */
export const APPLE_CREDIT =
  'Apple and the Apple logo are trademarks of Apple Inc., registered in the U.S. and other countries. ' +
  'App Store is a service mark of Apple Inc., registered in the U.S. and other countries.';

/**
 * Raw HTML in the Markdown is shown as text, not run. No linkify: it would also link
 * `no-reply@mail.shopping-loop.com`, which nobody reads. No typographer: its replacements turn the
 * `(c)` of a GDPR citation such as "Art. 6(1)(c)" into ©.
 */
const md = MarkdownIt({ html: false, linkify: false, typographer: false });

export const escapeHtml = md.utils.escapeHtml;

/**
 * A heading's `id`, by GitHub's rule, so a `#fragment` written in the Markdown works on GitHub and
 * on the site alike: lower-case, drop everything but letters, numbers, marks, spaces, `-` and `_`
 * (any script, so "urządzeniu" keeps its "ą"), then each space becomes `-`.
 */
export function slug(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N} _-]/gu, '')
    .replace(/ /g, '-');
}

/** The address a source file is served at: `index.md` → `/`, `pl/terms.md` → `/pl/terms`. */
export function urlPathOf(file) {
  const parts = file.replace(/\.md$/, '').split('/');
  if (parts.at(-1) === 'index') parts[parts.length - 1] = '';
  return `/${parts.join('/')}`;
}

/** The page's language: Polish under `pl/`, English everywhere else. */
export function langOf(file) {
  return file.startsWith('pl/') ? 'pl' : 'en';
}

/** Each line holding a placeholder, 1-based, for the build to refuse. */
export function findTodos(markdown) {
  return markdown
    .split('\n')
    .map((text, i) => ({ line: i + 1, text: text.trim() }))
    .filter(({ text }) => text.includes('[[TODO'));
}

/**
 * Replaces each text token among an inline token's children that `pattern` matches with the pieces
 * around and between the matches, `wrap` building the tokens for each match. Text inside a link is
 * left alone, so a link is never nested in another.
 */
function splitText(state, inline, pattern, wrap) {
  const out = [];
  let inLink = 0;
  for (const child of inline.children) {
    if (child.type === 'link_open') inLink += 1;
    if (child.type === 'link_close') inLink -= 1;
    if (child.type !== 'text' || inLink > 0 || !pattern.test(child.content)) {
      out.push(child);
      continue;
    }
    let last = 0;
    for (const match of child.content.matchAll(new RegExp(pattern.source, 'g'))) {
      if (match.index > last) out.push(textToken(state, child.content.slice(last, match.index)));
      out.push(...wrap(match[0]));
      last = match.index + match[0].length;
    }
    if (last < child.content.length) out.push(textToken(state, child.content.slice(last)));
  }
  inline.children = out;
}

function textToken(state, content) {
  const token = new state.Token('text', '', 0);
  token.content = content;
  return token;
}

function wrapped(state, tag, attrs, content) {
  const open = new state.Token(`${tag}_open`, tag, 1);
  for (const [name, value] of attrs) open.attrSet(name, value);
  return [open, textToken(state, content), new state.Token(`${tag}_close`, tag, -1)];
}

const SUPPORT_PATTERN = new RegExp(SUPPORT.replace(/[.]/g, '\\.'));
/** A placeholder, to its `]]` if that is on the same line, else to the line's end. */
const TODO_PATTERN = /\[\[TODO[^\]]*(\]\])?/;

/**
 * One page's body as HTML, with what the build checks:
 *   - `title`: the text of its `#` heading;
 *   - `lead`: the text of its first paragraph, the home page's description for search and link previews;
 *   - `ids`: every heading's `id`, the targets of `/page#id` links;
 *   - `links`: every link to this site (`/…`), as written.
 * With `draft`, each placeholder is marked so it stands out in a preview.
 */
export function renderPage(markdown, { draft = false } = {}) {
  const env = {};
  const tokens = md.parse(markdown, env);
  const state = new md.core.State('', md, env);
  const ids = [];
  const links = [];
  const seen = new Map();
  let title = '';
  let lead = null;

  const textOf = (inline) =>
    inline.children
      .filter((child) => child.type === 'text' || child.type === 'code_inline')
      .map((child) => child.content)
      .join('');

  tokens.forEach((token, i) => {
    if (token.type === 'paragraph_open' && lead === null) lead = textOf(tokens[i + 1]);
    if (token.type === 'heading_open') {
      const text = textOf(tokens[i + 1]);
      const base = slug(text);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count}`;
      token.attrSet('id', id);
      ids.push(id);
      if (token.tag === 'h1' && !title) title = text;
    }
    if (token.type !== 'inline') return;
    splitText(state, token, SUPPORT_PATTERN, (address) => wrapped(state, 'a', [['href', `mailto:${address}`]], address));
    if (draft) splitText(state, token, TODO_PATTERN, (todo) => wrapped(state, 'mark', [], todo));
    for (const child of token.children) {
      const href = child.type === 'link_open' ? child.attrGet('href') : null;
      if (href?.startsWith('/') && !href.startsWith('//')) links.push(href);
    }
  });

  return { html: md.renderer.render(tokens, md.options, env), title, lead: lead ?? '', ids, links };
}

/**
 * Links every page carries in its footer, in the page's language, with the other language's two
 * legal pages under them. The Support page is English only.
 */
export const FOOTER = {
  en: {
    main: [
      ['/support', 'Support'],
      ['/privacy', 'Privacy Policy'],
      ['/terms', 'Terms of Use'],
    ],
    other: {
      lang: 'pl',
      label: 'Po polsku:',
      links: [
        ['/pl/privacy', 'Polityka prywatności'],
        ['/pl/terms', 'Regulamin'],
      ],
    },
  },
  pl: {
    main: [
      ['/pl/privacy', 'Polityka prywatności'],
      ['/pl/terms', 'Regulamin'],
      ['/support', 'Pomoc (po angielsku)'],
    ],
    other: {
      lang: 'en',
      label: 'In English:',
      links: [
        ['/privacy', 'Privacy Policy'],
        ['/terms', 'Terms of Use'],
      ],
    },
  },
};

/** Every link the footer adds to a page in `lang`, for the build to check with the body's. */
export function footerLinks(lang) {
  const { main, other } = FOOTER[lang];
  return [...main, ...other.links].map(([href]) => href);
}

const anchors = (links) => links.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join(' · ');

/**
 * The app's icon (`assets/icon/`), sun by day and moon by night, following the reader's light or
 * dark setting as the icon on an iPhone does. Decorative: the site's name always sits beside it.
 */
function appIcon(size) {
  return (
    `<picture><source srcset="/icon-dark.svg" media="(prefers-color-scheme: dark)">` +
    `<img class="app-icon" src="/icon-light.svg" alt="" width="${size}" height="${size}"></picture>`
  );
}

/**
 * What the home page tells search engines and link previews (iMessage, WhatsApp, Slack): its lead
 * paragraph, and the app icon as the picture. Previews need absolute addresses.
 */
function homeMeta(lead) {
  if (!lead) return '';
  const description = escapeHtml(lead);
  return `  <meta name="description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${ORIGIN}/">
  <meta property="og:title" content="${SITE}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${ORIGIN}/og-image.png">
`;
}

/**
 * Each page's versions in every language, itself included, keyed by address: pages whose addresses
 * differ only by the language folder (`/terms`, `/pl/terms`) are one page in two languages. A page
 * with no translation (Support, the home page) is left out, as is the not-found page. `pages` holds
 * `{ path, lang }` for every page; each group lists English first.
 */
export function translationsOf(pages) {
  const groups = new Map();
  for (const { path, lang } of pages) {
    if (path === NOT_FOUND) continue;
    const key = lang === 'en' ? path : path.slice(lang.length + 1) || '/';
    groups.set(key, [...(groups.get(key) ?? []), { lang, path }]);
  }
  const byPath = new Map();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => (a.lang === 'en' ? -1 : b.lang === 'en' ? 1 : a.lang.localeCompare(b.lang)));
    for (const { path } of group) byPath.set(path, group);
  }
  return byPath;
}

/**
 * The links that tell search engines which address to index a page under (`canonical`) and, for a
 * translated page, where its other languages are (`hreflang`, English the default for any other
 * language). Search engines want full addresses here. The not-found page gets none.
 */
function indexLinks(path, translations) {
  if (path === NOT_FOUND) return '';
  const links = [`  <link rel="canonical" href="${ORIGIN}${path}">`];
  if (translations.length > 1) {
    for (const { lang, path: other } of translations) {
      links.push(`  <link rel="alternate" hreflang="${lang}" href="${ORIGIN}${other}">`);
    }
    const fallback = translations.find(({ lang }) => lang === 'en');
    if (fallback) links.push(`  <link rel="alternate" hreflang="x-default" href="${ORIGIN}${fallback.path}">`);
  }
  return `${links.join('\n')}\n`;
}

/**
 * A whole HTML document around a page's body. `path` is the address it is served at, `lead` the
 * page's first paragraph, `translations` its entry from `translationsOf`. Every page carries the
 * Smart App Banner: Safari on an iPhone shows a bar above the page that opens the app, or its App
 * Store page if it isn't installed.
 *
 * @param {{ body: string, title: string, lang: string, path: string, lead?: string,
 *   translations?: { lang: string, path: string }[] }} page
 */
export function layout({ body, title, lang, path, lead = '', translations = [] }) {
  const home = path === '/';
  const { main, other } = FOOTER[lang];
  const header = home
    ? `  <header>${appIcon(96)}</header>\n`
    : `  <header><a class="brand" href="/">${appIcon(28)}${SITE}</a></header>\n`;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}">
${home ? homeMeta(lead) : ''}  <title>${home ? SITE : `${escapeHtml(title)} · ${SITE}`}</title>
${indexLinks(path, translations)}  <link rel="icon" type="image/png" href="/favicon.png">
  <link rel="stylesheet" href="/style.css">
</head>
<body${home ? ' class="home"' : ''}>
${header}  <main>
${body.trimEnd()}
  </main>
  <footer>
    <nav>${anchors(main)}</nav>
    <p lang="${other.lang}">${escapeHtml(other.label)} ${anchors(other.links)}</p>
${home ? `    <p class="credit">${escapeHtml(APPLE_CREDIT)}</p>\n` : ''}  </footer>
</body>
</html>
`;
}

/**
 * The sitemap Search Console reads: the full address of every page in `paths` but the not-found
 * page's.
 */
export function sitemap(paths) {
  const urls = paths.filter((path) => path !== NOT_FOUND).map((path) => `  <url><loc>${ORIGIN}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

/**
 * What is wrong with the links between pages: each `/path` must be a page the build writes, and each
 * `/path#id` one of that page's heading ids. `pages` holds `{ path, ids, links }` for every page;
 * the not-found page (`/404`) is written but never linked to, so it is no target.
 */
export function checkLinks(pages) {
  const byPath = new Map(pages.filter((page) => page.path !== NOT_FOUND).map((page) => [page.path, page]));
  const problems = [];
  for (const page of pages) {
    for (const href of page.links) {
      const hash = href.indexOf('#');
      const target = byPath.get(hash < 0 ? href : href.slice(0, hash));
      if (!target) {
        problems.push(`${page.path}: ${href} — no such page`);
        continue;
      }
      if (hash < 0) continue;
      const id = decodeURIComponent(href.slice(hash + 1));
      if (!target.ids.includes(id)) problems.push(`${page.path}: ${href} — ${target.path} has no heading #${id}`);
    }
  }
  return problems;
}
