import type { Locale } from 'expo-localization';

import { SUPPORTED } from './constants';
import type { AppLocale } from './types';

/** Whether `tag` is one of the shipped catalogs — never `pseudo`, which only a dev build can show. */
export function isAppLocale(tag: string): tag is AppLocale {
  return SUPPORTED.has(tag);
}

/**
 * The catalog for the device's languages, in the order the person ranked them: the first that maps
 * to a catalog wins, and with none, English. There is no cross-language fallback — Bosnian does not
 * get Croatian — because a near neighbour read as a mistake is worse than plain English.
 *
 * Portuguese is Portugal's whichever Portuguese the device asks for. Norwegian arrives as `no`,
 * `nb` or `nn`, and Bokmål serves all three. Serbian is Latin only when the device says so; plain
 * `sr` is Cyrillic, as it is in Serbia's own standard.
 */
export function pickLocale(
  locales: readonly Pick<Locale, 'languageCode' | 'languageScriptCode'>[]
): AppLocale {
  for (const { languageCode, languageScriptCode } of locales) {
    const code = languageCode?.toLowerCase();
    if (!code) continue;

    if (code === 'pt') return 'pt-PT';
    if (code === 'no' || code === 'nb' || code === 'nn') return 'nb';
    if (code === 'sr') return languageScriptCode === 'Latn' ? 'sr-Latn' : 'sr-Cyrl';
    if (SUPPORTED.has(code)) return code as AppLocale;
  }
  return 'en';
}
