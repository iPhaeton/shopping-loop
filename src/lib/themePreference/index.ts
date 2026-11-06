import AsyncStorage from '@react-native-async-storage/async-storage';

import { inOrder } from '../storageQueue';
import { DEFAULT, KEY, VERSION } from './constants';
import type { ThemePreference } from './types';

const isPreference = (value: unknown): value is ThemePreference =>
  value === 'auto' || value === 'day' || value === 'night';

/**
 * Never rejects. Absent, unreadable, and anything this version does not recognise all come back as
 * the default — a theme is not worth a startup failure.
 */
export async function readThemePreference(): Promise<ThemePreference> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT;

    const stored = JSON.parse(raw) as { v?: unknown; preference?: unknown };
    if (stored.v !== VERSION) return DEFAULT;
    return isPreference(stored.preference) ? stored.preference : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function writeThemePreference(preference: ThemePreference): Promise<void> {
  return inOrder(() => AsyncStorage.setItem(KEY, JSON.stringify({ v: VERSION, preference })));
}
