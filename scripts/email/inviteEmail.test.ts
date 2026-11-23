import { siteUrl } from '../../src/lib/siteLinks';
import { INVITE_LOCALES, optOutAnswer, renderInviteEmail } from '../../supabase/functions/_shared/inviteEmail.generated';

/**
 * The invitation email as `invite-by-email` renders it, from the module `scripts/build-email.mjs`
 * generates. The inviter's name and the invited address are typed by people, so they must never
 * become markup, a header line or an unbounded subject (task 47 step 3).
 */
const OPT_OUT = 'https://example.supabase.co/functions/v1/invite-email-opt-out?a=ab12&s=sig_-x&l=en';
const render = (values: Partial<Parameters<typeof renderInviteEmail>[0]> = {}) =>
  renderInviteEmail({ locale: 'en', name: 'Maya', email: 'anna@example.test', optOutUrl: OPT_OUT, ...values });

describe('renderInviteEmail', () => {
  it('fills the English with the name, the address and both links, leaving no placeholder', () => {
    const { subject, html, text } = render();
    expect(subject).toBe('Maya invited you to a shopping list on ShoppingLoop');
    expect(html).toContain('<title>Maya invited you to a shopping list on ShoppingLoop</title>');
    expect(html).toContain('sign in with anna@example.test.');
    expect(text).toContain('Maya wants to share a shopping list with you on ShoppingLoop.');
    for (const part of [subject, html, text]) expect(part).not.toMatch(/\{(name|email|optOutUrl)\}/);
    expect(html).toContain('<a href="https://apps.apple.com/app/id6818991409"');
    expect(text).toContain('\nhttps://apps.apple.com/app/id6818991409\n');
    // An `&` in an attribute is written `&amp;`; the plain text keeps the URL as it is.
    expect(html).toContain(`<a href="${OPT_OUT.replace(/&/g, '&amp;')}" style="color: #6e6e73;">`);
    expect(text).toContain(`\n${OPT_OUT}\n`);
  });

  it('escapes a name and an address in the HTML, never in the subject or the plain text', () => {
    const { subject, html, text } = render({ name: '<b>Ann & "Co"</b>', email: 'a<i>@example.test' });
    expect(html).toContain('&lt;b&gt;Ann &amp; &quot;Co&quot;&lt;/b&gt; wants to share');
    expect(html).toContain('sign in with a&lt;i&gt;@example.test.');
    expect(html).not.toContain('<b>');
    expect(html).not.toContain('<i>');
    expect(subject).toBe('<b>Ann & "Co"</b> invited you to a shopping list on ShoppingLoop');
    expect(text).toContain('If you don\'t know <b>Ann & "Co"</b>, you can ignore this email.');
  });

  it('cuts a name to 40 code points and adds …, counting an emoji as one', () => {
    const name = `😀${'x'.repeat(59)}`;
    const cut = `😀${'x'.repeat(39)}…`;
    const { subject, html, text } = render({ name });
    expect(subject).toBe(`${cut} invited you to a shopping list on ShoppingLoop`);
    expect(html).toContain(`${cut} wants to share`);
    expect(text).toContain(`If you don't know ${cut}, you can ignore this email.`);
    expect(render({ name: 'y'.repeat(40) }).subject.startsWith(`${'y'.repeat(40)} invited`)).toBe(true);
  });

  it('strips control characters from both values everywhere, the subject included', () => {
    const { subject, html, text } = render({ name: 'Ann\r\nBcc: x@example.test\u0000', email: 'anna@example.test\u0007' });
    expect(subject).toBe('AnnBcc: x@example.test invited you to a shopping list on ShoppingLoop');
    for (const part of [subject, html, text]) expect(part).not.toMatch(/[\u0000\u0007\r]/);
    expect(text).toContain('sign in with anna@example.test.');
  });

  it('never fills a value that itself reads like a placeholder', () => {
    expect(render({ name: '{email}' }).subject).toBe('{email} invited you to a shopping list on ShoppingLoop');
  });

  // Which languages are translated changes with each translation run, so neither case names one:
  // `pl` stood for "not translated" until task 47 step 4 translated the invitation.
  it('sends a translated language in that language, and English for any other or none', () => {
    const english = render();
    for (const locale of ['xx', null, undefined, 'pseudo']) expect(render({ locale })).toEqual(english);
    expect(INVITE_LOCALES[0]).toBe('en');
    for (const locale of INVITE_LOCALES.filter((l) => l !== 'en')) {
      const { subject, html } = render({ locale });
      expect(html).toContain(`<html lang="${locale}">`);
      expect(subject).not.toBe(english.subject);
      expect(subject).toContain('Maya');
    }
  });

  it("links the Privacy Policy in every language, to that language's page, in both parts", () => {
    expect(render().html).toContain('<a href="https://shopping-loop.com/privacy" style="color: #6e6e73;">Privacy Policy</a>');
    for (const locale of INVITE_LOCALES) {
      const { html, text } = render({ locale });
      const url = siteUrl('privacy', locale);
      expect(html).toContain(`<a href="${url}" style="color: #6e6e73;">`);
      expect(text).toContain(`\n${url}\n`);
    }
  });
});

describe('optOutAnswer', () => {
  it("is the opt-out function's two lines, in English where the language is not here", () => {
    expect(optOutAnswer('en', 'done')).toBe("Done. ShoppingLoop won't send invitation emails to this address again.");
    expect(optOutAnswer('xx', 'invalid')).toBe("This link doesn't work. Open it again from the email, whole.");
    expect(optOutAnswer(null, 'done')).toBe(optOutAnswer('en', 'done'));
  });
});
