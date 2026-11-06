// One subpath per weight: the package index `require`s all sixteen files, and Metro would bundle
// every one of them.
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_500Medium } from '@expo-google-fonts/nunito-sans/500Medium';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { SourceSerif4_400Regular } from '@expo-google-fonts/source-serif-4/400Regular';

import { fonts } from '../../theme';

export const FONT_FILES = {
  [fonts.serif]: SourceSerif4_400Regular,
  [fonts.sans]: NunitoSans_400Regular,
  [fonts.sansMedium]: NunitoSans_500Medium,
  [fonts.sansSemiBold]: NunitoSans_600SemiBold,
};

/**
 * Auto re-checks at least this often, whether or not a switch is due: a polar day has none within
 * reach, the wall clock can be moved under a running timer, and `setTimeout` overflows past 24.8
 * days.
 */
export const RECHECK_MS = 60 * 60 * 1000;
