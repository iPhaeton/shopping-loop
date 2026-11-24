#!/usr/bin/env node
/**
 * Writes the reasons iOS's permission alerts show, in every language, from the app catalog
 * (`native-locales/permissions.messages.ts`, task 46 step 3):
 *   - `native-locales/<tag>.json`, one per language whose two prompts are translated;
 *   - in app.json, `expo.locales`, which names those files, and the expo-speech-recognition plugin's
 *     `microphonePermission` and `speechRecognitionPermission`, which hold the English.
 *
 *   node scripts/build-native-locales.mjs           writes them
 *   node scripts/build-native-locales.mjs --check   fails if any would change (part of npm run i18n:check)
 *
 * A language with a prompt untranslated is left out, and iOS shows it the English until
 * `node scripts/translate.mjs --catalog app` completes it. Prebuild turns the files into each
 * `<tag>.lproj/InfoPlist.strings`, so a change reaches a phone only through
 * `npx expo prebuild --platform ios` and a new native build.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { FOLDER, buildNativeLocales, promptsOf } from './native-locales/render.mjs';
import { readCatalog } from './translate/po.mjs';
import { shippedLocales } from './translate/prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(ROOT, 'src/locales');
const OUTPUT = path.join(ROOT, FOLDER);
const APP_JSON = path.join(ROOT, 'app.json');

const { values: args } = parseArgs({ options: { check: { type: 'boolean', default: false } } });
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

const tags = shippedLocales(read(path.join(ROOT, 'src/i18n/locales/constants.ts')));
const catalogs = tags.map((tag) => [tag, promptsOf(readCatalog(read(path.join(CATALOG, tag, 'messages.po'))), tag)]);
const { files, appJson, leftOut } = buildNativeLocales(read(APP_JSON), catalogs);
if (leftOut.length) console.warn(`English for ${leftOut.length} languages, not yet translated: ${leftOut.join(', ')}`);

const outputs = [[APP_JSON, appJson], ...Object.entries(files).map(([name, text]) => [path.join(OUTPUT, name), text])];
const existing = existsSync(OUTPUT) ? readdirSync(OUTPUT).filter((name) => name.endsWith('.json')) : [];
const extra = existing.filter((name) => !(name in files)).map((name) => path.join(OUTPUT, name));

const stale = [...outputs.filter(([file, text]) => read(file) !== text).map(([file]) => file), ...extra].map((file) =>
  path.relative(ROOT, file)
);
const languages = `${Object.keys(files).length - 1} languages besides English`;
if (args.check) {
  if (stale.length) {
    console.error(`FAIL permission prompts: these would change — run \`node scripts/build-native-locales.mjs\`:\n${stale.map((f) => `  ${f}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`PASS permission prompts: app.json and ${FOLDER}/ match the catalog (${languages})`);
} else {
  mkdirSync(OUTPUT, { recursive: true });
  for (const [file, text] of outputs) writeFileSync(file, text);
  for (const file of extra) rmSync(file);
  console.log(`${stale.length ? `Wrote ${stale.join(', ')}` : 'Nothing changed'}: ${languages}.`);
}
