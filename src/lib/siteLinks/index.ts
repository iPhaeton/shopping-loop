/** The public website, built from `site/free/` (task 31). */
export const SITE = 'https://shopping-loop.com';

export type SitePage = 'privacy' | 'terms' | 'support';

/**
 * The page's address for an app catalog. Only the Privacy Policy and the Terms have a Polish version;
 * Support is English-only on purpose, and every other language gets the English pages (task 32).
 */
export function siteUrl(page: SitePage, locale: string): string {
  return locale === 'pl' && page !== 'support' ? `${SITE}/pl/${page}` : `${SITE}/${page}`;
}
