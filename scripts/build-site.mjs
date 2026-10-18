#!/usr/bin/env node
/**
 * Builds shopping-loop.com from its Markdown into a folder that is uploaded, as is, to Cloudflare
 * Pages (task 31). The pages themselves come from `scripts/site/render.mjs`.
 *
 *   npm run site:build                     site/free → site/dist
 *   npm run site:build -- --draft          builds with placeholders left, marked, for a preview
 *   npm run site:build -- --src site/payed builds another set (it needs its own index.md and 404.md)
 *
 * Refuses to write anything while a `[[TODO` is left (unless `--draft`), while a link between pages
 * points at no page or no heading, or without `index.md` and `404.md`. Pages needs the 404 page:
 * without a top-level `404.html` it treats the site as a single-page app and answers every unknown
 * address with the home page.
 *
 * Preview with `npx --yes serve site/dist`, which, like Pages, serves `privacy.html` as `/privacy`.
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { checkLinks, findTodos, footerLinks, langOf, layout, renderPage, urlPathOf } from './site/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { values: args } = parseArgs({
  options: {
    src: { type: 'string', default: 'site/free' },
    out: { type: 'string', default: 'site/dist' },
    draft: { type: 'boolean', default: false },
  },
});
const SRC = path.resolve(ROOT, args.src);
const OUT = path.resolve(ROOT, args.out);

function fail(heading, lines) {
  console.error(`${heading}\n${lines.map((line) => `  ${line}`).join('\n')}`);
  process.exit(1);
}

const inside = (parent, child) => !path.relative(parent, child).startsWith('..') && path.relative(parent, child) !== '';
// The output folder is emptied first, so it must be a folder of its own inside the repo.
if (!inside(ROOT, OUT) || OUT === SRC || inside(OUT, SRC)) fail(`Refusing to empty ${OUT}:`, ['--out must be a folder inside the repo that holds no sources']);

const files = readdirSync(SRC, { recursive: true })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => file.endsWith('.md'))
  .sort();
const missing = ['index.md', '404.md'].filter((file) => !files.includes(file));
if (missing.length) fail(`${path.relative(ROOT, SRC)} is missing:`, missing);

const sources = files.map((file) => ({ file, markdown: readFileSync(path.join(SRC, file), 'utf8') }));

const todos = sources.flatMap(({ file, markdown }) =>
  findTodos(markdown).map(({ line, text }) => `${path.relative(ROOT, SRC)}/${file}:${line}  ${text}`),
);
if (todos.length && !args.draft) fail(`${todos.length} placeholder(s) left. Fill them in, or preview with --draft:`, todos);

const pages = sources.map(({ file, markdown }) => {
  const lang = langOf(file);
  const urlPath = urlPathOf(file);
  const { html, title, ids, links } = renderPage(markdown, { draft: args.draft });
  return { file, lang, path: urlPath, title, ids, links: [...links, ...footerLinks(lang)], html };
});

const problems = checkLinks(pages);
if (problems.length) fail('Broken links between pages:', problems);

rmSync(OUT, { recursive: true, force: true });
for (const page of pages) {
  const target = path.join(OUT, page.file.replace(/\.md$/, '.html'));
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, layout({ body: page.html, title: page.title, lang: page.lang, path: page.path }));
}
copyFileSync(path.join(ROOT, 'scripts/site/style.css'), path.join(OUT, 'style.css'));
// The launch emblem, not assets/icon.png: that is still Expo's template icon.
for (const file of ['emblem-day.svg', 'emblem-night.svg', 'emblem-day.png']) {
  copyFileSync(path.join(ROOT, 'assets/splash', file), path.join(OUT, file));
}
if (!existsSync(path.join(OUT, '404.html'))) fail('404.html was not written', [OUT]);

console.log(`Wrote ${pages.length} pages to ${path.relative(ROOT, OUT)}/${args.draft ? ' (draft)' : ''}:`);
for (const page of pages) console.log(`  ${page.path.padEnd(14)} ${page.title}`);
if (args.draft && todos.length) console.log(`\n${todos.length} placeholder(s) left, marked on the pages:\n${todos.map((todo) => `  ${todo}`).join('\n')}`);
