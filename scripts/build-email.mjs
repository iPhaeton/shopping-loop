#!/usr/bin/env node
/**
 * Writes both emails from their catalog (`supabase/templates/locales`):
 *   - the sign-in code email (`supabase/templates/otp-code.messages.ts`):
 *     - `supabase/templates/otp-code.html`, the template, every piece of text chosen by `.Data.locale`;
 *     - in `supabase/config.toml`, the `subject` line of the confirmation and magic_link templates, and
 *       no other line;
 *   - the invitation email (`supabase/templates/invite-email.messages.ts`, task 47):
 *     `supabase/functions/_shared/inviteEmail/` — `index.ts`, `constants.ts` and `types.ts` — which
 *     the two invitation functions import.
 *
 *   node scripts/build-email.mjs           writes them all
 *   node scripts/build-email.mjs --check   fails if any would change (part of npm run i18n:check)
 *
 * Completeness is per email: a language with any of an email's own messages untranslated is left
 * out of that email, which it then gets in English throughout, until
 * `node scripts/translate.mjs --catalog email` completes it. So an untranslated invitation never sends
 * a sign-in email back to English. After a write, restart the local stack
 * (`npx supabase stop && npx supabase start`) for GoTrue and the functions to read it. The sign-in
 * email reaches production only through the owner's `npx supabase config push`, the invitation only
 * through `npx supabase functions deploy`.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { BLOCKS, INVITE_BLOCKS, buildInviteModule, buildSubject, buildTemplate, replaceSubjects, toTemplate } from './email/render.mjs';
import { readCatalog } from './translate/po.mjs';
import { shippedLocales } from './translate/prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(ROOT, 'supabase/templates/locales');
const TEMPLATE = path.join(ROOT, 'supabase/templates/otp-code.html');
const CONFIG = path.join(ROOT, 'supabase/config.toml');
const INVITE_MODULE = path.join(ROOT, 'supabase/functions/_shared/inviteEmail');

/** Every block of the catalog, and the ones the invitation needs: its own and the shared footer. */
const ALL_BLOCKS = [...BLOCKS, ...INVITE_BLOCKS];
const INVITE_NEEDS = [...INVITE_BLOCKS, 'footer'];

const { values: args } = parseArgs({ options: { check: { type: 'boolean', default: false } } });
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

/** A catalog's messages by block: `{ subject: '…', … }`, an untranslated one as ''. English is the source. */
function messagesOf(locale) {
  const entries = readCatalog(read(path.join(CATALOG, locale, 'messages.po')));
  const byBlock = Object.fromEntries(entries.map(({ context, source, translation }) => [context, locale === 'en' ? source : translation]));
  const unknown = Object.keys(byBlock).filter((block) => !ALL_BLOCKS.includes(block));
  if (unknown.length) throw new Error(`${locale}: messages with no block: ${unknown.join(', ')}`);
  return byBlock;
}

const english = messagesOf('en');
const missing = ALL_BLOCKS.filter((block) => !english[block]);
if (missing.length) throw new Error(`The English catalog lacks ${missing.join(', ')}: run npm run i18n:extract.`);

const complete = [];
const inviteLanguages = [['en', english]];
const inviteInEnglish = [];
for (const locale of shippedLocales(read(path.join(ROOT, 'src/i18n/locales/constants.ts'))).filter((tag) => tag !== 'en')) {
  const messages = messagesOf(locale);
  const untranslated = BLOCKS.filter((block) => !messages[block]);
  if (untranslated.length) console.warn(`${locale}: left out, English throughout (${untranslated.join(', ')} untranslated)`);
  else complete.push([locale, messages]);
  if (INVITE_NEEDS.every((block) => messages[block])) inviteLanguages.push([locale, messages]);
  else inviteInEnglish.push(locale);
}
if (inviteInEnglish.length) {
  console.warn(`The invitation email is English for ${inviteInEnglish.length} languages, not yet translated: ${inviteInEnglish.join(', ')}`);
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
  ...Object.entries(buildInviteModule(inviteLanguages)).map(([name, text]) => [path.join(INVITE_MODULE, name), text]),
];

const stale = outputs.filter(([file, text]) => read(file) !== text).map(([file]) => path.relative(ROOT, file));
if (args.check) {
  if (stale.length) {
    console.error(`FAIL email: these would change — run \`node scripts/build-email.mjs\`:\n${stale.map((f) => `  ${f}`).join('\n')}`);
    process.exit(1);
  }
  console.log(
    `PASS email: otp-code.html, the two subjects and _shared/inviteEmail/ match the catalog (sign-in in ${complete.length} languages besides English, the invitation in ${inviteLanguages.length - 1})`
  );
} else {
  for (const [file, text] of outputs) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  console.log(
    `${stale.length ? `Wrote ${stale.join(', ')}` : 'Nothing changed'}: sign-in in ${complete.length} languages besides English, the invitation in ${inviteLanguages.length - 1}.`
  );
}
