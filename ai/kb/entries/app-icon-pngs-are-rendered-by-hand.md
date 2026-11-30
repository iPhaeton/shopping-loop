---
id: app-icon-pngs-are-rendered-by-hand
title: The app icon's PNGs in assets/icon/ are rendered by hand from their SVGs — no script does it; Quick Look renders the colours exactly but flattens transparency to white, so the transparent Android layers take their alpha from a white-on-black render
type: gotcha
status: current
tags: [icon, assets, ios, android, release]
sources: [0c7b7d1, app.json]
last_verified: 2026-11-30
verify: command -v qlmanage >/dev/null && sips -g hasAlpha assets/icon/icon-light.png assets/icon/icon-dark.png assets/icon/icon-tinted.png assets/icon/android-background.png | grep -c 'hasAlpha: no' | grep -qx 4 && sips -g hasAlpha assets/icon/android-foreground.png assets/icon/android-monochrome.png assets/icon/favicon.png | grep -c 'hasAlpha: yes' | grep -qx 3 && test "$(ls assets/icon/*.svg | wc -l | tr -d ' ')" = 6 && ! grep -qE '"(sharp|@resvg/resvg-js|svgexport|puppeteer)"' package.json && node -e "const e=require('./app.json').expo; process.exit(e.icon==='./assets/icon/icon-light.png'&&e.ios.icon.light===e.icon&&e.ios.icon.dark==='./assets/icon/icon-dark.png'&&e.ios.icon.tinted==='./assets/icon/icon-tinted.png'&&e.android.adaptiveIcon.backgroundColor==='#d7e0f0'&&e.web.favicon==='./assets/icon/favicon.png'?0:1)"
related: [native-build-toolchain, site-pages-markdown-conventions, theme-reaches-native-surfaces]
indexed: false
---

[app.json](../../../app.json) takes every icon from `assets/icon/`: iOS's light, dark and tinted
icons, Android's three adaptive layers, the web favicon. Each PNG has a hand-written SVG beside it,
and the SVG's comment says it is the source. **Nothing in the repo turns an SVG into its PNG.**
Edit an SVG and nothing changes until you render the PNG again yourself, then prebuild
([native-build-toolchain](native-build-toolchain.md)).

**What the icon is.** The loop is a check mark whose long stroke curls into a loop, for
"ShoppingLoop". It sits over the Quiet Horizon landscape: the sun and four dune bands, colours from
`ai/ux/source/tokens.json`. The user chose it on 2026-10-20 from four directions on a design canvas
(https://claude.ai/artifact/SjmA21ZRfAjQccv6mbPFM7): D's loop on A's sunrise landscape. Do not
redesign it unless asked. The SVG comments explain the rest: why the dark stroke turns navy over
the moon, and why the Android layers use a larger viewBox.

**How the PNGs were made, and the trap in it:**

- macOS Quick Look renders the SVG at 1024 px, colours exact:
  `qlmanage -t -s 1024 -o <dir> <file>.svg`. The output is named `<file>.svg.png`.
- **Quick Look flattens transparency to white.** That is fine for the opaque icons. It ruins
  `android-foreground` and `android-monochrome`, which must be the stroke alone on transparency.
  Render the stroke white on black instead. Then use that image's luminance as the alpha channel
  of the stroke colour (PIL, `python3` has it).
- Save with PIL. The iOS icons and `android-background` go through `convert('RGB')`: the App Store
  refuses an icon with alpha. `favicon.png` is 256 px with transparent rounded corners. The
  `verify:` checks which PNGs have alpha and which do not.
- The splash emblems were rasterized another way: Playwright's Chromium, which keeps transparency
  ([theme-reaches-native-surfaces](theme-reaches-native-surfaces.md)). Nobody has checked whether
  its colours match the icon's exactly.

**Check a re-render before trusting it.** Run `CI=1 npx expo prebuild --no-install --platform all`
in a scratch copy of the project (`app.json`, `package.json` and `assets/` copied, `node_modules`
symlinked). Do not run it in the repo, where it cleans `ios/` and `android/`. iOS's
`AppIcon.appiconset` should hold three 1024 images, the dark and tinted ones marked with a
`luminosity` appearance. Android should get mipmaps for all three layers, and `iconBackground`
should be `#d7e0f0`. That colour is the light sky's top colour, copied into
`android.adaptiveIcon.backgroundColor` by hand, so change both together.

The website shows the same icon, from the same folder
([site-pages-markdown-conventions](site-pages-markdown-conventions.md)).
