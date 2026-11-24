import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  APP_STORE_URL,
  INVITE_BLOCKS,
  buildInviteModule,
  buildSubject,
  buildTemplate,
  choice,
  escapeHtml,
  inviteTemplates,
  privacyUrl,
  replaceSubjects,
  toInviteText,
  toTemplate,
} from './render.mjs';
import { LOCALES } from '../../src/i18n/locales/constants';
import { siteUrl } from '../../src/lib/siteLinks';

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

describe('the invitation email', () => {
  const english: Record<string, string> = {
    'invite-subject': '{name} invited you to a shopping list on ShoppingLoop',
    'invite-heading': "You're invited to a shopping list",
    'invite-intro': '{name} wants to share a shopping list with you on ShoppingLoop.',
    'invite-how': 'To answer, get the app and sign in with {email}. The invitation waits there for 30 days.',
    'invite-apple': "If you use Sign in with Apple, choose Share My Email, or the invitation won't find you.",
    'invite-button': 'Get ShoppingLoop',
    'invite-safety': "If you don't know {name}, you can ignore this email.",
    'invite-opt-out': "Don't want invitation emails? <0>Stop them for this address</0>.",
    'invite-privacy': 'Privacy Policy',
    'invite-opt-out-done': "Done. ShoppingLoop won't send invitation emails to this address again.",
    'invite-opt-out-invalid': "This link doesn't work. Open it again from the email, whole.",
    footer: 'This email was sent by ShoppingLoop. Questions? Write to <0>{address}</0>.',
  };

  it('keeps {name} and {email} as placeholders, in the blocks that carry them, and escapes only HTML', () => {
    expect(toInviteText('{name} & co <x>', { block: 'invite-subject', html: false })).toBe('{name} & co <x>');
    expect(toInviteText('{name} & co', { block: 'invite-intro', html: true })).toBe('{name} &amp; co');
    expect(toInviteText('Sign in with {email}.', { block: 'invite-how', html: true })).toBe('Sign in with {email}.');
  });

  it('turns each <0> into its own link in HTML, and keeps only the text in plain text', () => {
    expect(toInviteText(english['invite-opt-out'], { block: 'invite-opt-out', html: true })).toBe(
      'Don\'t want invitation emails? <a href="{optOutUrl}" style="color: #6e6e73;">Stop them for this address</a>.'
    );
    expect(toInviteText(english['invite-opt-out'], { block: 'invite-opt-out', html: false })).toBe(
      "Don't want invitation emails? Stop them for this address."
    );
    expect(toInviteText(english.footer, { block: 'footer', html: true })).toContain(
      '<a href="mailto:support@shopping-loop.com" style="color: #6e6e73; white-space: nowrap;">support@shopping-loop.com</a>.'
    );
    expect(toInviteText(english.footer, { block: 'footer', html: false })).toBe(
      'This email was sent by ShoppingLoop. Questions? Write to support@shopping-loop.com.'
    );
  });

  it('refuses a placeholder its block does not carry, a tag it has no link for, and a literal brace', () => {
    expect(() => toInviteText('Hi {email}', { block: 'invite-intro', html: true })).toThrow(/Unexpected \{email\} in invite-intro/);
    expect(() => toInviteText('Hi {name}', { block: 'invite-heading', html: false })).toThrow(/Unexpected \{name\}/);
    expect(() => toInviteText('Tap <0>here</0>', { block: 'invite-button', html: true })).toThrow(/Unknown tag <0>/);
    expect(() => toInviteText('Stop <1>them</1>', { block: 'invite-opt-out', html: true })).toThrow(/Unknown tag <1>/);
    expect(() => toInviteText("Code '{'here'}'", { block: 'invite-heading', html: true })).toThrow(/A brace/);
  });

  it('lays the HTML out in the sign-in email\'s frame, with a plain-text part from the same blocks', () => {
    const t = inviteTemplates('en', english);
    expect(t.subject).toBe('{name} invited you to a shopping list on ShoppingLoop');
    expect(t.html).toContain('<html lang="en">');
    expect(t.html).toContain('<title>{name} invited you to a shopping list on ShoppingLoop</title>');
    expect(t.html).toContain(`<a href="${APP_STORE_URL}" style="display: inline-block;`);
    expect(t.html).toContain('<div style="max-width: 480px; margin: 0 auto; padding: 24px 16px;">');
    expect(t.html).toMatch(/<hr [^>]*>\n\n {6}<p style="margin: 0 0 8px; font-size: 13px;[^"]*">Don't want/);
    expect(t.text).toContain(`Get ShoppingLoop\n${APP_STORE_URL}\n`);
    expect(t.text).toContain('Stop them for this address.\n{optOutUrl}\n');
    // The Privacy Policy is the line under the opt-out, its whole text a link.
    expect(t.html).toMatch(
      /Stop them for this address<\/a>\.<\/p>\n\s*<p style="margin: 0 0 8px;[^"]*"><a href="https:\/\/shopping-loop\.com\/privacy" style="color: #6e6e73;">Privacy Policy<\/a><\/p>\n\s*<p style="margin: 0;[^"]*">This email was sent/
    );
    expect(t.text).toContain('\n{optOutUrl}\n\nPrivacy Policy\nhttps://shopping-loop.com/privacy\n\nThis email was sent');
    expect(inviteTemplates('pl', english).html).toContain('<a href="https://shopping-loop.com/pl/privacy"');
    expect(t.text).not.toMatch(/<[a-z/]/);
    expect(t.optOutDone).toBe("Done. ShoppingLoop won't send invitation emails to this address again.");
  });

  it('writes one entry per language given, English first, and refuses a language missing a block', () => {
    const german = Object.fromEntries(Object.entries(english).map(([block, text]) => [block, `DE ${text}`]));
    const files = buildInviteModule([
      ['en', english],
      ['de', german],
    ]);
    expect(Object.keys(files).sort()).toEqual(['constants.ts', 'index.ts', 'types.ts']);
    expect(files['constants.ts']).toContain("export const INVITE_LOCALES = ['en', 'de'] as const;");
    expect(files['types.ts']).toContain("export type InviteLocale = 'en' | 'de';");
    expect(files['constants.ts']).toContain('<html lang="de">');
    expect(files['constants.ts']).toContain('DE {name} invited you');
    // The coding rules: types import nothing, so the constants importing them closes no cycle.
    expect(files['types.ts']).not.toMatch(/^import/m);
    expect(files['index.ts']).not.toMatch(/^(export )?(const [A-Z_]+ =|type |interface )/m);
    const partial = Object.fromEntries(Object.entries(english).filter(([block]) => block !== 'invite-how'));
    expect(() => inviteTemplates('fr', partial)).toThrow('fr: the invitation lacks invite-how');
    expect(INVITE_BLOCKS).toHaveLength(11);
  });

  it("links each language's Privacy Policy where the app's Account screen does", () => {
    for (const locale of LOCALES) expect(privacyUrl(locale)).toBe(siteUrl('privacy', locale));
    expect(privacyUrl('xx')).toBe(siteUrl('privacy', 'xx'));
  });
});
