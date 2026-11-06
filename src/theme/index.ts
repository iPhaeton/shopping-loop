import type { Palette, ThemeName } from './types';

/**
 * The two Quiet Horizon palettes — `day`, and `night` ("Moonlit"). Same keys in both, named for the
 * role a color plays rather than what it looks like, so a component never needs to know which theme
 * it is in. Read at render through `useTheme()`/`themedStyles` (`src/state/ThemeContext/index.tsx`), never
 * at import: a module-scope `StyleSheet.create` would freeze whichever palette was current then.
 *
 * The sky-to-sun rows were sampled from the Lists mockups (a compressed PNG, so close approximations);
 * `divider` is the exact value the List detail mockups were drawn with. `bands`, `celestial`, the
 * switch, and `iconButtonFill` are first used in task 20 step 3, which built `ListsScreen` to the
 * mockup.
 */

export const day: Palette = {
  skyTop: '#dee6f0',
  skyHorizon: '#e6e4f0',
  surface: '#f6f6fa',
  surfaceOutline: '#ffffff',
  bannerSurface: '#f8f8fc',
  cardFill: 'rgba(246,246,250,0.74)',
  fieldFill: '#fcfcfd',
  fieldOutline: '#e2e2e8',
  controlFill: 'rgba(44,47,78,0.06)',
  text: '#2c2f4e',
  textMuted: '#75778f',
  textSecondary: '#5d5f7a',
  primary: '#2e3460',
  onPrimary: '#f7f4fb',
  primaryDisabled: '#989fb6',
  outline: '#a6abbc',
  switchTrack: '#c8c8d6',
  switchKnob: '#fefefe',
  celestial: '#feecd2',
  bands: ['#e4d8ea', '#d0c4e0', '#b2a8d2', '#5e5a92', '#4a4e82', '#2e3460'],
  iconButtonFill: 'rgba(255,255,255,0.55)',
  iconButtonFillInverse: 'rgba(255,255,255,0.14)',
  bandRim: 'rgba(255,255,255,0.22)',
  divider: 'rgba(44,47,78,0.11)',
  barShadow: 'rgba(44,47,78,0.14)',
  error: '#b3261e',
  onError: '#ffffff',
};

export const night: Palette = {
  skyTop: '#10162e',
  skyHorizon: '#161c3a',
  surface: '#282e48',
  surfaceOutline: '#4a4f64',
  bannerSurface: '#343c68',
  cardFill: 'rgba(40,46,72,0.74)',
  fieldFill: '#1e2440',
  fieldOutline: '#4a4f64',
  controlFill: 'rgba(255,255,255,0.06)',
  text: '#eef0fa',
  textMuted: '#a9aecb',
  textSecondary: '#a9aecb',
  primary: '#e6e2fa',
  onPrimary: '#1b2137',
  primaryDisabled: '#666880',
  outline: '#5f6376',
  switchTrack: '#40445c',
  switchKnob: '#e8eaf4',
  celestial: '#f8f9fd',
  bands: ['#56628a', '#465276', '#384264', '#2c3452', '#202842', '#161c30'],
  iconButtonFill: 'rgba(255,255,255,0.12)',
  iconButtonFillInverse: 'rgba(255,255,255,0.12)',
  bandRim: 'rgba(255,255,255,0.1)',
  divider: 'rgba(255,255,255,0.09)',
  barShadow: 'rgba(0,0,0,0)',
  error: '#ff9b90',
  onError: '#1b2137',
};

/**
 * Google's own "G", the same in both themes — its branding asks for the four colours as they are.
 * Not part of `Palette` for that reason.
 */
export const google = {
  blue: '#4285f4',
  green: '#34a853',
  yellow: '#fbbc05',
  red: '#ea4335',
};

/**
 * The `STAGING` pill's colours (`StagingMarker`), the same in both themes. The pill is for testers
 * and is not part of the design, so these are not part of `Palette`.
 */
export const staging = {
  fill: '#FFB300',
  ink: '#1A1A1A',
};

export const palettes: Record<ThemeName, Palette> = { day, night };

/**
 * One family per weight, named as `ThemeProvider` loads them. Set the family and leave `fontWeight`
 * out: Android does not pick a weight inside a custom family, it just renders the one it was given.
 * Both themes use the same fonts.
 */
export const fonts = {
  /** Screen titles. */
  serif: 'SourceSerif4_400Regular',
  sans: 'NunitoSans_400Regular',
  sansMedium: 'NunitoSans_500Medium',
  sansSemiBold: 'NunitoSans_600SemiBold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  /** Cards and notice cards — the rounder cousin of a pill, for content more than a line tall. */
  lg: 20,
  pill: 999,
};
