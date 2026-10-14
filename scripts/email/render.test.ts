import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildSubject, buildTemplate, choice, escapeHtml, replaceSubjects, toTemplate } from './render.mjs';

/**
 * What `scripts/build-email.mjs` writes from the email's catalog. GoTrue renders it with Go
 * templates, so text from a translation must never become template syntax, and the English must
 * come out as task 27 shipped it.
 */
const ROOT = join(__dirname, '..', '..');

describe('toTemplate', () => {
  it('turns the placeholders and the tag into the template fields and the support link', () => {
    expect(toTemplate('Wir haben eine Anfrage für {email} erhalten.', { html: true })).toBe(
      'Wir haben eine Anfrage für {{ .Email }} erhalten.'
    );
    expect(toTemplate('Fragen? <0>{address}</0>.', { html: true })).toBe(
      'Fragen? <a href="mailto:support@shopping-loop.com" style="color: #6e6e73; white-space: nowrap;">support@shopping-loop.com</a>.'
    );
  });

  it('escapes HTML in the body, never in the subject, and leaves apostrophes as typed', () => {
    expect(toTemplate("Codes & <tags>, didn't", { html: true })).toBe("Codes &amp; &lt;tags&gt;, didn't");
    expect(toTemplate('Codes & co', { html: false })).toBe('Codes & co');
    expect(escapeHtml('"quoted" l’app')).toBe('"quoted" l’app');
  });

  it('refuses what would reach an inbox as template syntax or an unknown field', () => {
    expect(() => toTemplate("Code '{{' here", { html: true })).toThrow(/would open a template action/);
    expect(() => toTemplate('Hi {name}', { html: true })).toThrow(/Unexpected \{name\}/);
    expect(() => toTemplate('Tap <1>here</1>', { html: true })).toThrow(/Unknown tag <1>/);
    expect(() => toTemplate('For {email}', { html: false })).toThrow(/Unexpected \{email\}/);
  });
});

describe('choice', () => {
  it('is the bare English when no language is translated', () => {
    expect(choice([], 'Your code', '      ')).toBe('Your code');
  });

  it('puts one language per line, English last, every action trimming the space around it', () => {
    expect(choice([['de', 'Dein Code'], ['sr-Latn', 'Tvoj kod']], 'Your code', '  ')).toBe(
      [
        '',
        '    {{- if eq $l "de" -}} Dein Code',
        '    {{- else if eq $l "sr-Latn" -}} Tvoj kod',
        '    {{- else -}} Your code',
        '    {{- end -}}',
        '  ',
      ].join('\n')
    );
  });
});

describe('buildTemplate', () => {
  /** The template with every action rendered for `$l`, as GoTrue would: trims applied, comment dropped. */
  function render(template: string, locale: string) {
    const trimmed = template.replace(/\s*\{\{-\s*/g, '{{').replace(/\s*-\}\}\s*/g, '}}');
    return trimmed
      .replace(/^\{\{\/\*[\s\S]*?\*\/\}\}/, '')
      .replace(/\{\{ \$l := or \.Data\.locale "en"\}\}/, '')
      .replace(/\{\{if eq \$l "[^"]+"\}\}[\s\S]*?\{\{end\}\}/g, (block) => {
        const parts = block.split(/\{\{(?:if|else if|else|end)(?: eq \$l "([^"]+)")?\}\}/);
        // parts: '', locale, text, locale, text, …, undefined (else), english, undefined (end), ''
        for (let i = 1; i < parts.length - 2; i += 2) if (parts[i] === locale || parts[i] === undefined) return parts[i + 1];
        return '';
      });
  }

  const english = (text: string) => ({ english: text, branches: [] as [string, string][] });
  const texts = {
    subject: english('Your ShoppingLoop sign-in code'),
    heading: english('Your ShoppingLoop sign-in code'),
    intro: english('We got a request to sign in to ShoppingLoop with {{ .Email }}. Enter this code in the app:'),
    expiry: english('The code expires in one hour.'),
    safety: english("If you didn't ask for it, you can ignore this email. No one can sign in without the code."),
    footer: english(
      'This email was sent by ShoppingLoop. Questions? Write to <a href="mailto:support@shopping-loop.com" style="color: #6e6e73; white-space: nowrap;">support@shopping-loop.com</a>.'
    ),
  };
  /** Task 27's template, as it was committed before this step, without its comment. */
  const task27 = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your ShoppingLoop sign-in code</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #ffffff; color: #1c1c1e; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <div style="max-width: 480px; margin: 0 auto; padding: 24px 16px;">
      <h2 style="margin: 0 0 16px; font-size: 22px; line-height: 1.3;">Your ShoppingLoop sign-in code</h2>

      <p style="margin: 0 0 16px; font-size: 16px; line-height: 1.5;">We got a request to sign in to ShoppingLoop with {{ .Email }}. Enter this code in the app:</p>

      <p style="margin: 0 0 16px; font-size: 32px; font-weight: bold; letter-spacing: 6px;">{{ .Token }}</p>

      <p style="margin: 0 0 16px; font-size: 16px; line-height: 1.5;">The code expires in one hour.</p>

      <p style="margin: 0 0 16px; font-size: 16px; line-height: 1.5;">If you didn't ask for it, you can ignore this email. No one can sign in without the code.</p>

      <hr style="margin: 24px 0 16px; border: 0; border-top: 1px solid #e5e5ea;">

      <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #6e6e73;">This email was sent by ShoppingLoop. Questions? Write to <a href="mailto:support@shopping-loop.com" style="color: #6e6e73; white-space: nowrap;">support@shopping-loop.com</a>.</p>
    </div>
  </body>
</html>
`;

  it("renders task 27's English byte for byte, with no translations and with some", () => {
    expect(render(buildTemplate(texts, []), 'en')).toBe(task27);

    const translated = Object.fromEntries(
      Object.entries(texts).map(([block, { english: text }]) => [block, { english: text, branches: [['de', `DE ${block}`]] }])
    ) as typeof texts;
    const template = buildTemplate(translated, [['de', 'de']]);
    expect(render(template, 'en')).toBe(task27);
    expect(render(template, 'xx')).toBe(task27);
    expect(render(template, 'de')).toContain('<html lang="de">');
    expect(render(template, 'de')).toContain('<h2 style="margin: 0 0 16px; font-size: 22px; line-height: 1.3;">DE heading</h2>');
  });

  it('opens with the rationale as a Go comment, then the locale, with the code after both', () => {
    const template = buildTemplate(texts, []);
    expect(template.startsWith('{{/*')).toBe(true);
    const afterComment = template.slice(template.indexOf('*/ -}}') + '*/ -}}'.length);
    expect(afterComment.startsWith('\n{{ $l := or .Data.locale "en" -}}\n<!doctype html>')).toBe(true);
    expect(afterComment).toContain('{{ .Token }}');
    expect(template).not.toContain('<!--');
    expect(template.slice(0, template.indexOf('*/ -}}'))).not.toMatch(/\{\{ \./);
  });
});

describe('the subject', () => {
  it('is the bare English with no translations, and a chain otherwise, as a TOML literal string', () => {
    expect(buildSubject({ english: 'Your code', branches: [] })).toBe("subject = 'Your code'");
    expect(buildSubject({ english: 'Your code', branches: [['de', 'Dein Code'], ['fr', 'Votre code d’accès']] })).toBe(
      `subject = '{{ $l := or .Data.locale "en" }}{{ if eq $l "de" }}Dein Code{{ else if eq $l "fr" }}Votre code d’accès{{ else }}Your code{{ end }}'`
    );
  });

  it('refuses an ASCII apostrophe, which a literal string cannot hold', () => {
    expect(() => buildSubject({ english: 'Your code', branches: [['fr', "Votre code d'accès"]] })).toThrow(/apostrophe/);
  });

  it("replaces exactly the two templates' subject lines in config.toml and nothing else", () => {
    const toml = readFileSync(join(ROOT, 'supabase/config.toml'), 'utf8');
    const replaced: string = replaceSubjects(toml, "subject = 'X'");
    const before = toml.split('\n');
    const after = replaced.split('\n');
    const changed = after.flatMap((line, i) => (line === before[i] ? [] : [i]));
    expect(after).toHaveLength(before.length);
    expect(changed.map((i) => after[i])).toEqual(["subject = 'X'", "subject = 'X'"]);
    expect(changed.map((i) => before[i - 1])).toEqual(['[auth.email.template.confirmation]', '[auth.email.template.magic_link]']);
    expect(() => replaceSubjects('[auth.email.template.magic_link]\nsubject = "a"\n', "subject = 'X'")).toThrow(/found 1/);
  });
});
