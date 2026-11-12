import type { SegmentedOption } from '../../components/SegmentedPicker/types';
import type { ThemePreference } from '../../lib/themePreference/types';
import { RELAY_DOMAIN } from './constants';

export const isRelayAddress = (email: string | undefined): email is string =>
  !!email && email.toLowerCase().endsWith(RELAY_DOMAIN);

export function appearanceLabel(appearances: SegmentedOption<ThemePreference>[], choice: ThemePreference) {
  return appearances.find((option) => option.value === choice)?.title ?? choice;
}
