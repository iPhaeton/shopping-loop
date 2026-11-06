import { LOCALES, PSEUDO_LOCALE } from '../locales/constants';

export const TARGETS: ReadonlySet<string> = new Set([...LOCALES, PSEUDO_LOCALE, 'device']);
