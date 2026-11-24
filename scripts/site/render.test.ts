import {
  APP_STORE_ID,
  APPLE_CREDIT,
  checkLinks,
  findTodos,
  footerLinks,
  langOf,
  layout,
  renderPage,
  sitemap,
  slug,
  translationsOf,
  urlPathOf,
} from './render.mjs';

/**
 * What `scripts/build-site.mjs` writes to shopping-loop.com. The pages link to each other's headings
 * by GitHub's ids, so the ids must come out as GitHub makes them, and a broken link must stop the
 * build rather than reach the site.
 */

describe('slug', () => {
  it('makes the ids the pages already link to', () => {
    expect(slug('6. Reporting illegal content')).toBe('6-reporting-illegal-content');
    expect(slug('Data stored on your device')).toBe('data-stored-on-your-device');
    expect(slug('Dane przechowywane na Twoim urządzeniu')).toBe('dane-przechowywane-na-twoim-urządzeniu');
  });

  it('drops punctuation and keeps hyphens and letters of any script', () => {
    expect(slug("I didn't get my sign-in code.")).toBe('i-didnt-get-my-sign-in-code');
    expect(slug('Zażółć gęślą jaźń – über')).toBe('zażółć-gęślą-jaźń--über');
  });
});

describe('urlPathOf and langOf', () => {
  it('serves each file at its clean address', () => {
    expect(urlPathOf('index.md')).toBe('/');
    expect(urlPathOf('privacy.md')).toBe('/privacy');
    expect(urlPathOf('pl/terms.md')).toBe('/pl/terms');
    expect(urlPathOf('pl/index.md')).toBe('/pl/');
  });

  it('makes pages under pl/ Polish', () => {
    expect(langOf('pl/privacy.md')).toBe('pl');
    expect(langOf('privacy.md')).toBe('en');
    expect(langOf('plans.md')).toBe('en');
  });
});

describe('renderPage', () => {
  it('gives every heading its id, numbering a repeat, and takes the title from the first', () => {
    const page = renderPage('# Privacy Policy\n\n## Children\n\n### Children\n\n## Dane na urządzeniu\n');
    expect(page.title).toBe('Privacy Policy');
    expect(page.ids).toEqual(['privacy-policy', 'children', 'children-1', 'dane-na-urządzeniu']);
    expect(page.html).toContain('<h2 id="children">Children</h2>');
    expect(page.html).toContain('<h3 id="children-1">Children</h3>');
  });

  it('links the support address, and only that address', () => {
    const { html } = renderPage(
      'Write to **support@shopping-loop.com**. Codes come from no-reply@mail.shopping-loop.com.\n',
    );
    expect(html).toContain('<strong><a href="mailto:support@shopping-loop.com">support@shopping-loop.com</a></strong>');
    expect(html).toContain('from no-reply@mail.shopping-loop.com.');
    expect(html).not.toContain('mailto:no-reply');
  });

  it('never puts a link inside a link', () => {
    const { html } = renderPage('[support@shopping-loop.com](mailto:support@shopping-loop.com)\n');
    expect(html).toBe('<p><a href="mailto:support@shopping-loop.com">support@shopping-loop.com</a></p>\n');
  });

  it('shows raw HTML as text', () => {
    const { html } = renderPage('A <script>alert(1)</script> and <b>bold</b>.\n');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<b>');
  });

  it('leaves the (c) of a GDPR citation alone', () => {
    expect(renderPage('Art. 6(1)(c) GDPR\n').html).toContain('6(1)(c)');
  });

  it('collects links to this site as written, and no others', () => {
    const { links } = renderPage(
      '[a](/terms#6-reporting-illegal-content) [b](https://uodo.gov.pl) [c](/pl/privacy#dane-na-urządzeniu) [d](//evil.example)\n',
    );
    expect(links).toEqual(['/terms#6-reporting-illegal-content', '/pl/privacy#dane-na-urz%C4%85dzeniu']);
  });

  it('takes the lead from the first paragraph, as plain text', () => {
    expect(renderPage('# ShoppingLoop\n\nLists you **share**.\n\n- An item\n\nMore.\n').lead).toBe('Lists you share.');
    expect(renderPage('# Only a heading\n').lead).toBe('');
  });

  it('renders an image link, as the home page writes its App Store badge', () => {
    const { html, links } = renderPage('[![Download on the App Store](/app-store-badge.svg)](https://apps.apple.com/app/id6818991409)\n');
    expect(html).toBe(
      '<p><a href="https://apps.apple.com/app/id6818991409"><img src="/app-store-badge.svg" alt="Download on the App Store"></a></p>\n',
    );
    expect(links).toEqual([]);
  });

  it('marks placeholders only in a draft', () => {
    const markdown = 'Last updated: [[TODO: publication date]]\n';
    expect(renderPage(markdown).html).not.toContain('<mark>');
    expect(renderPage(markdown, { draft: true }).html).toContain('<mark>[[TODO: publication date]]</mark>');
  });
});

describe('findTodos', () => {
  it('reports each placeholder line, 1-based', () => {
    expect(findTodos('# Terms\n\nLast updated: [[TODO: date]]\n\nPhone: [[TODO: number\n  continued]]\n')).toEqual([
      { line: 3, text: 'Last updated: [[TODO: date]]' },
      { line: 5, text: 'Phone: [[TODO: number' },
    ]);
    expect(findTodos('# Done\n')).toEqual([]);
  });
});

describe('layout', () => {
  it('wraps a page in its language, with a title naming the site', () => {
    const html = layout({ body: '<h1 id="regulamin">Regulamin</h1>', title: 'Regulamin', lang: 'pl', path: '/pl/terms' });
    expect(html).toMatch(/^<!doctype html>\n<html lang="pl">/);
    expect(html).toContain('<title>Regulamin · ShoppingLoop</title>');
    expect(html).toContain('<a class="brand" href="/">');
    expect(html).toContain('<p lang="en">In English:');
  });

  it('gives the home page the bare name and the large icon, with no link to itself', () => {
    const html = layout({ body: '<h1>ShoppingLoop</h1>', title: 'ShoppingLoop', lang: 'en', path: '/' });
    expect(html).toContain('<title>ShoppingLoop</title>');
    expect(html).toContain('<body class="home">');
    expect(html).toContain('<img class="app-icon" src="/icon-light.svg" alt="" width="96" height="96">');
    expect(html).not.toContain('class="brand"');
  });

  it('switches the icon to the night one in dark mode', () => {
    const html = layout({ body: '<p>x</p>', title: 'Support', lang: 'en', path: '/support' });
    expect(html).toContain('<source srcset="/icon-dark.svg" media="(prefers-color-scheme: dark)">');
  });

  it('uses the app icon as the favicon', () => {
    const html = layout({ body: '<p>x</p>', title: 'Support', lang: 'en', path: '/support' });
    expect(html).toContain('<link rel="icon" type="image/png" href="/favicon.png">');
  });

  it('loads nothing from another domain', () => {
    // The canonical and hreflang links must be full addresses, so the site's own is the one allowed.
    const foreign = (html: string) =>
      [...html.matchAll(/(?:src|href)="((?:https?:)?\/\/[^"]*)"/g)]
        .map(([, url]) => url)
        .filter((url) => !url.startsWith('https://shopping-loop.com/'));
    const terms = layout({
      body: '<p>x</p>',
      title: 'Terms',
      lang: 'en',
      path: '/terms',
      translations: [
        { lang: 'en', path: '/terms' },
        { lang: 'pl', path: '/pl/terms' },
      ],
    });
    expect(foreign(terms)).toEqual([]);
    const home = layout({ body: '<p>x</p>', title: 'ShoppingLoop', lang: 'en', path: '/', lead: 'Lists.' });
    expect(foreign(home)).toEqual([]);
    expect(foreign('<img src="//cdn.example/a.png"><a href="https://shopping-loop.com.evil.example/">')).toEqual([
      '//cdn.example/a.png',
      'https://shopping-loop.com.evil.example/',
    ]);
  });

  it('names its own address as the one to index, on every page but the not-found page', () => {
    expect(layout({ body: '<p>x</p>', title: 'ShoppingLoop', lang: 'en', path: '/', lead: 'Lists.' })).toContain(
      '<link rel="canonical" href="https://shopping-loop.com/">',
    );
    expect(layout({ body: '<p>x</p>', title: 'Support', lang: 'en', path: '/support' })).toContain(
      '<link rel="canonical" href="https://shopping-loop.com/support">',
    );
    const notFound = layout({ body: '<p>x</p>', title: 'Page not found', lang: 'en', path: '/404' });
    expect(notFound).not.toContain('rel="canonical"');
    expect(notFound).not.toContain('hreflang');
  });

  it('points a translated page at each of its languages, English the default', () => {
    const translations = [
      { lang: 'en', path: '/privacy' },
      { lang: 'pl', path: '/pl/privacy' },
    ];
    const links = [
      '  <link rel="alternate" hreflang="en" href="https://shopping-loop.com/privacy">',
      '  <link rel="alternate" hreflang="pl" href="https://shopping-loop.com/pl/privacy">',
      '  <link rel="alternate" hreflang="x-default" href="https://shopping-loop.com/privacy">',
    ].join('\n');
    const polish = layout({ body: '<p>x</p>', title: 'Polityka prywatności', lang: 'pl', path: '/pl/privacy', translations });
    expect(polish).toContain(`<link rel="canonical" href="https://shopping-loop.com/pl/privacy">\n${links}\n`);
    expect(layout({ body: '<p>x</p>', title: 'Privacy Policy', lang: 'en', path: '/privacy', translations })).toContain(links);
    expect(layout({ body: '<p>x</p>', title: 'Support', lang: 'en', path: '/support' })).not.toContain('hreflang');
  });

  it("puts Safari's App Store banner on every page", () => {
    for (const path of ['/', '/support', '/pl/privacy']) {
      const html = layout({ body: '<p>x</p>', title: 'x', lang: path.startsWith('/pl') ? 'pl' : 'en', path, lead: 'Lists.' });
      expect(html).toContain(`<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}">`);
    }
  });

  it('describes the home page alone, from its lead, for search and link previews', () => {
    const home = layout({ body: '<p>x</p>', title: 'ShoppingLoop', lang: 'en', path: '/', lead: 'Lists you "share" & sync.' });
    expect(home).toContain('<meta name="description" content="Lists you &quot;share&quot; &amp; sync.">');
    expect(home).toContain('<meta property="og:description" content="Lists you &quot;share&quot; &amp; sync.">');
    expect(home).toContain('<meta property="og:image" content="https://shopping-loop.com/og-image.png">');
    const support = layout({ body: '<p>x</p>', title: 'Support', lang: 'en', path: '/support', lead: 'Help.' });
    expect(support).not.toContain('name="description"');
    expect(support).not.toContain('og:');
  });

  it("credits Apple's trademarks once, on the home page that shows the badge", () => {
    const home = layout({ body: '<p>x</p>', title: 'ShoppingLoop', lang: 'en', path: '/', lead: 'Lists.' });
    expect(home).toContain(`<p class="credit">${APPLE_CREDIT}</p>`);
    expect(layout({ body: '<p>x</p>', title: 'Terms', lang: 'en', path: '/terms' })).not.toContain('Apple Inc.');
  });
});

describe('translationsOf', () => {
  it('pairs pages that differ only by the language folder, English first, and leaves single pages out', () => {
    const translations = translationsOf([
      { path: '/404', lang: 'en' },
      { path: '/', lang: 'en' },
      { path: '/pl/privacy', lang: 'pl' },
      { path: '/pl/terms', lang: 'pl' },
      { path: '/privacy', lang: 'en' },
      { path: '/support', lang: 'en' },
      { path: '/terms', lang: 'en' },
    ]);
    const privacy = [
      { lang: 'en', path: '/privacy' },
      { lang: 'pl', path: '/pl/privacy' },
    ];
    expect([...translations.keys()].sort()).toEqual(['/pl/privacy', '/pl/terms', '/privacy', '/terms']);
    expect(translations.get('/privacy')).toEqual(privacy);
    expect(translations.get('/pl/privacy')).toEqual(privacy);
    expect(translations.get('/pl/terms')).toEqual([
      { lang: 'en', path: '/terms' },
      { lang: 'pl', path: '/pl/terms' },
    ]);
  });

  it('pairs a translated home page with the home page', () => {
    const translations = translationsOf([
      { path: '/', lang: 'en' },
      { path: '/pl/', lang: 'pl' },
    ]);
    expect(translations.get('/pl/')).toEqual([
      { lang: 'en', path: '/' },
      { lang: 'pl', path: '/pl/' },
    ]);
  });
});

describe('sitemap', () => {
  it('lists every page by its full address, but the not-found page', () => {
    expect(sitemap(['/404', '/', '/pl/terms', '/support'])).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        '  <url><loc>https://shopping-loop.com/</loc></url>\n' +
        '  <url><loc>https://shopping-loop.com/pl/terms</loc></url>\n' +
        '  <url><loc>https://shopping-loop.com/support</loc></url>\n' +
        '</urlset>\n',
    );
  });
});

describe('checkLinks', () => {
  const pages = [
    { path: '/', ids: ['shoppingloop'], links: ['/support', '/privacy#data-stored-on-your-device'] },
    { path: '/privacy', ids: ['privacy-policy', 'data-stored-on-your-device'], links: [] },
    { path: '/pl/privacy', ids: ['dane-przechowywane-na-twoim-urządzeniu'], links: ['/'] },
    { path: '/support', ids: ['support'], links: ['/pl/privacy#dane-przechowywane-na-twoim-urz%C4%85dzeniu'] },
    { path: '/404', ids: ['page-not-found'], links: ['/'] },
  ];

  it('passes links to pages and headings that exist, encoded or not', () => {
    expect(checkLinks(pages)).toEqual([]);
  });

  it('reports a missing page, a missing heading, and a link to the 404 page', () => {
    const broken = [...pages, { path: '/terms', ids: ['terms'], links: ['/suport', '/privacy#children', '/404'] }];
    expect(checkLinks(broken)).toEqual([
      '/terms: /suport — no such page',
      '/terms: /privacy#children — /privacy has no heading #children',
      '/terms: /404 — no such page',
    ]);
  });

  it("checks the footer's links too", () => {
    expect(footerLinks('en')).toEqual(['/support', '/privacy', '/terms', '/pl/privacy', '/pl/terms']);
    expect(footerLinks('pl')).toEqual(['/pl/privacy', '/pl/terms', '/support', '/privacy', '/terms']);
  });
});
