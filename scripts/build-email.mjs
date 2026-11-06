#!/usr/bin/env node
/**
 * Writes the sign-in code email from its catalog (`supabase/templates/locales`, declared in
 * `supabase/templates/otp-code.messages.ts`):
 *   - `supabase/templates/otp-code.html`, the template, every piece of text chosen by `.Data.locale`;
 *   - in `supabase/config.toml`, the `subject` line of the confirmation and magic_link templates, and
 *     no other line.
 *
 *   node scripts/build-email.mjs           writes both
 *   node scripts/build-email.mjs --check   fails if either would change (part of npm run i18n:check)
 *
 * A language with any message untranslated is left out, so its email stays English throughout until
 * `node scripts/translate.mjs --catalog email` completes it. After a write, restart the local stack
 * (`npx supabase stop && npx supabase start`) for GoTrue to read it. Production gets it only through
 * the owner's `npx supabase config push`.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { BLOCKS, buildSubject, buildTemplate, replaceSubjects, toTemplate } from './email/render.mjs';
import { readCatalog } from './translate/po.mjs';
import { shippedLocales } from './translate/prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(ROOT, 'supabase/templates/locales');
const TEMPLATE = path.join(ROOT, 'supabase/templates/otp-code.html');
const CONFIG = path.join(ROOT, 'supabase/config.toml');

const { values: args } = parseArgs({ options: { check: { type: 'boolean', default: false } } });
const read = (file) => readFileSync(file, 'utf8');

/** A catalog's messages by block: `{ subject: '…', … }`, an untranslated one as ''. English is the source. */
function messagesOf(locale) {
  const entries = readCatalog(read(path.join(CATALOG, locale, 'messages.po')));
  const byBlock = Object.fromEntries(entries.map(({ context, source, translation }) => [context, locale === 'en' ? source : translation]));
  const unknown = Object.keys(byBlock).filter((block) => !BLOCKS.includes(block));
  if (unknown.length) throw new Error(`${locale}: messages with no block: ${unknown.join(', ')}`);
  return byBlock;
}

const english = messagesOf('en');
const missing = BLOCKS.filter((block) => !english[block]);
if (missing.length) throw new Error(`The English catalog lacks ${missing.join(', ')}: run npm run i18n:extract.`);

const complete = [];
for (const locale of shippedLocales(read(path.join(ROOT, 'src/i18n/locales/constants.ts'))).filter((tag) => tag !== 'en')) {
  const messages = messagesOf(locale);
  const untranslated = BLOCKS.filter((block) => !messages[block]);
  if (untranslated.length) console.warn(`${locale}: left out, English throughout (${untranslated.join(', ')} untranslated)`);
  else complete.push([locale, messages]);
}

/** Each block in template form, English and per language. The subject is plain text, the rest HTML. */
const texts = Object.fromEntries(
  BLOCKS.map((block) => {
    const html = block !== 'subject';
    return [
      block,
      {
        english: toTemplate(english[block], { html }),
        branches: complete.map(([locale, messages]) => [locale, toTemplate(messages[block], { html })]),
      },
    ];
  })
);
// The <title> is HTML: the subject's text, escaped as body text is.
const title = {
  english: toTemplate(english.subject, { html: true }),
  branches: complete.map(([locale, messages]) => [locale, toTemplate(messages.subject, { html: true })]),
};

const outputs = [
  [TEMPLATE, buildTemplate({ ...texts, subject: title }, complete.map(([locale]) => [locale, locale]))],
  [CONFIG, replaceSubjects(read(CONFIG), buildSubject(texts.subject))],
];

const stale = outputs.filter(([file, text]) => read(file) !== text).map(([file]) => path.relative(ROOT, file));
if (args.check) {
  if (stale.length) {
    console.error(`FAIL email: these would change — run \`node scripts/build-email.mjs\`:\n${stale.map((f) => `  ${f}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`PASS email: otp-code.html and the two subjects match the catalog (${complete.length} languages besides English)`);
} else {
  for (const [file, text] of outputs) writeFileSync(file, text);
  console.log(`${stale.length ? `Wrote ${stale.join(' and ')}` : 'Nothing changed'}: ${complete.length} languages besides English.`);
}
