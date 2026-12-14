---
id: theme-tokens-only
title: Every color and font comes from src/theme/index.ts, read at render through themedStyles — no literals, no module-scope palette, no fontWeight, no orphaned token
type: convention
status: current
tags: [styling, theme, fonts, contrast]
sources: [ai/tasks/1/implementation-log-step-1.md, ai/tasks/2/implementation-log-step-2.md, ai/tasks/20-ux/description-step-1.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/20-ux/implementation-log-step-2.md, ai/tasks/20-ux/implementation-log-step-3.md, ai/tasks/20-ux/implementation-log-step-4.md, ai/tasks/20-ux/description-step-5.md, ai/tasks/20-ux/implementation-log-step-5.md, src/state/bands/index.test.ts, src/theme/index.test.ts, ai/tasks/35-testflight-staging/implementation-log-step-2.md, ai/tasks/36-ai-chat/implementation-log-step-2.md, ai/tasks/49-item-notes/implementation-log-step-2.md, 595b895]
last_verified: 2026-11-29
verify: for k in $(sed -n '/^export type Palette = {/,/^};/p' src/theme/types.ts | grep -oE '^  [a-zA-Z]+:' | tr -d ' :'); do grep -rqE "colors\.$k\b" src --include='*.ts' --include='*.tsx' --exclude-dir=theme --exclude='*.test.*' || exit 1; done; for g in fonts spacing radius; do for k in $(sed -n "/^export const $g = {/,/^};/p" src/theme/index.ts | grep -oE '^  [a-zA-Z]+:' | tr -d ' :'); do grep -rqE "$g\.$k\b" src --include='*.ts' --include='*.tsx' --exclude-dir=theme --exclude='*.test.*' || exit 1; done; done; test -z "$(grep -rnE '#[0-9a-fA-F]{3,8}|rgba?\(' src --include='*.ts' --include='*.tsx' | grep -v src/theme/index.ts)" && test "$(grep -rlE '^[^*/]*StyleSheet\.create' src --include='*.ts' --include='*.tsx' | grep -v '\.test\.')" = src/state/ThemeContext/themedStyles.ts && ! grep -rq 'fontWeight' src --include='*.tsx' --include='styles.ts' && ! grep -rqE "from '@expo-google-fonts/[a-z0-9-]+'" src && ! grep -q 'export const colors' src/theme/index.ts && [ "$(grep -c "'#2e3460'" src/theme/index.ts)" = 2 ] && grep -q "(\['text', 'textSecondary', 'error', 'primary'\] as const)" src/theme/index.test.ts && grep -q 'ink={band.ink}' src/components/ItemRow/index.tsx && ! grep -q 'colors\.' src/components/ItemRow/ItemNote/styles.ts
related: [queries-go-through-a11y-labels, theme-reaches-native-surfaces, recycled-text-input-keeps-letter-spacing, phone-is-the-product, theme-provider-suites-fake-the-clock, supabase-target-picked-at-runtime]
indexed: false
---

> **Not in `INDEX.md`, still true.** The audit enforces the rule by itself: the `verify:` sweeps
> `src/` on every run, so breaking it fails `npm run kb:audit` whether or not anybody read this
> first. Reached from [queries-go-through-a11y-labels](queries-go-through-a11y-labels.md) and
> [theme-reaches-native-surfaces](theme-reaches-native-surfaces.md).

[src/theme/index.ts](../../../src/theme/index.ts) is the only file in `src/` holding a color literal, hex or
`rgba()`. Since task 20 step 1 it exports **two palettes with identical, role-named keys** —
`day` and `night` ("Moonlit"), typed `Palette`, gathered in `palettes` — plus `fonts`, `spacing`, and
`radius` (`lg: 20` for cards and notice cards, `pill: 999`). A shadow's color is a token too:
`boxShadow` reads `barShadow`, which is fully transparent at night. **There is no `colors` export
any more**, on purpose: a module-scope `StyleSheet.create({ … colors.x … })` froze whichever palette
was current at import. Two color exports sit outside `Palette`, the same in both themes: `google`,
the G's four brand colours, because Google's branding asks for them as they are, and `staging`, the
testers' `STAGING` pill ([supabase-target-picked-at-runtime](supabase-target-picked-at-runtime.md)),
because it is not part of the design. A colour that is not design goes there, never into `Palette`
and never as a literal in its component.

**Colors are read at render, through one pattern.** `themedStyles(factory)` in
[themedStyles.ts](../../../src/state/ThemeContext/themedStyles.ts), at module scope in place of
`StyleSheet.create`, returns a hook; `const styles = useStyles()` at render. It builds once per
palette and caches. An inline color (a `placeholderTextColor`, an `ActivityIndicator`) reads
`useTheme().colors`. Two consequences:

- `useStyles()` is a hook, so it goes **before any early return** — first in the component.
- **Key nothing by theme.** A switch must only change the context value: `NavigationContainer`, the
  providers, open editors, drafts, scroll positions and the stack all survive it.

The context default is the day palette rather than a throw for a missing provider — that is what lets
every screen suite render without a `ThemeProvider`, never wait on fonts, and never depend on the
time of day: it stays a fixed Day although the provider's own default is now Auto
([theme-provider-suites-fake-the-clock](theme-provider-suites-fake-the-clock.md)).

**Fonts: one family per weight, never `fontWeight`.** `fonts.sans`, `sansMedium`, `sansSemiBold`
(Nunito Sans) and `fonts.serif` (Source Serif 4, screen titles); `sansBold` was deleted, unused, in
task 20 step 5. Android does not pick a weight inside a custom family, so `fontWeight: '600'` on
`fonts.sans` renders regular there. Font files are imported by subpath
(`@expo-google-fonts/nunito-sans/600SemiBold`) — each package index `require`s all 16 weights and
Metro would bundle every one.

**Which ink goes where is a contrast rule, and a suite enforces it.** `textMuted` is for
placeholders, disabled text and decoration only: by day (`#75778f`) it is 3.4–4.1:1 on every
surface, below AA. Hints and field labels use `textSecondary`, sampled from the step-5 mockups.
[src/theme/index.test.ts](../../../src/theme/index.test.ts) asserts `text`, `textSecondary`, `error` and
`primary` at 4.5:1 or better on every surface body text sits on, in both palettes — the skies,
`surface`, the banner, `cardFill` composited over the sky and bands 0–2, `fieldFill`, the segmented
track — plus `onPrimary`/`onError` on their fills. A new surface goes into its list; a new body-text
ink goes into its inks.

**No dimmed colour is readable on every band.** `bandAt` picks `text` or `onPrimary` per band, and
the weakest bands clear AA only just: Day band 2 at 5.80 and band 3 at 5.75, Night band 0 at 5.27.
`textSecondary` fails on most bands, and the ink at 85% fails on Day band 2 (4.38) and Night band 0
(4.33). So secondary text on a band — an item's note (`ItemNote`, task 49) — takes the band's full
`ink` and is quieter by size and weight, as Lists' subtitle and a done title already are. The
`verify:` fails if the note's styles read a palette colour of their own.

**By day, `primary` is the darkest band's colour.** `day.primary` and `day.bands[5]` are both
`#2e3460`, so a `primary` fill floating over deep rows disappears: contrast 1.00 on band 5, 1.52 on
band 4, 1.89 on band 3 (`contrastRatio` in `src/state/bands/index.ts`). Night's are different. The
floating chat button (task 36) therefore carries a 2 pt `surface` ring; its weakest contrast
against anything it can sit on, both themes, is 4.74 (night, band 0). Anything else filled with
`primary` that floats over rows needs the same ring. The `verify:` pins the shared hex.

**`cardFill` assumes the blur under it.** It is `surface` at 0.74, sampled from mockups that
composite the card over a *blurred* backdrop (`Card`, `expo-blur`). A translucent fill alone shows
band edges as hard lines through the card, and iOS's plain `light`/`dark` blur tints darkened it
about five levels; `systemUltraThinMaterial*` at intensity 50 matched. On Android the blur samples
`Backdrop`'s `BlurTargetView`, which is **unverified on device** — step 5 skipped Android.

**No token stays orphaned.** Task 20 step 5 deleted `radius.sm`, `radius.md` and `fonts.sansBold`
once nothing used them. The `verify:` requires every `Palette` key to be read as `colors.<key>`, and
every `fonts`/`spacing`/`radius` key as `<group>.<key>`, somewhere in non-test `src/` outside
`theme.ts` — so add a token in the change that first uses it.

**The sweep covers every `.ts`/`.tsx` under `src/`, test files and comments included — not just
app code.** A comment merely *describing* a rejected input in the usual `#rrggbb`/`rgba(` notation
trips the check as surely as a literal would; it failed this way twice in task 20 step 3. Build a
test's own throwaway colors at runtime instead (`` `#${'f'.repeat(3)}` ``, or from numeric channels
as `theme.test.ts`'s `hex()` does) and describe a rejected shape in prose rather than by example.

**What to do:** need a shade, weight, or gap with no token? Add it to `theme.ts`, in both palettes,
and to `theme.test.ts` if text sits on it. The `verify:` fails on a hex or `rgb(a)` literal outside
`theme.ts`, a `StyleSheet.create` anywhere but `themedStyles`, any `fontWeight` in a `.tsx` or a
`styles.ts`, a package-index Google Fonts import, a returning `colors` export, an unused token, or a contrast suite
that stops covering `textSecondary`.
