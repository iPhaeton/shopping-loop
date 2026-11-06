import type { PSEUDO_LOCALE } from '../locales/constants';
import type { AppLocale } from '../locales/types';

/** What a dev link asks for: a catalog to show, or `device` to go back to the device's choice. */
export type DevLocaleTarget = AppLocale | typeof PSEUDO_LOCALE | 'device';
