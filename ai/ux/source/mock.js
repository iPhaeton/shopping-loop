// Mockup harness: the app's components, ported to HTML/SVG at their exact geometry.
// Tokens come from src/theme/index.ts via tokens.json (tokens.mjs writes it). Every number below cites its
// component. How to render, and what was calibrated: README.md.
'use strict';

const q = new URLSearchParams(location.search);
const THEME = q.get('theme') || 'day';
const W = +(q.get('w') || 390);
const H = +(q.get('h') || 844);
const INSET = +(q.get('inset') || 47);
const INSET_BOTTOM = +(q.get('insetBottom') || 34);
const SCENE = q.get('scene') || 'calib-lists';

let C; // palette
const isDay = THEME === 'day';

// ---------- small helpers ----------
const px = (n) => `${n}px`;
const UNITLESS = new Set(['opacity', 'flex', 'zIndex', 'fontWeight', 'WebkitLineClamp']);
function el(tag, cls, style, html) {
  const s = style ? ` style="${Object.entries(style).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${typeof v === 'number' && !UNITLESS.has(k) ? v + 'px' : v}`).join(';')}"` : '';
  return `<${tag} class="${cls || ''}"${s}>${html ?? ''}</${tag}>`;
}
const V = (style, html, cls = '') => el('div', 'v ' + cls, style, html);
const R = (style, html, cls = '') => el('div', 'v row ' + cls, style, html);
const T = (style, text) => el('div', 't', style, esc(text));
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
const fontOf = { sans: 'NS400', sansMedium: 'NS500', sansSemiBold: 'NS600', serif: 'SS400' };
// `bandAt(colors, i)` for i < 64, precomputed by tokens.mjs, so the bounce lives only in bands.ts.
const band = (i) => C.bandList[Math.max(i, 0)];
let uid = 0;
const id = (p) => `${p}${++uid}`;

// ---------- icons (src/components/icons/) ----------
const ICON = {
  trash: '<path d="M4 6.5h16M9.5 6.5V4.5h5v2M6.5 6.5l1.1 12.6a1 1 0 0 0 1 .9h6.8a1 1 0 0 0 1-.9l1.1-12.6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  restore: '<path d="M4.5 10a7.5 7.5 0 1 1 1.9 6.6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 5v5h5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 5.5l3 3" stroke-width="2" stroke-linecap="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronRight: '<path d="M9 5l7 7-7 7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronLeft: '<path d="M15 5l-7 7 7 7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // New (task 49): the note's unfold control, `chevronRight` turned down and up. Step 3 adds the two
  // directions to ChevronIcon.
  chevronDown: '<path d="M5 9l7 7 7-7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronUp: '<path d="M5 15l7-7 7 7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // New: SearchIcon, drawn in PencilIcon/TrashIcon's style.
  search: '<circle cx="10.5" cy="10.5" r="6.5" stroke-width="2"/><path d="M15.5 15.5L20 20" stroke-width="2" stroke-linecap="round"/>',
  // New: PlusIcon, CloseIcon, ArrowUpIcon, ArrowDownIcon, same style.
  plus: '<path d="M12 5v14M5 12h14" stroke-width="2" stroke-linecap="round"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2" stroke-linecap="round"/>',
  arrowUp: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowDown: '<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // New (task 36 step 7c): ArrowRightIcon, same style, for a rename's new title on a confirmation card.
  arrowRight: '<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // New (task 28): BellIcon and PersonIcon, same style. Step 3 copies these paths into icons.tsx.
  bell: '<path d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 4 1 6 2.5 7H4c1.5-1 2.5-3 2.5-7z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 20.5a2 2 0 0 0 4 0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  person: '<circle cx="12" cy="7.5" r="3.5" stroke-width="2"/><path d="M5 20.5c0-3.6 3.1-6 7-6s7 2.4 7 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // New (task 36), same style. Step 5 copies the chosen ones into icons.tsx. `chat`, a speech bubble, is
  // the default; `sparkle` the alternative shown to the owner; `stop` the composer's Stop, its square
  // filled in the glyph's colour (`CURRENT`, which `icon` fills in).
  chat: '<path d="M6.5 4.5h11a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H11l-4.5 3.5v-3.5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkle: '<path d="M11 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 15.5c.2 1.2.8 1.8 2 2-1.2.2-1.8.8-2 2-.2-1.2-.8-1.8-2-2 1.2-.2 1.8-.8 2-2z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  stop: '<rect x="7.5" y="7.5" width="9" height="9" rx="2" fill="CURRENT" stroke-width="2" stroke-linejoin="round"/>',
  // New (task 46 step 1), same style: the composer's Microphone. Step 2 copies it into a MicIcon.
  mic: '<rect x="9" y="3" width="6" height="11" rx="3" stroke-width="2"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // The Microphone while listening (the owner: the icon changes while listening): a sound wave, five
  // bars. Step 2 copies it into a WaveIcon.
  wave: '<path d="M4 10v4M8 6.5v11M12 4v16M16 8v8M20 10.5v3" stroke-width="2" stroke-linecap="round"/>',
  // New (task 47): the envelope, the stand-in for an invited address's avatar. Same style.
  envelope: '<rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke-width="2" stroke-linejoin="round"/><path d="M4.5 7.5l7.5 6 7.5-6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};
const icon = (name, color, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}">${ICON[name].replaceAll('CURRENT', color)}</svg>`;
// GoogleIcon: the G in Google's own four colours (theme.ts `google`), 20 on its 18 box, both themes.
const GOOGLE_G = `<svg width="20" height="20" viewBox="0 0 18 18">
  <path fill="#ea4335" d="M9 3.48c1.69 0 2.83.73 3.48 1.34l2.54-2.48C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.96l2.91 2.26C4.6 5.05 6.62 3.48 9 3.48z"/>
  <path fill="#4285f4" d="M17.64 9.2c0-.74-.06-1.28-.19-1.84H9v3.34h4.96c-.1.83-.64 2.08-1.84 2.92l2.84 2.2c1.7-1.57 2.68-3.88 2.68-6.62z"/>
  <path fill="#fbbc05" d="M3.88 10.78A5.54 5.54 0 0 1 3.58 9c0-.62.11-1.22.29-1.78L.96 4.96A9.008 9.008 0 0 0 0 9c0 1.45.35 2.82.96 4.04l2.92-2.26z"/>
  <path fill="#34a853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.84-2.2c-.76.53-1.78.9-3.12.9-2.38 0-4.4-1.57-5.12-3.74L.97 13.04C2.45 15.98 5.48 18 9 18z"/>
</svg>`;

// ---------- IconButton (36 round; fill / 1pt outline; dot; disabled) ----------
function IconButton({ fill, outline, glyph, dot, disabled }) {
  const style = { width: 36, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' };
  if (fill) style.backgroundColor = fill;
  if (outline) style.border = `1px solid ${outline}`;
  // Faded as a whole, glyph and circle together (IconButton's `disabled`): Sharing's sole owner.
  if (disabled) style.opacity = 0.45;
  const d = dot
    ? V({ position: 'absolute', top: -2, right: -2, width: 12, height: 12, borderRadius: 999, backgroundColor: C.primary, border: `2px solid ${C.skyTop}` })
    : '';
  // `ib`: what the chat button's measure looks for under it.
  return V(style, glyph + d, 'ib');
}

// ---------- New (task 36): the chat button, floating on every signed-in screen ----------
// The owner's pick over a header button: Lists' and List detail's headers have no room left for one in
// the longer languages. 52 round (the `lg` pill's and the Add bar's height), `primary`, the glyph 24 in
// `onPrimary`, the Add bar's shadow; 20 from the right, the cards' edge, and 16 above the safe area's
// bottom. A 2 pt `surface` ring, as the unread dots are cut out: by day `primary` is the darkest bands'
// navy, and the disc alone vanished over List detail's last rows. Over the content, under the status
// bar and home indicator. Scene key `chat`: `true` draws the bubble, `'alt'` the sparkle.
const FAB = 52, FAB_RIGHT = 20, FAB_LIFT = 16;
function ChatButton(s) {
  if (!s.chat) return '';
  return V({ position: 'absolute', right: FAB_RIGHT, top: H - INSET_BOTTOM - FAB_LIFT - FAB, width: FAB, height: FAB, borderRadius: 999, border: `2px solid ${C.surface}`, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 3px 16px ${C.barShadow}`, zIndex: 4 },
    icon(s.chat === 'alt' ? 'sparkle' : 'chat', C.onPrimary, 24), 'fab');
}

// ---------- PillButton (sm 36 / md 46 / lg 52; outline, filled, danger; tone danger) ----------
// Label, as PillButton.tsx's style cascade resolves it: sm 17 NS400, md 16 NS500, lg 17 NS500;
// filled and danger NS600 at 16 (17 on lg). `style` is layout only — flex, margins, the sides of
// Account's `snug`/`rest` confirm pills. `icon` is drawn before the label, 12 apart. `ellipsis`: a label
// that may hold a person's name, which has no length cap, ends in `…` as PillButton's `numberOfLines={1}`
// cuts it on iOS; the boot reports it under `ellipsized`, not `clipped`. `fit` (task 36 step 9): a label
// too long for its pill shrinks until it fits, to no less than `FIT_MIN` of its size, as
// `adjustsFontSizeToFit` with `minimumFontScale` does on the phone; the boot does it, and reports it under
// `shrunk`. Still too long at the floor, it ends in `…`.
const PILL_H = { sm: 36, md: 46, lg: 52 };
const FIT_MIN = 0.8;
function PillButton({ label, variant = 'outline', tone = 'default', size = 'sm', disabled = false, icon: glyph = '', ellipsis = false, fit = false, style = {} }) {
  const filled = variant === 'filled', danger = variant === 'danger';
  const fill = filled ? (disabled ? C.primaryDisabled : C.primary) : danger ? C.error : 'transparent';
  const ring = filled || danger ? fill : C.outline;
  const sides = size === 'sm' ? 16 : 22;
  const font = filled || danger ? fontOf.sansSemiBold : size === 'sm' ? fontOf.sans : fontOf.sansMedium;
  const fontSize = size === 'lg' ? 17 : size === 'md' || filled || danger ? 16 : 17;
  const ink = filled ? C.onPrimary : danger ? C.onError : tone === 'danger' ? C.error : C.text;
  const pill = { height: PILL_H[size], paddingLeft: sides, paddingRight: sides, borderRadius: 999, border: `1px solid ${ring}`, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' };
  if (glyph) pill.gap = 12;
  if (disabled && !filled) pill.opacity = 0.45;
  const cut = ellipsis ? { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } : {};
  return R({ ...pill, ...style },
    glyph + T({ fontFamily: font, fontSize, color: ink, whiteSpace: 'nowrap', ...cut }, label).replace('class="t"', `class="t ptxt${ellipsis ? ' ellip' : ''}${fit ? ' fit' : ''}"`), 'pill');
}

// ---------- New: AppleAuthenticationButton (expo-apple-authentication) ----------
// The native ASAuthorizationAppleIDButton. Apple draws its inside — the logo, the words (in the
// device's language), the font and the colours — and the app sets only `buttonType`, `buttonStyle`,
// `cornerRadius` and the size; `style` may not set `backgroundColor` or `borderRadius`. So only the
// frame is design here. The inside is drawn to match the iPhone 18 Pro simulator's 52 pt button
// (task 26 step 2): the logo is the system font's U+F8FF, the title SF Pro Medium, each sized as a
// fraction of the height, with the gap between them.
const APPLE_TITLE = { SIGN_IN: 'Sign in with Apple', CONTINUE: 'Continue with Apple', SIGN_UP: 'Sign up with Apple' };
const APPLE_LOOK = { BLACK: ['#000000', '#ffffff', null], WHITE: ['#ffffff', '#000000', null], WHITE_OUTLINE: ['#ffffff', '#000000', '#000000'] };
const APPLE_INSIDE = { title: 0.387, logo: 0.365, gap: 6.7 };
function AppleButton({ buttonType = 'CONTINUE', buttonStyle = 'BLACK', cornerRadius = 26, height = 52, style = {} }) {
  const [fill, ink, ring] = APPLE_LOOK[buttonStyle];
  const type = { fontFamily: '-apple-system, system-ui', fontWeight: 500, fontSize: +(height * APPLE_INSIDE.title).toFixed(1), color: ink, whiteSpace: 'nowrap' };
  const logo = { ...type, fontSize: +(height * APPLE_INSIDE.logo).toFixed(1) };
  return R({ height, borderRadius: cornerRadius, backgroundColor: fill, border: ring ? `1px solid ${ring}` : 'none', alignItems: 'center', justifyContent: 'center', gap: APPLE_INSIDE.gap, ...style },
    T(logo, '') + T(type, APPLE_TITLE[buttonType]), 'apple');
}

// ---------- AddBar (52 pill: input + filled button, 20 inset) ----------
const barSurface = () => ({ marginLeft: 20, marginRight: 20, borderRadius: 999, border: `1px solid ${C.surfaceOutline}`, backgroundColor: C.surface, boxShadow: `0px 3px 16px ${C.barShadow}` });
// New (task 47): a `value` stays on one line. One too long for the field shows its end, as a focused
// field scrolls to the caret; one that fits starts at the left (its auto margin takes the free room,
// and with none left `flex-end` puts the overflow off the left edge).
// New (task 49): `cancel`, AddBar's `onCancel` word before the button (`ItemRow`'s editor): 17 sans in
// `text`, padded 4 and 8.
function AddBar({ placeholder, value = '', button, disabled, cancel = false }) {
  const text = value
    ? R({ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
      T({ marginRight: 'auto', fontFamily: fontOf.sans, fontSize: 17, color: C.text, whiteSpace: 'nowrap' }, value))
    : R({ flex: 1, height: '100%', alignItems: 'center' }, T({ fontFamily: fontOf.sans, fontSize: 17, color: C.textMuted }, placeholder));
  return R(
    { ...barSurface(), height: 52, alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 4 },
    text +
      (cancel ? V({ paddingLeft: 4, paddingRight: 4, paddingTop: 8, paddingBottom: 8 }, T({ fontFamily: fontOf.sans, fontSize: 17, color: C.text }, 'Cancel')) : '') +
      R({ height: 40, paddingLeft: 16, paddingRight: 16, borderRadius: 999, backgroundColor: disabled ? C.primaryDisabled : C.primary, alignItems: 'center', justifyContent: 'center' },
        T({ fontFamily: fontOf.sansSemiBold, fontSize: 17, color: C.onPrimary }, button))
  );
}

// ---------- New: the search panel (field on the bar's surface + small surface picker) ----------
function SearchField({ placeholder, value }) {
  return R(
    { ...barSurface(), height: 52, alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 4 },
    icon('search', C.textMuted, 18) +
      R({ flex: 1, height: '100%', alignItems: 'center' }, T({ fontFamily: fontOf.sans, fontSize: 17, color: value ? C.text : C.textMuted }, value || placeholder)) +
      (value ? V({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, icon('close', C.textMuted, 18)) : V({ width: 44, height: 44 }))
  );
}
// Sort buttons: equal widths, so a face changing (A–Z → Z–A) never shifts its neighbours.
// On: a `primary` pill like the picker's checked segment. Off: the bar's `surface`.
function SortButton({ face, arrow, on }) {
  const ink = on ? C.onPrimary : C.text;
  return R({ flex: '1 1 0', height: 36, paddingLeft: 6, paddingRight: 6, gap: 4, borderRadius: 999, alignItems: 'center', justifyContent: 'center', border: `1px solid ${on ? C.primary : C.surfaceOutline}`, backgroundColor: on ? C.primary : C.surface },
    T({ fontFamily: on ? fontOf.sansMedium : fontOf.sans, fontSize: 15.5, color: ink, whiteSpace: 'nowrap' }, face).replace('class="t"', 'class="t seg"') +
    (arrow ? icon(arrow, ink, 16) : '')).replace('class="v row ', 'class="v row sortbtn ');
}
function SortRow(buttons) {
  return R({ marginLeft: 20, marginRight: 20, marginTop: 8, gap: 8 }, buttons.map(SortButton).join(''));
}
// SegmentedPicker. regular (Account's Appearance): 44 tall, `card` track (`divider` ring on
// `controlFill`), options padded 10, 17. small + `surface` (Sharing's invite role): 36, padded 6, 15.5.
function SegmentedPicker({ options, checked, size = 'regular', track = 'card', style = {} }) {
  const small = size === 'small';
  const trackStyle = track === 'surface'
    ? { border: `1px solid ${C.surfaceOutline}`, backgroundColor: C.surface }
    : { border: `1px solid ${C.divider}`, backgroundColor: C.controlFill };
  return R(
    { height: small ? 36 : size === 'compact' ? 40 : 44, padding: 3, borderRadius: 999, ...trackStyle, ...style },
    options.map((o) => {
      const on = o === checked;
      return V({ flex: '1 1 0', paddingLeft: small ? 6 : 10, paddingRight: small ? 6 : 10, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.primary : 'transparent', overflow: 'hidden' },
        T({ fontFamily: on ? fontOf.sansMedium : fontOf.sans, fontSize: small ? 15.5 : 17, color: on ? C.onPrimary : C.text, whiteSpace: 'nowrap' }, o).replace('class="t"', 'class="t seg"'));
    }).join('')
  );
}
function SearchPanel({ placeholder, value, sorts }) {
  return V({}, SearchField({ placeholder, value }) + SortRow(sorts));
}

// ---------- New: the coverage line (under the slot) ----------
function CoverageLine({ text, tryAgain }) {
  return R(
    { marginTop: 10, paddingLeft: 24, paddingRight: 20, alignItems: 'center', gap: 12 },
    T({ flex: 1, fontFamily: fontOf.sans, fontSize: 15, lineHeight: '20px', color: C.textSecondary }, text) +
      (tryAgain ? PillButton({ label: 'Try again' }) : '')
  );
}

// ---------- The limit sentence's surface (ListsScreen `full`), reused for the bin sentence ----------
function Sentence({ text }) {
  return V(
    { justifyContent: 'center', minHeight: 52, marginLeft: 20, marginRight: 20, paddingLeft: 16, paddingRight: 16, paddingTop: 8, paddingBottom: 8, borderRadius: 20, border: `1px solid ${C.surfaceOutline}`, backgroundColor: C.surface, boxShadow: `0px 3px 16px ${C.barShadow}` },
    T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '20px', color: C.text }, text)
  );
}

// ---------- ShowDeletedToggle ----------
// Its switch alone: Account's assistant card reuses it (task 36).
const Switch = (checked) =>
  V({ width: 36, height: 22, borderRadius: 999, padding: 2, justifyContent: 'center', backgroundColor: checked ? C.primary : C.switchTrack },
    V({ width: 18, height: 18, borderRadius: 999, alignSelf: checked ? 'flex-end' : 'flex-start', backgroundColor: checked ? C.onPrimary : C.switchKnob }));
function Toggle({ checked, label }) {
  return R(
    { alignItems: 'center', gap: 12, paddingLeft: 24, paddingRight: 24, paddingTop: 8, paddingBottom: 8, alignSelf: 'flex-start' },
    Switch(checked) +
      T({ fontFamily: fontOf.sans, fontSize: 17, color: C.text }, label)
  );
}

// ---------- Sky (Lists' 520pt layer) ----------
const STARS = [
  [7, 18, 1.1, 0.8], [18, 42, 0.7, 0.5], [24, 12, 0.9, 0.65], [33, 58, 1.3, 0.9],
  [41, 24, 0.6, 0.4], [52, 46, 1, 0.7], [61, 15, 0.8, 0.55], [68, 66, 1.2, 0.85],
  [77, 30, 0.7, 0.5], [85, 10, 1, 0.75], [92, 50, 0.9, 0.6], [12, 70, 0.8, 0.45],
  [28, 82, 1.1, 0.7], [46, 74, 0.6, 0.4], [58, 88, 0.9, 0.6], [72, 78, 1.2, 0.8],
  [88, 68, 0.7, 0.5], [4, 40, 0.9, 0.55], [96, 30, 0.8, 0.65], [37, 8, 1, 0.7],
  [64, 40, 0.6, 0.4], [15, 25, 1.1, 0.8], [80, 84, 0.8, 0.5], [50, 6, 0.7, 0.45],
];
function Sky(height) {
  const g = id('sky');
  const stars = isDay ? '' : STARS.map(([x, y, r, o]) => `<ellipse cx="${(x / 100) * W}" cy="${(y / 100) * height}" rx="${r * W / 400}" ry="${r}" fill="${C.celestial}" opacity="${o}"/>`).join('');
  return `<svg width="${W}" height="${height}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyTop}"/><stop offset="1" stop-color="${C.skyHorizon}"/></linearGradient></defs><rect width="${W}" height="${height}" fill="url(#${g})"/>${stars}</svg>`;
}
// SkyFill: List detail's header block; stars by points.
const FILL_STARS = [
  [95.9, 15, 0.9, 0.8], [49.8, 17, 1.4, 0.9], [56.4, 22, 0.9, 0.8], [41.6, 24.5, 1, 0.9],
  [24.8, 28.5, 1.4, 0.75], [99.3, 28, 0.6, 0.4], [64.5, 44.5, 0.9, 0.8], [40.6, 49.5, 1.4, 0.95],
  [51.5, 53, 0.7, 0.6], [29.1, 72, 0.7, 0.5], [41.9, 75, 1, 0.65], [35, 98, 1, 0.9],
  [42.3, 98.5, 0.8, 0.55], [90.8, 109, 1, 0.6], [1, 120, 1.4, 0.55], [99.3, 123, 1, 0.65],
  [72.5, 123, 0.8, 0.95], [90.6, 132, 0.9, 0.75], [94.5, 139, 0.7, 0.5], [66.2, 150, 0.8, 0.8],
  [93.7, 159, 0.9, 0.5], [1, 172, 0.6, 0.5], [99.4, 180, 1, 0.55],
];
function SkyFill(height) {
  const g = id('fill');
  const stars = isDay ? '' : FILL_STARS.map(([x, y, r, o]) => `<circle cx="${(x / 100) * W}" cy="${y}" r="${r}" fill="${C.celestial}" opacity="${o}"/>`).join('');
  return `<svg width="${W}" height="${height}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyTop}"/><stop offset="1" stop-color="${C.skyHorizon}"/></linearGradient></defs><rect width="${W}" height="${height}" fill="url(#${g})"/>${stars}</svg>`;
}

// ---------- Horizon (Lists) ----------
const HILL_H = 20;
const HILL_EDGE = [0, 18, 25, 18, 45, 14, 62, 8, 72, 4.5, 88, 3, 100, 6];
const SUN_FROM_RIGHT = 75;
const SUN_LIFT = HILL_H - 5;
function hillEdge(sx, dy = 0) {
  const at = (i) => `${+(HILL_EDGE[i] * sx).toFixed(2)},${HILL_EDGE[i + 1] + dy}`;
  let d = `M${at(0)}`;
  for (let i = 2; i < HILL_EDGE.length; i += 6) d += ` C${at(i)} ${at(i + 2)} ${at(i + 4)}`;
  return d;
}
// The rim: on native, react-native-svg replaces the stop colour's alpha with stopOpacity.
const rimStops = () => `<stop offset="0" stop-color="${C.bandRim.replace(/rgba\((\d+),(\d+),(\d+),[\d.]+\)/, 'rgb($1,$2,$3)')}" stop-opacity="0.2"/><stop offset="1" stop-color="${C.bandRim.replace(/rgba\((\d+),(\d+),(\d+),[\d.]+\)/, 'rgb($1,$2,$3)')}" stop-opacity="0"/>`;
function Horizon({ ground, children }) {
  const CEL_RIGHT = 20, CEL_W = 170, CEL_R = 25, CEL_H = 72;
  const cx = CEL_W - (SUN_FROM_RIGHT - CEL_RIGHT), cy = CEL_H - SUN_LIFT;
  const g = id('glow'), rim = id('rim');
  const birds = isDay
    ? `<g stroke="${C.textMuted}" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M${cx - 66} ${cy - 28} q6 -5 12 0"/><path d="M${cx - 50} ${cy - 34} q6 -5 12 0"/><path d="M${cx - 38} ${cy - 18} q6 -5 12 0"/></g>`
    : '';
  const cel = `<svg width="${CEL_W}" height="${CEL_H}" viewBox="0 0 ${CEL_W} ${CEL_H}"><defs><radialGradient id="${g}" cx="${cx}" cy="${cy}" r="${CEL_R * 2.2}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.celestial}" stop-opacity="${isDay ? 0.55 : 0.2}"/><stop offset="1" stop-color="${C.celestial}" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${CEL_R * 2.2}" fill="url(#${g})"/><circle cx="${cx}" cy="${cy}" r="${CEL_R}" fill="${C.celestial}"/>${birds}</svg>`;
  const HILL = `${hillEdge(1)} L100,${HILL_H} L0,${HILL_H} Z`;
  const hill = `<svg width="${W}" height="${HILL_H}" viewBox="0 0 100 ${HILL_H}" preserveAspectRatio="none"><defs><linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1">${rimStops()}</linearGradient></defs><path d="${HILL}" fill="${ground}"/><path d="${HILL}" fill="url(#${rim})"/></svg>`;
  return V({ minHeight: 72, paddingBottom: 8, justifyContent: 'center' },
    V({ position: 'absolute', right: CEL_RIGHT, bottom: 0 }, cel) +
    V({ position: 'absolute', left: 0, right: 0, bottom: 0, height: HILL_H }, hill) +
    (children || ''));
}

// ---------- Hillside (List detail) ----------
function Hillside({ ground, children }) {
  const STRIP_H = 82, CEL_Y = STRIP_H - SUN_LIFT;
  const cx = W - SUN_FROM_RIGHT, r = isDay ? 36 : 34;
  const BIRDS = [[-85, -31], [-64, -37], [-51, -21]];
  const LOW_STARS = [[89, 7.5, 1.1, 0.75], [45.5, 18, 1.1, 0.8], [31, 24.5, 1.1, 0.9], [388, 34, 0.6, 0.8]];
  const edge = hillEdge(W / 100, STRIP_H - HILL_H);
  const land = `${edge} L${W},${STRIP_H} L0,${STRIP_H} Z`;
  const g = id('hsGlow'), rim = id('hsRim');
  const svg = `<svg width="${W}" height="${STRIP_H}"><defs><radialGradient id="${g}" cx="${cx}" cy="${CEL_Y}" r="${r * 1.6}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.celestial}" stop-opacity="${isDay ? 0.6 : 0.22}"/><stop offset="1" stop-color="${C.celestial}" stop-opacity="0"/></radialGradient><linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1">${rimStops()}</linearGradient></defs>
    <rect width="${W}" height="${STRIP_H}" fill="${C.skyHorizon}"/>
    ${isDay ? '' : LOW_STARS.map(([fr, y, sr, o]) => `<circle cx="${W - fr}" cy="${y}" r="${sr}" fill="${C.celestial}" opacity="${o}"/>`).join('')}
    <circle cx="${cx}" cy="${CEL_Y}" r="${r * 1.6}" fill="url(#${g})"/><circle cx="${cx}" cy="${CEL_Y}" r="${r}" fill="${C.celestial}"/>
    ${isDay ? `<g stroke="${C.textMuted}" stroke-width="1.4" stroke-linecap="round" fill="none">${BIRDS.map(([dx, dy]) => `<path d="M${cx + dx},${CEL_Y + dy} q3.25,-3.5 6.5,0 q3.25,-3.5 6.5,0"/>`).join('')}</g>` : ''}
    <path d="${land}" fill="${ground}"/><path d="${land}" fill="url(#${rim})"/></svg>`;
  return V({ height: STRIP_H, paddingTop: 8 }, V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, svg) + (children || ''));
}

// ---------- Band + ListRow (Lists) ----------
const WAVE_H = 20;
const WAVES = [
  `M0,12 C15,4 35,4 50,10 C65,16 85,16 100,8 L100,${WAVE_H} L0,${WAVE_H} Z`,
  `M0,7 C20,15 35,17 55,11 C75,5 90,3 100,9 L100,${WAVE_H} L0,${WAVE_H} Z`,
  `M0,14 C18,6 40,4 58,9 C76,14 88,17 100,11 L100,${WAVE_H} L0,${WAVE_H} Z`,
];
function Band(index, children, style = {}) {
  const b = band(index);
  let deco = '';
  if (index > 0) {
    const above = band(index - 1), rim = id('bandRim'), wave = WAVES[index % WAVES.length];
    deco = V({ position: 'absolute', top: 0, left: 0, right: 0, height: WAVE_H },
      `<svg width="${W}" height="${WAVE_H}" viewBox="0 0 100 ${WAVE_H}" preserveAspectRatio="none"><defs><linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1">${rimStops()}</linearGradient></defs><rect width="100" height="${WAVE_H}" fill="${above.color}"/><path d="${wave}" fill="${b.color}"/><path d="${wave}" fill="url(#${rim})"/></svg>`);
  }
  return V({ backgroundColor: b.color, ...style }, deco + children);
}
function ListRow(list, index) {
  const b = band(index);
  const deleted = !!list.deleted, shared = list.role !== 'owner', owner = !shared;
  const subtitle = shared ? (list.role === 'writer' ? 'Shared with you · can edit' : 'Shared with you · view only') : null;
  const text = V({ flex: 1, gap: 2 },
    T({ fontFamily: fontOf.sansMedium, fontSize: 22, color: b.ink }, list.name) +
    (subtitle ? T({ fontFamily: fontOf.sans, fontSize: 15, color: b.ink }, subtitle) : ''));
  const tap = R({ alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 16, paddingTop: 28, paddingBottom: 20, minHeight: 104 },
    text + (owner ? V({ width: 36 }) : '') + icon('chevronRight', b.ink, 16));
  const action = owner
    ? V({ position: 'absolute', top: 0, bottom: 0, right: 16 + 16 + 12, justifyContent: 'center' },
      IconButton({ fill: b.iconFill, glyph: icon(deleted ? 'restore' : 'trash', b.ink, 16) }))
    : '';
  return Band(index, tap + action);
}

// ---------- ItemRow (List detail) ----------
function ItemRow(item, index, editable = true) {
  const b = band(index);
  if (item.editing) return ItemEditor(item, b);
  const done = !!item.done, deleted = !!item.deleted, inactive = !editable || deleted;
  const box = V({ width: 26, height: 26, borderRadius: 999, border: `2px solid ${b.ink}`, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? b.ink : 'transparent', opacity: inactive ? 0.45 : 1 },
    done ? icon('check', b.color, 14) : '');
  const title = T({ flex: 1, fontFamily: done ? fontOf.sans : fontOf.sansMedium, fontSize: 19, color: b.ink, textDecoration: done ? 'line-through' : 'none' }, item.title);
  const tap = R({ flex: 1, alignItems: 'center', gap: 14, paddingLeft: 24, paddingTop: 12, paddingBottom: 12 }, box + title);
  const pencil = editable && !deleted ? IconButton({ fill: b.iconFill, glyph: icon('pencil', b.ink, 16) }) : '';
  const trash = editable ? IconButton({ fill: b.iconFill, glyph: icon(deleted ? 'restore' : 'trash', b.ink, 16) }) : '';
  const top = (style) => R({ alignItems: 'center', minHeight: 60, gap: 12, paddingRight: 26, ...style }, tap + pencil + trash, style.backgroundColor ? 'itemrow' : '');
  // A row with no note is exactly the row before task 49.
  if (!item.note) return top({ backgroundColor: b.color });
  return V({ backgroundColor: b.color, paddingBottom: NOTE_BOTTOM }, top({}) + Note(item, b), 'itemrow');
}

// New (task 49): an item's note, under today's row, which keeps its height and layout. 15 sans in the
// band's full `ink`, 20 a line: no dimmer ink clears AA on every band (85% of it gives 4.38 on Day's
// band 2 and 4.33 on Night's band 0), so the note is quieter than the 19 `sansMedium` title by size and
// weight alone, as Lists' subtitle is. It starts under the title (x 64), NOTE_LIFT into the row's
// bottom padding, so its first line sits 4 under the round buttons: at 12 it touched the pencil, and
// the owner asked for a small gap (step 3, 2026-11-27). Folded at 2 lines with `…`.
// Beside it a 36 slot in the bin button's column holds the control on the note's last line; the slot
// is kept when empty, so a note wraps alike with or without one. The boot shows the control only for a
// note past 2 lines, as step 3 decides from the text's layout. `item.open` unfolds it.
// The owner's picks (2026-11-27) over the drafts shown beside them: the chevron, not the words More /
// Less; the text under the pencil, not stopping at the title's column; a done row's note plain, not
// struck through with the title.
const NOTE_LINE = 20, NOTE_LIFT = 8, NOTE_BOTTOM = 14, NOTE_SLOT = 36;
function Note(item, b) {
  const open = !!item.open;
  const fold = open ? {} : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };
  const text = T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: px(NOTE_LINE), color: b.ink, ...fold }, item.note)
    .replace('class="t"', `class="t note${open ? ' open' : ''}"`);
  const slot = V({ minWidth: NOTE_SLOT, height: NOTE_LINE, alignItems: 'center', justifyContent: 'center', visibility: 'hidden' },
    icon(open ? 'chevronUp' : 'chevronDown', b.ink, 16), 'notectl');
  return R({ marginTop: -NOTE_LIFT, paddingLeft: 64, paddingRight: 26, gap: 12, alignItems: 'flex-end' }, V({ flex: 1 }, text) + slot);
}

// New (task 49): the pencil's editor, in place of the row as today: today's rename bar (`AddBar` with
// `Cancel` and `Save`), 4 under the row's top as now, then 8, then the note field, then 8. The field is
// the bar's surface at radius 20, 17 sans on 22 lines, padded 16 and 12, as the bar pads its text; it
// grows with its text from 1 line to NOTE_FIELD_LINES, then scrolls inside itself, the next line showing
// in its bottom padding. Placeholder `Add a note`. The editor opens with the title field focused and the
// note field at its top, as a field opens. `item.editing.note` overrides the row's note.
const NOTE_FIELD_LINE = 22, NOTE_FIELD_LINES = 3;
function ItemEditor(item, b) {
  const note = item.editing.note ?? item.note ?? '';
  const field = V({ ...barSurface(), borderRadius: 20, paddingLeft: 16, paddingRight: 16, paddingTop: 12, paddingBottom: 12, maxHeight: 2 + 2 * 12 + NOTE_FIELD_LINES * NOTE_FIELD_LINE, overflow: 'hidden' },
    T({ fontFamily: fontOf.sans, fontSize: 17, lineHeight: px(NOTE_FIELD_LINE), color: note ? C.text : C.textMuted }, note || 'Add a note'), 'notefield');
  return V({ backgroundColor: b.color, paddingTop: 4, paddingBottom: 8, gap: 8 },
    AddBar({ value: item.title, button: 'Save', cancel: true }) + field, 'itemrow editor');
}

// ---------- EmptyState ----------
function EmptyState({ title, hint, ink }) {
  return V({ alignItems: 'center', paddingLeft: 24, paddingRight: 24, paddingTop: 48, gap: 8 },
    T({ fontFamily: fontOf.sansSemiBold, fontSize: 17, color: ink, textAlign: 'center' }, title) +
    T({ fontFamily: fontOf.sans, fontSize: 15, color: ink, textAlign: 'center' }, hint));
}

// ---------- New (task 28): Avatar (src/components/Avatar/index.tsx) ----------
// The initial on a disc in one of the first three bands, picked by the account id's hash, so a
// person keeps their colour everywhere. The harness has no real ids: a person's `id` is their name
// unless the scene gives one, and `band` pins the colour outright (calibration copies the shot's).
// 36 (NS500 15) on cards, 30 (NS500 13) in the invite suggestions.
const AVATAR_BANDS = 3;
// The colours task 20 step 6's Sharing shots give these three, kept for them on every screen.
const PEOPLE_BAND = { Maya: 1, Sam: 2, Priya: 0 };
function avatarHash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function Avatar({ name, id: key = name, band: pinned, size = 36, dot = false }) {
  const b = band(pinned ?? PEOPLE_BAND[key] ?? avatarHash(key) % AVATAR_BANDS);
  // The unread dot: IconButton's, 12 pt at the top right, its 2 pt ring in `surface`, the card's
  // own colour under its `cardFill`, so it reads as cut out of the disc.
  const d = dot ? V({ position: 'absolute', top: -2, right: -2, width: 12, height: 12, borderRadius: 999, backgroundColor: C.primary, border: `2px solid ${C.surface}` }).replace('class="v ', 'class="v unread ') : '';
  return V({ width: size, height: size, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: b.color },
    T({ fontFamily: fontOf.sansMedium, fontSize: size === 36 ? 15 : 13, color: b.ink }, name.trim().charAt(0).toUpperCase()) + d);
}

// New (task 47): what stands in for the avatar of an invited address, which has no person behind it
// that the inviter may know of (D2): the envelope glyph (18 in 36, 15 in 30) on the address's own band,
// hashed as `Avatar` hashes an id. The user picked it over the address's first letter, which reads as
// a person's initial.
function AddressStand({ email, size = 36 }) {
  const b = band(avatarHash(email) % AVATAR_BANDS);
  return V({ width: size, height: size, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: b.color },
    icon('envelope', b.ink, size === 36 ? 18 : 15));
}

// ---------- New (task 28): ActivityIndicator, iOS's medium spinner ----------
// 20 pt, eight round spokes fading round the dial, as UIActivityIndicatorView draws it at rest.
function Spinner(color) {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    return `<path d="M${(10 + 4.6 * c).toFixed(2)} ${(10 + 4.6 * s).toFixed(2)}L${(10 + 8.4 * c).toFixed(2)} ${(10 + 8.4 * s).toFixed(2)}" stroke="${color}" stroke-width="2.3" stroke-linecap="round" opacity="${[1, 0.25, 0.3, 0.35, 0.45, 0.55, 0.7, 0.85][i]}"/>`;
  }).join('');
  return `<svg class="spinner" width="20" height="20" viewBox="0 0 20 20" fill="none">${spokes}</svg>`;
}

// ---------- Status bar and home indicator, as the existing mockups draw them ----------
function StatusBar() {
  const ink = C.text, faint = isDay ? 'rgba(44,47,78,0.4)' : 'rgba(238,240,250,0.4)';
  const bars = [[309, 32.3, 5.4], [315.5, 29.7, 8], [322, 27.3, 10.4], [328.5, 25, 12.7]]
    .map(([x, y, h], i) => `<rect x="${x + (W - 390)}" y="${y}" width="3.3" height="${h}" rx="1" fill="${i < 2 ? ink : faint}"/>`).join('');
  const bx = 334.3 + (W - 390);
  const battery = `<rect x="${bx}" y="24.4" width="24.6" height="13" rx="4" fill="none" stroke="${ink}" stroke-width="1.3"/><rect x="${bx + 2.2}" y="26.6" width="20.2" height="8.6" rx="2.2" fill="${ink}"/><path d="M${bx + 25.8} 29.2 a2 2 0 0 1 0 4" fill="${faint}" stroke="${faint}" stroke-width="1.6"/>`;
  return `<svg class="abs" style="left:0;top:0;z-index:5" width="${W}" height="${INSET}"><text x="34" y="40" font-family="-apple-system, 'SF Pro Text', system-ui" font-weight="600" font-size="18.5" fill="${ink}" letter-spacing="-0.2">9:41</text>${bars}${battery}</svg>`;
}
// iOS picks the indicator's shade from what is under it: dark on the pale bands, light on the dark.
function HomeIndicator() {
  return V({ position: 'absolute', left: (W - 134) / 2, top: H - 13, width: 134, height: 5, borderRadius: 3, backgroundColor: 'var(--home)', zIndex: 5 }).replace('class="v ', 'class="v home ');
}
function shadeHomeIndicator(root) {
  const home = root.querySelector('.home');
  if (!home) return; // The keyboard is up (Chat's `keyboard`): it covers the indicator.
  home.style.display = 'none';
  let e = document.elementFromPoint(W / 2, H - 10), bg = 'rgba(0, 0, 0, 0)';
  while (e && (bg = getComputedStyle(e).backgroundColor) === 'rgba(0, 0, 0, 0)') e = e.parentElement;
  home.style.display = '';
  const [r, g, b] = bg.match(/\d+/g).map(Number);
  const dark = 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
  home.style.backgroundColor = dark ? 'rgba(244,244,250,0.9)' : C.text;
}

// ---------- New (task 36): iOS's letter keyboard, for Chat's `keyboard` ----------
// Traced off task 20 step 1's 17e shots (`sign-in-email-keyboard-{day,night}.png`, 390×844 @3x). The
// system's own drawing, so Apple's colours stand as literals, as AppleButton's do. 307 tall (its top at
// 537), top corners 26; rows of 43 tall keys 11 apart, the first at 24 in; keys 32.3 wide at a 38.3 pitch
// from 6.7, the second row half a pitch in; shift and delete 43.6, then 123, space and a grey return, as
// a multi-line field shows it. The shot is an email field's, which has no QuickType row: a chat field's
// keyboard likely adds one above the keys (unverified, the simulator not booted).
const KB_H = 307;
const KB_LOOK = {
  day: { panel: '#d8dde6', rim: '#e9f1f7', key: '#fdffff', ink: '#000000' },
  night: { panel: '#171a26', rim: '#2f3650', key: '#3d3f48', ink: '#ffffff' },
};
function Keyboard() {
  const k = KB_LOOK[THEME];
  const KEY_H = 43, PITCH = 38.3, KEY_W = 32.3, ROW = 54, TOP = 24;
  const key = (x, y, w, face, size = 23) => V({ position: 'absolute', left: x, top: y, width: w, height: KEY_H, borderRadius: 8.5, backgroundColor: k.key, alignItems: 'center', justifyContent: 'center' },
    face ? T({ fontFamily: '-apple-system, system-ui', fontSize: size, color: k.ink }, face) : '');
  const row = (letters, x0, y) => [...letters].map((c, i) => key(x0 + i * PITCH, y, KEY_W, c)).join('');
  const glyph = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${k.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const keys =
    row('qwertyuiop', 6.7, TOP) +
    row('asdfghjkl', 6.7 + PITCH / 2, TOP + ROW) +
    V({ position: 'absolute', left: 6.7, top: TOP + 2 * ROW, width: 43.6, height: KEY_H, borderRadius: 8.5, backgroundColor: k.key, alignItems: 'center', justifyContent: 'center' }, glyph('<path d="M12 4.5l7.5 8H15v6.5H9v-6.5H4.5z"/>')) +
    row('zxcvbnm', 64, TOP + 2 * ROW) +
    V({ position: 'absolute', left: 340, top: TOP + 2 * ROW, width: 43.6, height: KEY_H, borderRadius: 8.5, backgroundColor: k.key, alignItems: 'center', justifyContent: 'center' }, glyph('<path d="M9 6h11v12H9l-6-6z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>')) +
    key(6.7, TOP + 3 * ROW, 89.6, '123', 18) +
    key(102.3, TOP + 3 * ROW, 185.4, '') +
    key(293.7, TOP + 3 * ROW, 90, 'return', 18);
  const mic = V({ position: 'absolute', left: 336, top: 250 }, glyph('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'));
  return V({ position: 'absolute', left: 0, right: 0, top: H - KB_H, height: KB_H, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: k.panel, borderTop: `1px solid ${k.rim}`, zIndex: 3 }, keys + mic, 'keyboard');
}

// ---------- Account and Sign in: what their screens share ----------
// Landscape's `smooth`: a Catmull-Rom spline through `points`, as cubic Béziers, stretched to the real
// width and moved down by `dy`. HorizonFooter draws its edges with it too.
function smooth(points, sx, dy) {
  const p = points.map(([x, y]) => [x * sx, y + dy]);
  const at = (i) => p[Math.min(Math.max(i, 0), p.length - 1)];
  const n = (v) => +v.toFixed(2);
  let d = `M${n(p[0][0])},${n(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${n(c1[0])},${n(c1[1])} ${n(c2[0])},${n(c2[1])} ${n(p2[0])},${n(p2[1])}`;
  }
  return d;
}
// An edge's rim, top to RIM_H below its lowest point, in user space (Landscape, HorizonFooter).
const RIM_H = 14;
function edgeRim(rimId, ys) {
  return `<linearGradient id="${rimId}" x1="0" y1="${Math.min(...ys)}" x2="0" y2="${Math.max(...ys) + RIM_H}" gradientUnits="userSpaceOnUse">${rimStops()}</linearGradient>`;
}

// Card: radius 20, a 1 pt `surfaceOutline` rim, shadow 0 4 18 `barShadow`; inside the rim, what lies
// behind blurred (iOS: an ultra-thin material, here `backdrop-filter`) under `cardFill`.
const CARD_BLUR = 15;
function Card(style, html) {
  return V({ borderRadius: 20, border: `1px solid ${C.surfaceOutline}`, boxShadow: `0px 4px 18px ${C.barShadow}`, ...style },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 19, overflow: 'hidden' },
      V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backdropFilter: `blur(${CARD_BLUR}px)`, backgroundColor: C.cardFill })) + html, 'card');
}

// ErrorBanner: a refused write, in the pill language — `bannerSurface`, an `error` ring and `error` text
// (15 sans), radius 20, padded 16/12. Its screen margins (20 sides, 16 top) are dropped inside a card.
function ErrorBanner(message, style = {}) {
  return V({ marginLeft: 20, marginRight: 20, marginTop: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 12, paddingBottom: 12, borderRadius: 20, border: `1px solid ${C.error}`, backgroundColor: C.bannerSurface, ...style },
    T({ fontFamily: fontOf.sans, fontSize: 15, color: C.error }, message));
}
// New (task 47): information, not a refusal — ErrorBanner's frame, with the error colour taken out:
// a `surfaceOutline` ring and `text`, as Sign in's notice sets its own on `bannerSurface`.
function Notice(message, style = {}) {
  return V({ marginLeft: 20, marginRight: 20, marginTop: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 12, paddingBottom: 12, borderRadius: 20, border: `1px solid ${C.surfaceOutline}`, backgroundColor: C.bannerSurface, ...style },
    T({ fontFamily: fontOf.sans, fontSize: 15, color: C.text }, message));
}

// TextField: the 52 pill every form uses, 20 in, 17 sans; placeholder in `textMuted`.
function TextField({ value = '', placeholder, style = {} }) {
  return R({ height: 52, paddingLeft: 20, paddingRight: 20, borderRadius: 999, border: `1px solid ${C.fieldOutline}`, backgroundColor: C.fieldFill, alignItems: 'center', ...style },
    T({ fontFamily: fontOf.sans, fontSize: 17, color: value ? C.text : C.textMuted, whiteSpace: 'nowrap' }, value || placeholder));
}

// ScreenHeader: Back at inset + HEADER_GAP 13, then the title, serif 40/52, 12 below. The same 1.33 pt
// lift as List detail's title (iOS sets the glyph higher in a 52 pt line than CSS does). New (task 28):
// `right`, opposite Back in the same 36 pt row — Notifications' `Blocked people` pill.
function ScreenHeader(title, right = '') {
  const row = right ? { height: 36, paddingLeft: 20, paddingRight: 20, alignItems: 'center', justifyContent: 'space-between' } : { height: 36, paddingLeft: 20, paddingRight: 20 };
  return V({ paddingTop: INSET + 13 },
    R(row, IconButton({ outline: C.outline, glyph: icon('chevronLeft', C.text, 18) }) + right) +
    T({ marginTop: 12, paddingLeft: 20, paddingRight: 20, fontFamily: fontOf.serif, fontSize: 40, lineHeight: '52px', top: -1.33, color: C.text, whiteSpace: 'nowrap' }, title));
}

// ScreenSky: `Sky` at the window's own size, so its stars stay round (Lists' is a 400-wide drawing
// stretched). Star y is percent of the screen's height.
function ScreenSky() {
  const g = id('screenSky');
  const stars = isDay ? '' : STARS.map(([x, y, r, o]) => `<circle cx="${(x / 100) * W}" cy="${(y / 100) * H}" r="${r}" fill="${C.celestial}" opacity="${o}"/>`).join('');
  return `<svg width="${W}" height="${H}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyTop}"/><stop offset="1" stop-color="${C.skyHorizon}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${g})"/>${stars}</svg>`;
}

// HorizonFooter: Account's foot. A 170 pt strip traced off the 390×844 mockup's bottom: the near hill
// in bands[0], the land in front in bands[1], a small sun (30, birds) or moon (27) on the hill's crest,
// and bands[1] carrying on below.
const FOOTER_H = 170;
const FOOT_HILL = [
  [0, 749], [20, 749], [40, 748.7], [60, 748.3], [80, 747.7], [100, 747], [120, 746], [140, 745],
  [160, 743.3], [180, 741.7], [200, 739.7], [220, 737.7], [240, 735.3], [260, 733.2], [280, 731.7],
  [300, 730.7], [320, 730.2], [340, 730], [360, 730.5], [380, 731.3], [390, 732.3],
];
const FOOT_FRONT = [
  [0, 786], [20, 784.3], [40, 782.7], [60, 781.7], [80, 780.7], [100, 780], [120, 779.3], [140, 779],
  [160, 778.7], [180, 779], [200, 779.3], [220, 780], [240, 781], [260, 782.3], [280, 784],
  [300, 785.7], [340, 787], [360, 786.3], [380, 784], [390, 782],
];
const FOOT_BIRDS = [[-86, -31], [-64, -39], [-51, -21]];
function HorizonFooter() {
  const sx = W / 390, dy = FOOTER_H - 844;
  const cx = W - SUN_FROM_RIGHT, cy = 730 + dy, r = isDay ? 30 : 27;
  const land = (edge) => `${smooth(edge, sx, dy)} L${W},${FOOTER_H} L0,${FOOTER_H} Z`;
  const g = id('hfGlow'), rims = [id('hfRim'), id('hfRim')];
  const edges = [FOOT_HILL, FOOT_FRONT];
  const birds = isDay
    ? `<g stroke="${C.textMuted}" stroke-width="1.4" stroke-linecap="round" fill="none">${FOOT_BIRDS.map(([bx, by]) => `<path d="M${cx + bx},${cy + by} q3.25,-3.5 6.5,0 q3.25,-3.5 6.5,0"/>`).join('')}</g>`
    : '';
  const svg = `<svg width="${W}" height="${FOOTER_H}"><defs><radialGradient id="${g}" cx="${cx}" cy="${cy}" r="${r * 1.6}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.celestial}" stop-opacity="${isDay ? 0.6 : 0.22}"/><stop offset="1" stop-color="${C.celestial}" stop-opacity="0"/></radialGradient>${edges.map((e, i) => edgeRim(rims[i], e.map(([, y]) => y + dy))).join('')}</defs>
    <circle cx="${cx}" cy="${cy}" r="${r * 1.6}" fill="url(#${g})"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.celestial}"/>${birds}
    ${edges.map((e, i) => `<path d="${land(e)}" fill="${C.bands[i]}"/><path d="${land(e)}" fill="url(#${rims[i]})"/>`).join('')}</svg>`;
  return V({ height: FOOTER_H }, svg + V({ position: 'absolute', top: FOOTER_H, left: 0, right: 0, height: 1000, backgroundColor: C.bands[1] }), 'footer');
}

// Landscape: the land behind Sign in. Five edges traced off the sign-in and set-name mockups, each the
// top of bands[i]; `fromBottom` edges keep their distance from the screen's bottom, the rest move with
// the top inset. The sun (54, birds) or moon (46) rises mid-screen on the first edge's crest.
const LAND_EDGES = [
  { fromBottom: false, points: [[0, 338], [30, 333.3], [50, 330.3], [70, 327.7], [90, 325], [110, 323], [130, 321.3], [150, 320.3], [170, 320], [190, 320.7], [210, 321.7], [230, 323], [250, 324.3], [270, 325.7], [290, 326.7], [310, 327.3], [330, 327.3], [350, 326.7], [370, 324.7], [390, 322]] },
  { fromBottom: false, points: [[0, 464], [19, 461.3], [100, 456], [190, 455], [280, 458], [350, 457], [375, 454.3], [390, 451]] },
  { fromBottom: false, points: [[0, 592], [19, 594.3], [100, 598], [200, 595], [300, 589], [375, 590.7], [390, 592.7]] },
  { fromBottom: true, points: [[0, 725.7], [20, 723], [40, 720.7], [60, 718.7], [80, 717], [100, 715.3], [120, 714.3], [140, 713.3], [160, 712.7], [180, 712.3], [200, 712.7], [220, 713], [240, 713.7], [260, 715], [280, 716.7], [300, 718.3], [320, 719.3], [340, 719.7], [360, 719], [380, 716.3], [390, 714]] },
  { fromBottom: true, points: [[0, 801], [20, 802.7], [40, 804], [60, 805.7], [80, 806.7], [100, 807.7], [120, 808.3], [140, 808.7], [180, 808.7], [200, 808.3], [220, 807.3], [240, 806.3], [260, 805], [280, 803], [300, 800.7], [320, 799], [340, 797.7], [360, 797.3], [380, 798.3], [390, 800]] },
];
const LAND_BIRDS = [[-103, -56], [-80, -68], [-68, -42]];
function Landscape() {
  const STAR_FIELD_H = 320;
  const sx = W / 390, shift = INSET - 47, cx = W / 2, cy = 318 + shift, r = isDay ? 54 : 46;
  const g = id('lsSky'), glow = id('lsGlow');
  const bands = LAND_EDGES.map(({ fromBottom, points }) => {
    const dy = fromBottom ? H - 844 : shift;
    return { land: `${smooth(points, sx, dy)} L${W},${H} L0,${H} Z`, ys: points.map(([, y]) => y + dy), rim: id('lsRim') };
  });
  const stars = isDay ? '' : STARS.map(([x, y, sr, o]) => `<circle cx="${(x / 100) * W}" cy="${(y / 100) * (STAR_FIELD_H + shift)}" r="${sr}" fill="${C.celestial}" opacity="${o}"/>`).join('');
  const birds = isDay
    ? `<g stroke="${C.textMuted}" stroke-width="1.5" stroke-linecap="round" fill="none">${LAND_BIRDS.map(([bx, by]) => `<path d="M${cx + bx},${cy + by} q3.75,-4 7.5,0 q3.75,-4 7.5,0"/>`).join('')}</g>`
    : '';
  return `<svg width="${W}" height="${H}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyTop}"/><stop offset="1" stop-color="${C.skyHorizon}"/></linearGradient><radialGradient id="${glow}" cx="${cx}" cy="${cy}" r="${r * 2.2}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.celestial}" stop-opacity="${isDay ? 0.55 : 0.2}"/><stop offset="1" stop-color="${C.celestial}" stop-opacity="0"/></radialGradient>${bands.map((b) => edgeRim(b.rim, b.ys)).join('')}</defs>
    <rect width="${W}" height="${STAR_FIELD_H + shift + 20}" fill="url(#${g})"/>${stars}
    <circle cx="${cx}" cy="${cy}" r="${r * 2.2}" fill="url(#${glow})"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.celestial}"/>${birds}
    ${bands.map((b, i) => `<path d="${b.land}" fill="${C.bands[i]}"/><path d="${b.land}" fill="url(#${b.rim})"/>`).join('')}</svg>`;
}

// ---------- Screens ----------
function ListsScreen(s) {
  const SKY_HEIGHT = 520;
  const rows = s.rows || [];
  const ground = band(Math.max(rows.length, 1) - 1);
  // Task 28 (D7): three round 36 pt buttons, 12 apart — the mode button, the bell (`unread` puts the
  // dot on it), the person (Account). `header: 'pill'` keeps the Account pill for `calib-lists`, which
  // reproduces task 20 step 5's shots.
  const round = (glyph, dot) => IconButton({ outline: C.outline, glyph: icon(glyph, C.text, 18), dot });
  const right = R({ alignItems: 'center', gap: 12 }, headerButton(s) +
    (s.header === 'pill' ? PillButton({ label: 'Account' }) : round('bell', s.unread) + round('person')));
  const titleRow = R({ alignItems: 'center', justifyContent: 'space-between', paddingTop: INSET + 16, paddingLeft: 16, paddingRight: 16, paddingBottom: 12 },
    T({ fontFamily: fontOf.serif, fontSize: 40, color: C.text }, 'My Lists').replace('class="t"', 'class="t title"') + right.replace('class="v row ', 'class="v row actions '));
  const header = V({},
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }, Sky(SKY_HEIGHT)) +
    titleRow + slot(s) + (s.coverage ? CoverageLine(s.coverage) : '') +
    Horizon({ ground: band(0).color, children: s.toggle ? Toggle(s.toggle) : '' }));
  const body = rows.length
    ? rows.map((r, i) => ListRow(r, i)).join('') + V({ minHeight: SKY_HEIGHT, backgroundColor: ground.color })
    : Band(0, s.empty ? EmptyState({ ...s.empty, ink: band(0).ink }) : '', { minHeight: SKY_HEIGHT });
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: ground.color },
    V({ position: 'absolute', top: 0, left: 0, right: 0, height: SKY_HEIGHT }, Sky(SKY_HEIGHT)) +
    V({}, header + body) + ChatButton(s) + StatusBar() + HomeIndicator());
}

function ListDetailScreen(s) {
  const rows = s.rows || [];
  const last = band(Math.max(rows.length, 1) - 1);
  const pills = R({ gap: 12, alignItems: 'center' },
    headerButton(s) +
    (s.manageable !== false ? PillButton({ label: 'Rename' }) : '') + PillButton({ label: 'Share' }));
  const headerRow = R({ height: 36, alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 20 },
    IconButton({ outline: C.outline, glyph: icon('chevronLeft', C.text, 18) }) + pills);
  // iOS sets a 40pt glyph 1.33pt higher in a 52pt line than CSS's half-leading does (calibrated
  // against task 20 step 5's 17e shots), hence `top`.
  const title = T({ marginTop: 10, paddingLeft: 20, paddingRight: 20, fontFamily: fontOf.serif, fontSize: 40, lineHeight: '52px', top: -1.33, color: C.text }, s.title || 'Groceries');
  const sl = slot(s);
  const block = V({ paddingTop: INSET + 13 },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, '<div class="skyfill"></div>') +
    headerRow + title + (sl ? V({ marginTop: 14 }, sl) : '') + (s.coverage ? CoverageLine(s.coverage) : ''));
  // New (task 49): `scrollTo` (a row's title) slides the rows up under the pinned header until that row
  // rests at the hill's foot, as Sharing's does; the header is raised over them. `keyboard` draws
  // `Keyboard`, which covers the home indicator, as Chat's does.
  const header = V({ backgroundColor: C.skyHorizon, ...(s.scrollTo ? { zIndex: 1 } : {}) }, block + Hillside({ ground: band(0).color, children: s.toggle ? Toggle(s.toggle) : '' }), 'dheader');
  const items = rows.map((r, i) => ItemRow(r, i, s.editable !== false)).join('');
  const body = rows.length ? (s.scrollTo ? V({}, items, 'detailbody') : items) : (s.empty ? EmptyState({ ...s.empty, ink: last.ink }) : '');
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: last.color },
    V({ paddingBottom: INSET_BOTTOM + 24 }, header + body) + ChatButton(s) + (s.keyboard ? Keyboard() : '') + StatusBar() + (s.keyboard ? '' : HomeIndicator()));
}

// AccountScreen: its `useStyles`. Cards x 20–370, 10 apart, padded 20 (content 21 in, rim included),
// the first at y 172. Then the spacer (flex 1, at least 64) and HorizonFooter, all in one scroll view
// over the fixed ScreenSky. Scene: `email`, `name`, `appearance` ({ checked: value or 'theme', next:
// { day, night } }), `editing` ({ value }), `everywhere` (that confirm open), `del` ('rest' | 'confirm'),
// `delError`. `scroll` offsets the content; `reveal` scrolls just far enough that the last card ends at
// the safe area's bottom, as opening the delete confirm does. Scrolled, the sky's top slice is redrawn
// over the status bar, as Backdrop does. `relayNote` is the hidden-email sentence under the address;
// `share` puts a Share pill beside the address, as Edit sits beside the name.
const DELETE_WARNING = "Deleting your account can't be undone. Lists you're the only owner of will be deleted, including for anyone you shared them with. Lists that have another owner will stay with their members.";
function AccountScreen(s) {
  const label = (t) => T({ fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary, whiteSpace: 'nowrap' }, t);
  const value = (t) => T({ marginTop: 2, fontFamily: fontOf.sans, fontSize: 17, lineHeight: '23px', color: C.text }, t);
  const card = (style, html) => Card({ paddingLeft: 20, paddingRight: 20, paddingTop: 14, paddingBottom: 14, ...style }, html);
  const actions = (html) => R({ gap: 12, marginTop: 10 }, html);
  const snug = { paddingLeft: 18, paddingRight: 18 }, rest = { flex: '1 1 0', paddingLeft: 12, paddingRight: 12 };
  // A confirm in place of the control that opened it: the sentence, then Cancel and the danger pill.
  const confirm = (sentence, yes) => V({},
    T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary }, sentence).replace('class="t"', 'class="t confirm"') +
    actions(PillButton({ label: 'Cancel', size: 'md', style: snug }) + PillButton({ label: yes, variant: 'danger', size: 'md', style: rest })));

  const name = s.editing
    ? label('Name') +
      TextField({ value: s.editing.value, placeholder: 'Your name', style: { height: 48, marginTop: 10 } }) +
      actions(PillButton({ label: 'Cancel', size: 'md', style: { flex: '1 1 0' } }) + PillButton({ label: 'Save name', variant: 'filled', size: 'md', style: { flex: '1 1 0' } }))
    : R({ alignItems: 'center', gap: 12 }, V({ flex: '1 1 0' }, label('Name') + value(s.name)) + PillButton({ label: 'Edit' }));
  // An address has no line-break opportunity inside it, so one too long for its line breaks between
  // characters on iOS; `overflowWrap: anywhere` does the same here, where CSS would overflow instead.
  const address = T({ marginTop: 2, fontFamily: fontOf.sans, fontSize: 17, lineHeight: '23px', color: C.text, overflowWrap: 'anywhere' }, s.email).replace('class="t"', 'class="t email"');
  const email = s.share
    ? R({ alignItems: 'center', gap: 12 }, V({ flex: '1 1 0' }, label('Email') + address) + PillButton({ label: 'Share' }))
    : label('Email') + address;
  const note = s.relayNote
    ? T({ marginTop: 8, fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary }, s.relayNote).replace('class="t"', 'class="t note"')
    : '';
  const profile = card({}, email + note + V({ height: 1, marginTop: 14, marginBottom: 14, backgroundColor: C.divider }) + name);

  const a = s.appearance || {};
  const checked = a.checked === 'theme' ? (isDay ? 'Day' : 'Night') : a.checked;
  const next = a.next ? a.next[THEME] : null;
  const appearance = card({ paddingTop: 17, paddingBottom: 21 },
    R({ justifyContent: 'space-between' }, label('Appearance') + (next ? label(next) : '')) +
    V({ marginTop: 13 }, SegmentedPicker({ options: ['Day', 'Night', 'Auto'], checked })));

  const delError = s.delError ? ErrorBanner(s.delError, { marginLeft: 0, marginRight: 0, marginTop: 0 }) : '';
  const del = !s.del ? '' : delError + (s.del === 'confirm'
    ? confirm(DELETE_WARNING, 'Yes, delete my account')
    : PillButton({ label: 'Delete account', size: 'lg', tone: 'danger' }));
  const actionCard = (html) => card({ paddingTop: 18, paddingBottom: 20, gap: 12 }, html);
  const signOut = actionCard(
    PillButton({ label: 'Sign out', size: 'lg' }) +
    (s.everywhere ? confirm('This signs every device out, not just this one.', 'Yes, sign out everywhere') : PillButton({ label: 'Sign out of all devices', size: 'lg', tone: 'danger' })));
  const deleteCard = del ? actionCard(del) : '';
  // New (task 28): `blocked` adds the Blocked people card between Appearance and the sign-out card,
  // one outline pill at the action cards' size.
  const blockedCard = s.blocked ? actionCard(PillButton({ label: 'Blocked people', size: 'lg' })) : '';
  // New (task 36): `assistant` (`'on'`/`'off'`) adds the AI assistant's card after Appearance: label and
  // value as the profile card sets them, the Show-deleted switch opposite, as Edit sits opposite the
  // name, and what turning it on means under them (15/21 `textSecondary`, as a confirm's sentence).
  const assistantCard = s.assistant
    ? card({ paddingTop: 14, paddingBottom: 16 },
      R({ alignItems: 'center', gap: 12 }, V({ flex: '1 1 0' }, label('AI assistant') + value(s.assistant === 'on' ? 'On' : 'Off')) + Switch(s.assistant === 'on')) +
      T({ marginTop: 8, fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary }, ASSISTANT_NOTE).replace('class="t"', 'class="t anote"'))
    : '';
  // New (task 32): `links` adds the website's pages under the last card, on the sky — 15/21
  // `textSecondary`, underlined, centred and wrapping, a gap (not a `·`) between them. `true` draws
  // the English labels; an array, another language's.
  const links = s.links
    ? R({ flexWrap: 'wrap', justifyContent: 'center', columnGap: 24, rowGap: 8, marginTop: 20, paddingLeft: 20, paddingRight: 20 },
      (s.links === true ? SITE_LINKS : s.links).map((l) =>
        T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary, textDecoration: 'underline', whiteSpace: 'nowrap' }, l).replace('class="t"', 'class="t link"')).join(''), 'links')
    : '';

  return Framed(s, 'Account', '',
    V({ marginTop: 12, paddingLeft: 20, paddingRight: 20, gap: 10 }, profile + appearance + assistantCard + blockedCard + signOut + deleteCard) + links);
}
const SITE_LINKS = ['Privacy Policy', 'Terms of Use', 'Support'];
// Step 7c: what the assistant sends since step 7, as the consent sheet's second line says it.
const ASSISTANT_NOTE = "Your messages go to Anthropic. So do list names, item titles, people's names and email addresses, when the assistant must read them to answer. Turning it off clears the chat.";

// Account's frame: the fixed ScreenSky, and one scroll view holding the header, `body`, the spacer
// (flex 1, at least 64) and HorizonFooter. Scrolled (`scroll`, `reveal`, `end`), the sky's top slice is
// redrawn over the status bar, as Backdrop does. `end` scrolls to the very bottom, as a paged screen
// sits once its loaded page has been scrolled through. Notifications and Blocked people use it too.
function Framed(s, title, right, body) {
  const content = V({ minHeight: H },
    ScreenHeader(title, right) + body +
    V({ flex: '1 1 0', minHeight: 64 }) + HorizonFooter());
  const scroll = s.scroll || 0;
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: C.skyTop },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, ScreenSky()) +
    V({ position: 'absolute', top: -scroll, left: 0, right: 0 }, content, 'content') +
    (scroll || s.reveal || s.end ? V({ position: 'absolute', top: 0, left: 0, right: 0, height: INSET, overflow: 'hidden' }, ScreenSky()) : '') +
    ChatButton(s) + StatusBar() + HomeIndicator());
}

// SignInScreen's email phase in AuthFrame: the name (serif 43/54) at inset + 82, the card's top at
// inset + 325, padded 24, over the fixed Landscape. `s.notice` is the notice above the title.
// `s.apple` adds Apple's button, the `lg` pill's size: `{ order: 'first' | 'last' (beside Google),
// day, night (its buttonStyle per theme), type }`.
function SignInScreen(s) {
  const NAME_TOP = 82, CARD_TOP = 325, NAME_H = 54;
  const notice = s.notice
    ? V({ marginBottom: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 10, paddingBottom: 10, borderRadius: 20, backgroundColor: C.bannerSurface },
      T({ fontFamily: fontOf.sans, fontSize: 15, color: C.text }, s.notice))
    : '';
  const google = PillButton({ label: 'Continue with Google', size: 'lg', icon: GOOGLE_G, style: { marginTop: 14 } });
  const apple = s.apple ? AppleButton({ buttonType: s.apple.type, buttonStyle: s.apple[THEME], style: { marginTop: 14 } }) : '';
  // The serif lines sit higher on iOS than CSS half-leading puts them, as List detail's title does:
  // measured against the 17e shots, the name by 2.33 pt and `Sign in` by 1.33.
  const body = notice +
    T({ fontFamily: fontOf.serif, fontSize: 30, lineHeight: '38px', top: -1.33, color: C.text }, 'Sign in') +
    T({ marginTop: 8, fontFamily: fontOf.sans, fontSize: 15.5, lineHeight: '22px', color: C.textSecondary }, "We'll email you a six-digit code. No password needed.") +
    TextField({ placeholder: 'you@example.com', style: { marginTop: 20 } }) +
    PillButton({ label: 'Send code', variant: 'filled', size: 'lg', disabled: true, style: { marginTop: 14 } }) +
    (s.apple && s.apple.order === 'last' ? google + apple : apple + google);
  const content = V({ minHeight: H, paddingTop: INSET + NAME_TOP, paddingLeft: 20, paddingRight: 20, paddingBottom: 24 },
    T({ height: NAME_H, fontFamily: fontOf.serif, fontSize: 43, lineHeight: `${NAME_H}px`, top: -2.33, textAlign: 'center', color: C.text }, 'ShoppingLoop') +
    Card({ marginTop: CARD_TOP - NAME_TOP - NAME_H, paddingLeft: 24, paddingRight: 24, paddingTop: 24, paddingBottom: 24 }, body));
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: C.skyTop },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, Landscape()) +
    V({ position: 'absolute', top: 0, left: 0, right: 0 }, content, 'content') +
    StatusBar() + HomeIndicator());
}

// ---------- New (task 28): Notifications and Blocked people, on Account's frame ----------
// Cards x 20–370, 10 apart, the first 12 under the title, padded 14/13 with a 36 avatar 13 from the
// text, as Sharing's member cards are. While another page is on its way (`more`), the spinner sits
// centred under the last card, 12 above and below it, as Lists draws its own under its last row; the
// landscape follows, as on Account.
const ROLE_ARTICLE = { reader: 'a reader', writer: 'a writer', owner: 'an owner' };
const NextPage = () => V({ alignItems: 'center', paddingTop: 12, paddingBottom: 12 }, Spinner(C.text));
// Sharing's confirm: the sentence (15/21 `textSecondary`), then Cancel and the danger pill, half each, 11 apart.
// `anywhere` (task 47): a sentence holding an address breaks inside it when it must, as the address does.
function HalfConfirm(sentence, yes, anywhere = false) {
  return V({ marginTop: 10 },
    T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary, ...(anywhere ? { overflowWrap: 'anywhere' } : {}) }, sentence).replace('class="t"', 'class="t confirm"') +
    R({ gap: 11, marginTop: 10 }, PillButton({ label: 'Cancel', size: 'md', style: { flex: '1 1 0' } }) + PillButton({ label: yes, variant: 'danger', size: 'md', style: { flex: '1 1 0' } })));
}

// One notification. `kind`: `invite` (to the invitee), `accepted` / `declined` (an answer, to the
// inviter). An invite's `state`: `pending` (Decline, Accept, Block), `joined`, `declined`, `unavailable`.
// The sentence is 16/22 with both names at 600 — all of it at 600 while `unread`, with the dot on the
// avatar. Resolved and unavailable invitations are muted (`textSecondary`) and have no actions. A
// card that opens its list (`You joined`, an accepted answer while the list is held) carries the
// chevron, centred on its right edge, the whole card being the button.
function NotificationCard(n) {
  const resolved = n.kind === 'invite' && n.state !== 'pending';
  const ink = resolved ? C.textSecondary : C.text;
  const verb = { invite: ' invited you to ', accepted: ' accepted your invitation to ', declined: ' declined your invitation to ' }[n.kind];
  const span = (t, bold) => `<span style="font-family:${bold || n.unread ? fontOf.sansSemiBold : fontOf.sans}">${esc(t)}</span>`;
  const sentence = el('div', 't sentence', { fontFamily: fontOf.sans, fontSize: 16, lineHeight: '22px', color: ink }, span(n.actor, true) + span(verb, false) + span(n.list, true));
  // The line under it: a pending invitation's role and age; a resolved one's outcome in the role's
  // place (`You joined` at 600 in `text`, the rest `textSecondary`); an answer's age alone.
  const STATUS = { joined: 'You joined', declined: 'Declined', unavailable: 'No longer available' };
  const lead = resolved
    ? `<span style="font-family:${n.state === 'joined' ? fontOf.sansSemiBold : fontOf.sans};color:${n.state === 'joined' ? C.text : C.textSecondary}">${STATUS[n.state]}</span> · `
    : n.kind === 'invite' ? `as ${ROLE_ARTICLE[n.role]} · ` : '';
  const meta = el('div', 't meta', { marginTop: 2, fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary }, lead + esc(n.age));
  const link = (n.kind === 'invite' && n.state === 'joined') || (n.kind === 'accepted' && n.held !== false);
  const row = R({ gap: 13, alignItems: 'flex-start' },
    V({ marginTop: 2 }, Avatar({ name: n.actor, dot: n.unread })) +
    V({ flex: '1 1 0' }, sentence + meta) +
    (link ? V({ alignSelf: 'center' }, icon('chevronRight', C.text, 16)) : ''));
  const actions = n.kind !== 'invite' || n.state !== 'pending' ? ''
    : n.confirm
      ? HalfConfirm(`${n.actor} will be told you declined, and you won't see invitations from them any more. Unblock them any time under Blocked people.`, 'Block')
      : R({ gap: 11, marginTop: 12 }, PillButton({ label: 'Decline', size: 'md', style: { flex: '1 1 0' } }) + PillButton({ label: 'Accept', variant: 'filled', size: 'md', style: { flex: '1 1 0' } })) +
        PillButton({ label: `Block ${n.actor}`, size: 'md', tone: 'danger', ellipsis: true, style: { marginTop: 10 } });
  return Card({ paddingLeft: 14, paddingRight: 14, paddingTop: 13, paddingBottom: 13 }, row + actions);
}

function NotificationsScreen(s) {
  const items = s.items || [];
  // The way to Blocked people: a small outline pill opposite Back, there on every page and on the empty
  // state, since a pill after the last card would wait on every page loading first.
  const right = PillButton({ label: 'Blocked people' });
  const body = items.length
    ? V({ marginTop: 12, paddingLeft: 20, paddingRight: 20, gap: 10 }, items.map(NotificationCard).join('')) + (s.more ? NextPage() : '')
    : EmptyState({ title: 'No notifications yet', hint: 'Invitations to shared lists show up here.', ink: C.text });
  return Framed(s, 'Notifications', right, body);
}

// One blocked person: the avatar, the name (wrapping, never cut), and Unblock — one tap, no confirm,
// since nothing is lost by it.
function BlockedCard(p) {
  return Card({ paddingLeft: 14, paddingRight: 14, paddingTop: 13, paddingBottom: 13 },
    R({ gap: 13, alignItems: 'center' },
      Avatar({ name: p.name }) +
      T({ flex: '1 1 0', fontFamily: fontOf.sans, fontSize: 17, color: C.text }, p.name).replace('class="t"', 'class="t person"') +
      PillButton({ label: p.pending ? 'Unblocking…' : 'Unblock' })));
}

function BlockedPeopleScreen(s) {
  const people = s.people || [];
  const body = people.length
    ? V({ marginTop: 12, paddingLeft: 20, paddingRight: 20, gap: 10 }, people.map(BlockedCard).join('')) + (s.more ? NextPage() : '')
    : EmptyState({ title: "You haven't blocked anyone", hint: 'People you block from Notifications show up here.', ink: C.text });
  return Framed(s, 'Blocked people', '', body);
}

// ---------- New (task 28): SharingScreen (src/screens/SharingScreen/index.tsx) ----------
// List detail's pinned header — Back, the title (serif 40/52), an owner's invite bar 14 under it —
// over Hillside on band 0, then the roster on band 0's land: `People with access` (serif 24/32, 11
// under the land's top), cards x 20–370 10 apart, padded 14/13; a 36 avatar, the name 13 after it,
// the control on the right; an owner's role picker (compact) 10 below. The hint (15.5/22) 10 under the
// cards, in `textSecondary` where that passes AA on band 0, else band 0's ink (tokens.mjs `landHint`).
// Scene: `manageable` (an owner's view, default), `button` (the bar's, `Share` before task 28),
// `members` ({ name, role, you, band }), `invited` ({ name, role, age, band }) — the Invited section.
// New (task 47): `query`, the bar's text; `suggestions`, UserAutocomplete's card — `{ email }` the address
// row, `{ name }` a person; `selected` ({ role }), a pick made: `Invite` live and the role picker in
// Hillside; `error` (a refusal) or `note` (the daily-cap note), pinned above the header as the app pins
// its banner; `end` (scrolled to the end) or `scrollTo` (until that heading rests under the hill), the
// header staying. An `invited` entry with `email` is an address row: `hint` puts D9's hint under it,
// `confirm` opens its withdraw confirm. Task 47 follow-up (the address cue): `placeholder`, the bar's
// (`INVITE_PLACEHOLDER` in every task 47 scene, through SHARING; older scenes keep `Start typing a name`); `noMatch`, the card holding
// NO_MATCH alone, as a name search of 3+ characters with no `@` that found nobody leaves it.
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// The read-only role: a 28 pill in the `outline` ring, 15 sans, the node's `owner` capitalised.
const Badge = (role) => R({ height: 28, paddingLeft: 13, paddingRight: 13, borderRadius: 999, border: `1px solid ${C.outline}`, alignItems: 'center', justifyContent: 'center' },
  T({ fontFamily: fontOf.sans, fontSize: 15, color: C.text, whiteSpace: 'nowrap' }, cap(role)));
// D9: under an address row 3 or more days old.
const INVITE_HINT = 'Not joined yet? If they signed up with another address, find them by name.';
// The address cue (task 47 follow-up): the bar says an address is welcome, and an empty name search
// says what to do next.
const INVITE_PLACEHOLDER = 'Name or email';
const NO_MATCH = "No one found. If they're not on ShoppingLoop yet, type their email address.";
function SharingScreen(s) {
  const ground = band(0);
  const manageable = s.manageable !== false;
  const members = s.members || [];
  const owners = members.filter((m) => m.role === 'owner');
  const soleOwner = owners.length === 1 && owners[0].you;
  const headerRow = R({ height: 36, alignItems: 'center', paddingLeft: 20, paddingRight: 20 }, IconButton({ outline: C.outline, glyph: icon('chevronLeft', C.text, 18) }));
  const title = T({ marginTop: 10, paddingLeft: 20, paddingRight: 20, fontFamily: fontOf.serif, fontSize: 40, lineHeight: '52px', top: -1.33, color: C.text, whiteSpace: 'nowrap' }, 'Sharing');
  // New (task 47): UserAutocomplete's card, hanging 6 under the bar in its 20 margins, with a deeper
  // shadow than a resting card's: 44 rows padded 15, a 30 avatar 12 from the name, a `divider` hairline
  // between rows. The address row comes first: `Invite by email` (14/19 `textSecondary`) over the
  // address (17, breaking between characters when it must, never cut), padded 8, at least 44 tall.
  const suggestionRow = (u, i) => {
    const divider = i > 0 ? { borderTop: `1px solid ${C.divider}` } : {};
    return u.email
      ? R({ minHeight: 44, paddingTop: 8, paddingBottom: 8, paddingLeft: 15, paddingRight: 15, gap: 12, alignItems: 'center', ...divider },
        AddressStand({ email: u.email, size: 30 }) +
        V({ flex: '1 1 0' },
          T({ fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary }, 'Invite by email') +
          T({ fontFamily: fontOf.sans, fontSize: 17, color: C.text, overflowWrap: 'anywhere' }, u.email).replace('class="t"', 'class="t addr"')))
      : R({ height: 44, paddingLeft: 15, paddingRight: 15, gap: 12, alignItems: 'center', ...divider },
        Avatar({ name: u.name, size: 30 }) +
        T({ flex: '1 1 0', fontFamily: fontOf.sans, fontSize: 17, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, u.name));
  };
  // NO_MATCH: plain text, not a row to tap — 15/20 `text`, padded 12 and 15, so one line is a row's 44.
  // Not `textSecondary`: on the SE by night the moon glows through the card under its end (3.99 there).
  const noMatch = T({ paddingTop: 12, paddingBottom: 12, paddingLeft: 15, paddingRight: 15, fontFamily: fontOf.sans, fontSize: 15, lineHeight: '20px', color: C.text }, NO_MATCH).replace('class="t"', 'class="t nomatch"');
  const cardBody = s.noMatch ? noMatch : s.suggestions && s.suggestions.length ? s.suggestions.map(suggestionRow).join('') : '';
  const suggestions = cardBody
    ? Card({ position: 'absolute', top: 52 + 6, left: 20, right: 20, boxShadow: `0px 8px 28px ${C.barShadow}` }, cardBody).replace('class="v card"', 'class="v card suggestions"')
    : '';
  const bar = manageable ? V({ marginTop: 14 }, AddBar({ placeholder: s.placeholder || 'Start typing a name', value: s.query, button: s.button || 'Share', disabled: !s.selected }) + suggestions) : '';
  // A refusal or the note pins itself above the list, taking the safe-area inset (`pinned`), and the
  // header keeps only HEADER_GAP over Back.
  const banner = s.error ? ErrorBanner(s.error) : s.note ? Notice(s.note) : '';
  // Raised over Hillside (`top`'s zIndex 1), so the bar's shadow falls on the strip below it.
  const block = V({ paddingTop: (banner ? 0 : INSET) + 13, zIndex: 1 },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, '<div class="skyfill"></div>') + headerRow + title + bar, 'top');
  // The role, once somebody (or an address) is picked: `invitePicker`, level with List detail's toggle.
  const picker = s.selected
    ? V({ marginLeft: 20, marginTop: 1, width: 204 }, SegmentedPicker({ options: ['Reader', 'Writer', 'Owner'], checked: cap(s.selected.role || 'writer'), size: 'small', track: 'surface' }))
    : '';
  // Scrolled (`end`), the pinned header stays on top and the body slides up under its hill.
  const header = V({ backgroundColor: C.skyHorizon, ...(s.end || s.scrollTo ? { zIndex: 2 } : {}) }, block + Hillside({ ground: ground.color, children: picker }), 'header');

  const nameText = (t) => T({ flex: '1 1 0', fontFamily: fontOf.sans, fontSize: 17, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, t);
  const card = (html) => Card({ paddingLeft: 14, paddingRight: 14, paddingTop: 13, paddingBottom: 13 }, html);
  const memberCard = (m) => {
    const locked = m.you && soleOwner;
    const control = manageable
      ? IconButton({ fill: C.controlFill, glyph: icon('trash', C.text, 16), disabled: locked })
      : m.you ? PillButton({ label: 'Leave list', tone: 'danger' }) : Badge(m.role);
    const picker = manageable
      ? V({ marginTop: 10, opacity: locked ? 0.45 : 1 }, SegmentedPicker({ options: ['Reader', 'Writer', 'Owner'], checked: cap(m.role), size: 'compact' }))
      : '';
    return card(R({ alignItems: 'center', gap: 13 }, Avatar({ name: m.name, band: m.band }) + nameText(m.you ? `${m.name} (you)` : m.name) + control) + picker);
  };
  // New (task 28): an owner's Invited section — the avatar, the name over `Invited 2 d ago` (14/19
  // `textSecondary`), the role badge, and the withdraw button: CloseIcon on `controlFill`, as Remove's
  // trash is.
  const nameCard = (p) => card(R({ alignItems: 'center', gap: 13 },
    Avatar({ name: p.name, band: p.band }) +
    V({ flex: '1 1 0' }, T({ fontFamily: fontOf.sans, fontSize: 17, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, p.name) + T({ fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary }, `Invited ${p.age}`).replace('class="t"', 'class="t meta"')) +
    Badge(p.role).replace('class="v row ', 'class="v row badge ') + IconButton({ fill: C.controlFill, glyph: icon('close', C.text, 16) }).replace('class="v "', 'class="v withdraw"')));
  // New (task 47): an address row. The address runs the full width beside the stand-in, breaking
  // between characters when it must and never cut, as Account's address does, over a line holding
  // `Invited …`, the badge and ×: a common address stays on one line, and the badge and × keep their
  // distance from the card's right edge on that line, whatever the address's length. The stand-in is
  // centred on both. (The user picked this over a name row's layout, where the address had ~137 pt
  // between the stand-in and the badge.) The hint (D9) sits 6 under its card, on the land in
  // `landHint`, and the next card 14 under it, so it reads as the row's.
  const hintUnder = T({ marginTop: 6, paddingLeft: 4, paddingRight: 4, fontFamily: fontOf.sans, fontSize: 15.5, lineHeight: '22px', color: C.landHint }, INVITE_HINT).replace('class="t"', 'class="t hint"');
  const addressRow = (p) => R({ alignItems: 'center', gap: 13 },
    AddressStand({ email: p.email }) +
    V({ flex: '1 1 0' },
      T({ fontFamily: fontOf.sans, fontSize: 17, color: C.text, overflowWrap: 'anywhere' }, p.email).replace('class="t"', 'class="t addr"') +
      R({ alignItems: 'center', gap: 13 },
        T({ flex: '1 1 0', fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary }, `Invited ${p.age}`).replace('class="t"', 'class="t meta"') +
        V({}, Badge(p.role), 'badge') +
        (p.confirm ? '' : V({}, IconButton({ fill: C.controlFill, glyph: icon('close', C.text, 16) }), 'withdraw')))));
  const addressCard = (p) => {
    const html = card(addressRow(p) + (p.confirm ? HalfConfirm(`The invitation to ${p.email} will be withdrawn.`, 'Withdraw', true) : ''));
    return p.hint ? V({ marginBottom: 4 }, html + hintUnder) : html;
  };
  const invitedCard = (p) => (p.email ? addressCard(p) : nameCard(p));
  const heading = (t, marginTop) => T({ marginTop, fontFamily: fontOf.serif, fontSize: 24, lineHeight: '32px', color: C.text }, t).replace('class="t"', 'class="t heading"');
  const hint = (t) => T({ marginTop: 10, paddingLeft: 4, paddingRight: 4, fontFamily: fontOf.sans, fontSize: 15.5, lineHeight: '22px', color: C.landHint }, t);
  const invited = manageable && s.invited && s.invited.length
    ? heading('Invited', 24) + V({ marginTop: 10, gap: 10 }, s.invited.map(invitedCard).join(''))
    : '';
  const body = V({ paddingLeft: 20, paddingRight: 20 },
    heading('People with access', 11) +
    V({ marginTop: 10, gap: 10 }, members.map(memberCard).join('')) +
    (manageable && soleOwner ? hint('A list must keep at least one owner.') : '') +
    (manageable ? '' : hint('Only an owner can change who has access.')) +
    invited, 'sharebody');
  const pinned = banner ? V({ paddingTop: INSET, paddingBottom: 8, backgroundColor: C.skyTop }, banner, 'pinned') : '';
  // With the banner pinned, the status bar's strip shows the header sky's top slice (`statusBarSky`);
  // the boot fills it once the header block is measured.
  const strip = banner ? V({ position: 'absolute', top: 0, left: 0, right: 0, height: INSET, overflow: 'hidden', zIndex: 4 }, '<div class="skyfill-strip"></div>') : '';
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: ground.color },
    pinned + V({ paddingBottom: INSET_BOTTOM + 24 }, header + body, 'scrollcol') + ChatButton(s) + strip + StatusBar() + HomeIndicator());
}

// ---------- New (task 36): ChatScreen ----------
// Sharing's pinned header (Back; `New chat` opposite it, an `sm` outline pill as Notifications'
// `Blocked people`; the title, serif 40/52, which is the AI label) over Hillside on band 0. Not Account's
// frame: `Framed` scrolls Back and New chat away at a conversation's end, which is where a chat sits.
// Under the header, the conversation on band 0's land: a column of typed entries x 20–370, 12 apart, so
// step 6's cards join it as more kinds. The composer is pinned 8 above the safe area, or 8 above the
// keyboard (`keyboard`). `end` scrolls the conversation to its last entry; `consent` veils the screen in
// the sky and lays the consent sheet over it.
//   user       right-aligned bubble, `primary`, 17/23 `onPrimary`, radius 20 (`radius.lg`), at least 56
//              from the left
//   assistant  a Card the column's width, 17/23 `text`; `• ` lines kept as written, long names wrapping
//   working    the spinner and a 15/21 line in `landHint` (band 0's AA ink), while a tool runs
//   note       a device action: one centred 15/21 `landHint` line
//   error      ErrorBanner, its screen margins dropped
//   notice     a Card: a 16/22 sentence, and `action` as a filled `md` pill under it
//   intro      a new chat's Card: what it is, then example requests as outline pills
//   card       step 6: a call waiting for the user's tap (`ConfirmCard`)
//   choose     step 7c: rows to pick one from (`ChooseCard`)
// `dim` fades an entry, as an outdated or full chat's old entries are.
const CHAT_TEXT = { fontFamily: fontOf.sans, fontSize: 17, lineHeight: '23px' };
const quiet = (t, style = {}) => T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.landHint, ...style }, t);
const CHAT_INTRO = "I'm an AI assistant for your lists. I can add, tick off and remove items, make and share lists, and change settings, all from a message. I can get things wrong, so check what I've done.";
// Fixed copy every user sees, so they name no list and no person: tapping one fills the composer to edit.
const CHAT_EXAMPLES = ['Add milk and eggs to my list', "What's still left to buy?", 'Share a list with a friend', 'Switch to the night theme'];
function ChatEntry(e) {
  const html = {
    user: () => R({ justifyContent: 'flex-end', paddingLeft: 56 },
      V({ flex: '0 1 auto', paddingLeft: 14, paddingRight: 14, paddingTop: 10, paddingBottom: 10, borderRadius: 20, backgroundColor: C.primary },
        T({ ...CHAT_TEXT, color: C.onPrimary }, e.text)), 'bubble'),
    assistant: () => Card({ paddingLeft: 16, paddingRight: 16, paddingTop: 12, paddingBottom: 12 }, T({ ...CHAT_TEXT, color: C.text }, e.text)),
    working: () => R({ alignItems: 'center', gap: 10, paddingLeft: 4 }, Spinner(C.landHint) + quiet(e.text)),
    note: () => quiet(e.text, { textAlign: 'center' }),
    error: () => ErrorBanner(e.text, { marginLeft: 0, marginRight: 0, marginTop: 0 }),
    notice: () => Card({ paddingLeft: 16, paddingRight: 16, paddingTop: 14, paddingBottom: 14 },
      T({ fontFamily: fontOf.sans, fontSize: 16, lineHeight: '22px', color: C.text }, e.text) +
      (e.action ? R({ marginTop: 12 }, PillButton({ label: e.action, variant: 'filled', size: 'md' })) : '')),
    intro: () => Card({ paddingLeft: 16, paddingRight: 16, paddingTop: 14, paddingBottom: 16 },
      T({ ...CHAT_TEXT, color: C.text }, CHAT_INTRO) +
      T({ marginTop: 14, fontFamily: fontOf.sans, fontSize: 14, lineHeight: '19px', color: C.textSecondary }, 'Try asking') +
      V({ marginTop: 8, gap: 8, alignItems: 'flex-start' }, CHAT_EXAMPLES.map((x) => PillButton({ label: x })).join(''))),
    card: () => ConfirmCard(e),
    choose: () => ChooseCard(e),
  }[e.kind]();
  return e.dim ? V({ opacity: 0.45 }, html) : html;
}

// New (task 36 step 6): a confirmation card, inline in the conversation where the model made the call,
// scrolling with it (the owner's pick over pinning it above the composer). A Card the column's width,
// padded 16/14: what the call does (16/22 `sansSemiBold`), then its targets as labelled rows — the labels
// a column as wide as the widest (15/21 `textSecondary`), the values 16/22 `text`, each **one line, cut
// with `…`**: names have no length cap, and a card that grew with one could push its buttons off the
// screen. The names are the database's, never the model's (`seen`). A note (15/21 `textSecondary`) says
// what can't be undone. Then Cancel and the confirm, half each, 11 apart, as Sharing's confirm: `danger`
// where the UI confirms first (remove, leave, withdraw, block), `filled` for invite and role change.
// `state`: `waiting`; `confirming` (confirmed, its answer on its way or waiting for the message's other
// cards: both buttons disabled, the confirm saying what it is doing); `cancelling` (both disabled);
// then the outcome line in place of the buttons — `done`, `cancelled`, or `failed` with `reason`.
const CONFIRM_KIND = {
  invite: { title: 'Invite to a list', yes: 'Invite', busy: 'Inviting…' },
  set_role: { title: 'Change a role', yes: 'Change role', busy: 'Changing…' },
  remove_member: { title: 'Remove from a list', yes: 'Remove', busy: 'Removing…', danger: true, note: "This can't be undone: they'd need a new invitation to come back." },
  leave_list: { title: 'Leave a list', yes: 'Leave', busy: 'Leaving…', danger: true, note: "You'd need a new invitation to come back." },
  withdraw_invitation: { title: 'Withdraw an invitation', yes: 'Withdraw', busy: 'Withdrawing…', danger: true },
  block: { title: 'Block a person', yes: 'Block', busy: 'Blocking…', danger: true, note: "The invitation is declined, and you won't see invitations from them. Unblock them any time under Blocked people." },
  // Step 7c: step 7b's eight, which wait only when a mark says the quarantined model may have steered
  // them. None is `danger`: the UI asks nothing before any of them (it bins items and lists without a
  // confirm, since a bin restores). A title given as a function takes the count of the card's rows.
  delete_items: { title: (n) => (n === 1 ? 'Delete an item' : `Delete ${n} items`), yes: 'Delete', busy: 'Deleting…', note: 'You can restore them: turn on Show deleted on their list.' },
  delete_list: { title: 'Delete a list', yes: 'Delete', busy: 'Deleting…', note: 'You can restore it: turn on Show deleted on Lists.' },
  accept: { title: 'Accept an invitation', yes: 'Accept', busy: 'Accepting…' },
  unblock: { title: 'Unblock a person', yes: 'Unblock', busy: 'Unblocking…', note: "You'll see their invitations again, including any still waiting." },
  add_items: { title: (n) => (n === 1 ? 'Add an item' : `Add ${n} items`), yes: 'Add', busy: 'Adding…' },
  rename_item: { title: (n) => (n === 1 ? 'Rename an item' : `Rename ${n} items`), yes: 'Rename', busy: 'Renaming…' },
  rename_list: { title: 'Rename a list', yes: 'Rename', busy: 'Renaming…' },
  create_list: { title: 'Create a list', yes: 'Create', busy: 'Creating…' },
  // Task 49 step 4: notes the assistant writes, which wait only when a mark says so, as step 7b's do.
  set_note: { title: (n) => (n === 1 ? 'Change a note' : `Change ${n} notes`), yes: 'Save', busy: 'Saving…' },
};
const ROLE_CARD = { reader: 'Reader', writer: 'Writer', owner: 'Owner' };
// Step 7c: a card's rows (the items a delete bins, the titles an add writes, a rename's pairs) sit in a
// box that scrolls on its own once it is about eight rows tall (the owner's pick over the card growing
// with them), so Cancel and the confirm stay right under it. Nothing hides behind "and 9 more": every
// row is in the box. A row that doesn't fit peeks at the box's bottom edge, and the boot draws iOS's
// scroll indicator, as `flashScrollIndicators` shows it when the card appears.
const BOX_PAD = 8, ROW_PITCH = 26, BOX_MAX = BOX_PAD + 8 * ROW_PITCH + 11;
const CARD_VALUE = { fontFamily: fontOf.sans, fontSize: 16, lineHeight: '22px' };
function RowsBox(html, gap = 4) {
  return V({ marginTop: 10, maxHeight: BOX_MAX, overflow: 'hidden', borderRadius: 14, backgroundColor: C.controlFill, paddingLeft: 12, paddingRight: 12, paddingTop: BOX_PAD, paddingBottom: BOX_PAD },
    V({ gap }, html), 'rowsbox');
}
// A title or text in full, wrapping: since step 7a none passes 100 characters, and the card is the
// user's check on what the model wants to write, so none is cut.
const wrapped = (text, style = {}) => T({ ...CARD_VALUE, color: C.text, ...style }, text).replace('class="t"', 'class="t wrapname"');
const bullet = (text) => R({ gap: 8 }, T({ ...CARD_VALUE, color: C.textSecondary }, '•') + V({ flex: '1 1 0', minWidth: 0 }, wrapped(text)));
// A rename: the current title in `textSecondary`, the new one under it after an arrow. No
// strikethrough: a ticked item already wears one.
const pair = ([from, to]) => V({},
  T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary }, from).replace('class="t"', 'class="t wrapname"') +
  R({ gap: 6, marginTop: 1 }, V({ marginTop: 3 }, icon('arrowRight', C.textSecondary, 16)) + V({ flex: '1 1 0', minWidth: 0 }, wrapped(to))));
// Task 49 step 4: a note the call writes, under its item's title. The title in `textSecondary`, as a
// rename's current title is; the note in full under it, wrapping and keeping its line breaks, since the
// card is the user's check on what the model wants to write and a note runs to 1,000 characters. A
// note removed (`null`) reads "No note" in `textSecondary`.
const noteRow = ([title, note]) => V({},
  T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary }, title).replace('class="t"', 'class="t wrapname"') +
  V({ marginTop: 1 }, note === null
    ? T({ ...CARD_VALUE, color: C.textSecondary }, 'No note')
    : wrapped(note, { whiteSpace: 'pre-wrap' })));
// `words` (task 36 step 9, check scenes only): another language's text for the card, `{ title, yes, busy,
// cancel, note, labels }`, `labels` keyed by the English row label. Both buttons `fit`, as the app's do.
function ConfirmCard(e) {
  const k = { ...CONFIRM_KIND[e.type], ...(e.words || {}) };
  const word = (label) => (e.words && e.words.labels && e.words.labels[label]) || label;
  const second = { fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary };
  // A value cut to one line (step 6: a person's or a list's name), or (step 7c) a text the call will
  // write, wrapping in full. A wrapping row comes last, so the two columns stay lined up.
  const rows = [
    e.person && ['Person', e.person],
    e.list && ['List', e.list],
    e.role && [e.type === 'set_role' ? 'New role' : 'Role', ROLE_CARD[e.role]],
    e.newName && ['New name', e.newName, true],
    e.name && ['Name', e.name, true],
  ].filter(Boolean);
  // Two columns side by side, so the values line up after the widest label in any language.
  const table = rows.length
    ? R({ marginTop: 8, gap: 12 },
      V({ gap: 4 }, rows.map(([label]) => T({ ...second, lineHeight: '22px', whiteSpace: 'nowrap' }, word(label))).join('')) +
      V({ flex: '1 1 0', minWidth: 0, gap: 4 }, rows.map(([, value, wraps]) => wraps
        ? wrapped(value)
        : T({ fontFamily: fontOf.sans, fontSize: 16, lineHeight: '22px', color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, value).replace('class="t"', 'class="t cardname"')).join('')))
    : '';
  // `lists` (the owner, 2026-11-11: a card that names items names their list too): items from more
  // than one list, as `[list, rows]` in the order the call names them. One list is the labelled `List`
  // row above; several head their own rows inside the box, each list's name one line, cut with `…`.
  const listed = e.items || e.texts || e.pairs || e.notes || (e.lists && e.lists.flatMap(([, rows]) => rows));
  const rowsOf = (rows) => Array.isArray(rows[0])
    ? V({ gap: 8 }, rows.map(pair).join(''))
    : V({ gap: 4 }, rows.map(bullet).join(''));
  const group = ([list, rows]) => V({ gap: 4 },
    T({ fontFamily: fontOf.sansSemiBold, fontSize: 15, lineHeight: '21px', color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, list).replace('class="t"', 'class="t cardname"') +
    rowsOf(rows));
  // Pairs 8 apart, two lines each: about four in view, half of the fifth peeking.
  const box = e.lists ? RowsBox(e.lists.map(group).join(''), 12)
    : e.pairs ? RowsBox(e.pairs.map(pair).join(''), 8)
    : e.notes ? RowsBox(e.notes.map(noteRow).join(''), 8) : listed ? RowsBox(listed.map(bullet).join('')) : '';
  const title = typeof k.title === 'function' ? k.title(listed.length) : k.title;
  const note = k.note ? T({ ...second, marginTop: 8 }, k.note).replace('class="t"', 'class="t confirm"') : '';
  const state = e.state || 'waiting';
  const half = { flex: '1 1 0' };
  const outcome = {
    done: () => R({ alignItems: 'center', gap: 8 }, icon('check', C.text, 16) + T({ ...second, color: C.text }, 'Done')),
    cancelled: () => T(second, 'Cancelled'),
    failed: () => T({ ...second, color: C.error }, `Not done: ${e.reason}`),
  }[state];
  const busy = state === 'confirming' || state === 'cancelling';
  const actions = outcome
    ? V({ marginTop: 12 }, outcome())
    : R({ gap: 11, marginTop: 14 },
      PillButton({ label: k.cancel || 'Cancel', size: 'md', disabled: busy, fit: true, style: half }) +
      PillButton({ label: state === 'confirming' ? k.busy : k.yes, variant: k.danger ? 'danger' : 'filled', size: 'md', disabled: busy, fit: true, style: half }));
  return Card({ paddingLeft: 16, paddingRight: 16, paddingTop: 14, paddingBottom: 16 },
    T({ fontFamily: fontOf.sansSemiBold, fontSize: 16, lineHeight: '22px', color: C.text }, title) + table + box + note + actions);
}

// New (task 36 step 7c, design point 11): a choose card. When the user's words match more than one row
// ("which Lidl?"), the model offers them here instead of asking in text. A Card as a confirmation card
// is, inline where the model made the call: the question (the model's own text, handles swapped for
// names, as in a reply) as its heading, then one button per row, then Cancel, half a row, where a
// confirmation card's Cancel sits. A row shows its name alone (point 11), from the map: two rows with
// one name look alike, which is accepted gap 3. Each row is a button shaped as the composer is, the `md`
// pill's ring and height (46, radius 23) with its text (16/22 `sansMedium`) left-aligned and wrapping,
// so one line reads as a pill and more lines as a rounded box: a name is never cut, since the user
// picks by it. `state`: `waiting`; `picking` (the tapped row filled, the rest and Cancel disabled, its
// answer on its way or waiting for the message's other cards); `picked`, the same without Cancel; or
// `cancelled`, every row faded and the outcome line. `picked` is the tapped row's index.
function ChooseCard(e) {
  const state = e.state || 'waiting';
  const chosen = state === 'picking' || state === 'picked';
  const row = (name, i) => {
    const on = chosen && i === e.picked;
    const look = { minHeight: 46, borderRadius: 23, border: `1px solid ${on ? C.primary : C.outline}`, backgroundColor: on ? C.primary : 'transparent', paddingLeft: 18, paddingRight: 18, paddingTop: 11, paddingBottom: 11, alignItems: 'center', gap: 10 };
    if (state !== 'waiting' && !on) look.opacity = 0.45;
    return R(look,
      V({ flex: '1 1 0', minWidth: 0 }, T({ fontFamily: fontOf.sansMedium, fontSize: 16, lineHeight: '22px', color: on ? C.onPrimary : C.text }, name)) +
      (on ? icon('check', C.onPrimary, 16) : ''), 'choice');
  };
  const second = { fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary };
  // Half the row less half the 11 gap, as a confirmation card's Cancel: a `flex: 1` spacer beside it
  // would not take the pill's padding, and Cancel would come out wider.
  const half = { width: 'calc((100% - 11px) / 2)' };
  const actions = state === 'cancelled'
    ? V({ marginTop: 12 }, T(second, 'Cancelled'))
    : state === 'picked'
      ? ''
      : R({ marginTop: 14 }, PillButton({ label: 'Cancel', size: 'md', disabled: state === 'picking', style: half }));
  return Card({ paddingLeft: 16, paddingRight: 16, paddingTop: 14, paddingBottom: 16 },
    T({ fontFamily: fontOf.sansSemiBold, fontSize: 16, lineHeight: '22px', color: C.text }, e.question) +
    V({ marginTop: 12, gap: 8 }, e.rows.map(row).join('')) + actions);
}

// The composer: the Add bar's surface (List detail's and Sharing's field-with-a-button), radius 26 so one
// line is a pill and more lines a rounded box, growing up to five lines of 17/23 text. The 44 round
// button sits bottom-right, 3 in: send (`arrowUp`) in `primary`, `primaryDisabled` while the text is
// blank; Stop (`stop`) in `primary` while a turn runs (`running`).
// Task 46 step 1: `mic` adds the Microphone, 44 round, left of send, the row's 8 apart, so the text box
// narrows by 52: idle, a 1 pt `outline` ring and the glyph 20 in `text`; while a turn runs, that faded to
// 0.45 (IconButton's `disabled`); `listening`, filled `primary` with the glyph in `onPrimary` (`micLook`
// 'alt': `error`/`onError`, for comparison only). While listening send is enabled, blank or not, and a
// blank box shows `Listening…`.
function Composer({ text = '', placeholder = 'Ask about your lists', running = false, mic = false, listening = false, micLook }) {
  const fill = running || listening || text.trim() ? C.primary : C.primaryDisabled;
  const button = V({ width: 44, height: 44, borderRadius: 999, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' },
    icon(running ? 'stop' : 'arrowUp', C.onPrimary, 20), 'ib send');
  const [on, onInk] = micLook === 'alt' ? [C.error, C.onError] : [C.primary, C.onPrimary];
  const micButton = !mic ? '' : V({ width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', border: `1px solid ${listening ? on : C.outline}`, backgroundColor: listening ? on : 'transparent', ...(running ? { opacity: 0.45 } : {}) },
    listening ? icon('wave', onInk, 20) : icon('mic', C.text, 20), 'ib mic');
  const shown = text || (listening ? 'Listening…' : placeholder);
  return R({ ...barSurface(), borderRadius: 26, minHeight: 52, alignItems: 'flex-end', gap: 8, paddingLeft: 16, paddingRight: 3, paddingTop: 3, paddingBottom: 3 },
    V({ flex: '1 1 0', paddingTop: 10.5, paddingBottom: 10.5 }, T({ ...CHAT_TEXT, color: text ? C.text : C.textMuted }, shown).replace('class="t"', 'class="t composer"')) + micButton + button, 'composerbar');
}

// Task 46 step 1: a voice failure, about the composer, not the conversation: one quiet line just above
// it (15/21 `landHint`, the conversation's notes' ink), 4 in as the working line, 8 over the pill, left-
// aligned and wrapping; `settings` puts a filled `sm` `Settings` pill beside it, centred on it: an
// outline pill's ring (`outline`, made for the sky) vanishes on band 0's land, 1.67:1 by day and 1.01 by
// night, where the filled one has 8.62 and 4.74. Gone at the next Microphone tap or keystroke (step 2).
function VoiceNote({ text, settings }) {
  return R({ alignItems: 'center', gap: 12, marginLeft: 20, marginRight: 20, paddingLeft: 4, marginBottom: 8 },
    V({ flex: '1 1 0', minWidth: 0 }, quiet(text).replace('class="t"', 'class="t vnote"')) +
    (settings ? PillButton({ label: 'Settings', variant: 'filled' }) : ''));
}

// The consent sheet (D9): what turning the assistant on means, before the first message. Its claims are
// step 2's list, the second line reworded in step 7c for what the assistant sends since step 7 (your
// messages always; names, titles and email addresses only when it must read them), which step 8's
// privacy text matches. Task 49 step 4 added notes ("item titles and notes"). A Card x 20–370, 8 above the safe area,
// padded 24 as Sign in's; the title serif 30/38 as `Sign in`; the lines 15.5/22 `text`; the Privacy
// Policy link in Account's link style; Turn on (filled `lg`) over Not now (outline `lg`).
const CONSENT_TITLE = 'Turn on the AI assistant?';
const CONSENT_LINES = [
  'The assistant is an AI. It can make mistakes, so check what it does.',
  "It always sends your messages to Anthropic, a US company. It also sends list names, item titles and notes, and people's names and email addresses, including what other members typed, but only when it must read them to answer you.",
  "There's a daily limit on how much you can use it.",
  'You can turn it off any time in Account.',
];
function ConsentSheet() {
  return V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 2 },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.skyTop, opacity: 0.72 }) +
    Card({ position: 'absolute', left: 20, right: 20, bottom: INSET_BOTTOM + 8, paddingLeft: 24, paddingRight: 24, paddingTop: 24, paddingBottom: 24 },
      T({ fontFamily: fontOf.serif, fontSize: 30, lineHeight: '38px', top: -1.33, color: C.text }, CONSENT_TITLE) +
      V({ marginTop: 12, gap: 10 }, CONSENT_LINES.map((l) => T({ fontFamily: fontOf.sans, fontSize: 15.5, lineHeight: '22px', color: C.text }, l).replace('class="t"', 'class="t consent"')).join('')) +
      R({ marginTop: 12 }, T({ fontFamily: fontOf.sans, fontSize: 15, lineHeight: '21px', color: C.textSecondary, textDecoration: 'underline' }, 'Privacy Policy').replace('class="t"', 'class="t link"')) +
      PillButton({ label: 'Turn on', variant: 'filled', size: 'lg', style: { marginTop: 20 } }) +
      PillButton({ label: 'Not now', size: 'lg', style: { marginTop: 12 } })), 'consent');
}

// The hill's edge alone, Hillside's without the sun and its strip: the collapsed header's foot.
function HillEdge(ground) {
  const rim = id('heRim'), land = `${hillEdge(W / 100, 0)} L${W},${HILL_H} L0,${HILL_H} Z`;
  return V({ height: HILL_H }, `<svg width="${W}" height="${HILL_H}"><defs><linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1">${rimStops()}</linearGradient></defs><rect width="${W}" height="${HILL_H}" fill="${C.skyHorizon}"/><path d="${land}" fill="${ground}"/><path d="${land}" fill="url(#${rim})"/></svg>`);
}

function ChatScreen(s) {
  const ground = band(0);
  // While the keyboard is up the header collapses (the owner's call: on the SE, with the full header, 33
  // pt of conversation showed): one row, the title set 17 `sansMedium` between Back and New chat, so the
  // AI label stays, then the hill's edge, 10 below the row, without the sun.
  const collapsed = !!s.keyboard;
  const rowTitle = collapsed
    ? T({ flex: '1 1 0', textAlign: 'center', fontFamily: fontOf.sansMedium, fontSize: 17, color: C.text, whiteSpace: 'nowrap' }, 'AI assistant').replace('class="t"', 'class="t title"')
    : '';
  const headerRow = R({ height: 36, alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 20, paddingRight: 20 },
    IconButton({ outline: C.outline, glyph: icon('chevronLeft', C.text, 18) }) + rowTitle + PillButton({ label: 'New chat' }));
  const title = collapsed
    ? V({ height: 10 })
    : T({ marginTop: 10, paddingLeft: 20, paddingRight: 20, fontFamily: fontOf.serif, fontSize: 40, lineHeight: '52px', top: -1.33, color: C.text, whiteSpace: 'nowrap' }, 'AI assistant').replace('class="t"', 'class="t title"');
  const block = V({ paddingTop: INSET + 13 },
    V({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, '<div class="skyfill"></div>') + headerRow + title);
  const header = V({ backgroundColor: C.skyHorizon }, block + (collapsed ? HillEdge(ground.color) : Hillside({ ground: ground.color })));
  const conversation = V({ flex: '1 1 0', overflow: 'hidden' },
    V({ position: 'absolute', top: 0, left: 0, right: 0, paddingLeft: 20, paddingRight: 20, paddingTop: 12, paddingBottom: 12, gap: 12 },
      (s.entries || []).map(ChatEntry).join(''), 'conv'), 'region');
  // Task 46: the Microphone is absent under the consent sheet (step 2's rule 1), so `chat-consent` is as before.
  const composer = V({ paddingTop: 8, paddingBottom: (s.keyboard ? KB_H : INSET_BOTTOM) + 8 },
    (s.voiceNote ? VoiceNote(s.voiceNote) : '') + Composer({ mic: !s.consent, listening: !!s.listening, micLook: s.micLook, ...(s.composer || {}) }));
  return V({ width: W, height: H, overflow: 'hidden', backgroundColor: ground.color },
    header + conversation + composer + (s.keyboard ? Keyboard() : '') + (s.consent ? ConsentSheet() : '') +
    StatusBar() + (s.keyboard ? '' : HomeIndicator()));
}

function headerButton(s) {
  if (!s.button) return '';
  return IconButton({ outline: C.outline, glyph: icon(s.button.glyph, C.text, 18), dot: s.button.dot });
}

function slot(s) {
  const k = s.slot;
  if (!k) return '';
  if (k.kind === 'add') return AddBar(k);
  if (k.kind === 'sentence') return Sentence(k) + (k.panelHeight ? V({ height: 44 }) : '');
  if (k.kind === 'search') return SearchPanel(k);
  return '';
}

// ---------- Scenes ----------
const L = (name, role = 'owner', deleted = false) => ({ name, role, deleted });
const I = (title, done = false, deleted = false) => ({ title, done, deleted });
// Sort buttons. Fixed priority: To Do, then A–Z, then date. Date is always on, as the last tie-break.
const dateBtn = (dir = 'up') => ({ face: 'Date', arrow: dir === 'up' ? 'arrowUp' : 'arrowDown', on: true });
const azBtn = (dir) => ({ face: dir === 'desc' ? 'Z–A' : 'A–Z', on: !!dir });
const todoBtn = (dir) => ({ face: dir === 'last' ? 'To Do Last' : 'To Do First', on: !!dir });
// Left to right in priority order: the leftmost lit button decides first.
const listSorts = ({ date, az } = {}) => [azBtn(az), dateBtn(date)];
const itemSorts = ({ date, az, todo } = {}) => [todoBtn(todo), azBtn(az), dateBtn(date)];
const PLUS = { glyph: 'plus' };
const MAGNIFIER = (dot) => ({ glyph: 'search', dot });
const ACCOUNT = { screen: 'account', email: 'maya@example.com', name: 'Maya' };
// As the current Account mockups draw it: Auto, with when it next switches.
const AUTO = { checked: 'Auto', next: { day: 'Night from 7:48 PM', night: 'Day from 6:52 AM' } };
const APPLE = { type: 'CONTINUE', order: 'first', day: 'BLACK', night: 'WHITE' };
// Apple's relay addresses: ten random characters at a domain only Apple issues.
const RELAY = 'k2x9dqvmp7@privaterelay.appleid.com';
const RELAY_NOTE = 'This address hides your real email. On another iPhone, use Sign in with Apple. On Android or the web, sign in with this address, and Apple forwards the code to your inbox.';

// Task 28. Newest first; two unread. `Maya` and `Weekend BBQ` stand for any name and list.
const N = (kind, actor, list, extra) => ({ kind, actor, list, ...extra });
const NOTIFICATIONS = [
  N('invite', 'Maya', 'Weekend BBQ', { role: 'writer', age: '2 min ago', state: 'pending', unread: true }),
  N('accepted', 'Sam', 'Camping trip', { age: '1 h ago', unread: true }),
  N('invite', 'Alex', 'Hardware store', { role: 'owner', age: '5 h ago', state: 'joined' }),
  N('declined', 'Jordan', 'Pharmacy', { age: '1 d ago' }),
  N('invite', 'Sam', 'Ski trip', { role: 'writer', age: '2 d ago', state: 'declined' }),
  N('invite', 'Priya', 'Birthday party', { role: 'reader', age: '3 d ago', state: 'unavailable' }),
  N('invite', 'Priya', 'Book club', { role: 'reader', age: '4 d ago', state: 'pending' }),
];
// No cap on a name's length (`set_name` checks only the 3-character minimum), nor on a list's.
const LONG_NAME = 'Maximilian Alexander Fitzgerald-Montgomery';
const LONG_LIST = "Grandma's 90th birthday garden party supplies";
const OLDER_NOTIFICATIONS = [
  N('invite', 'Riley', 'Moving house', { role: 'writer', age: '8 d ago', state: 'joined' }),
  N('declined', 'Casey', 'Christmas dinner', { age: '10 d ago' }),
  N('invite', 'Jordan', 'Groceries', { role: 'reader', age: '12 d ago', state: 'declined' }),
  // An accepted answer for a list the inviter has since left: no chevron.
  N('accepted', 'Priya', 'Pharmacy', { age: '14 d ago', held: false }),
  N('invite', LONG_NAME, LONG_LIST, { role: 'writer', age: '19 d ago', state: 'pending' }),
  N('declined', 'Alex', 'Garden centre', { age: '23 d ago' }),
  N('invite', 'Sam', 'Old groceries', { role: 'writer', age: '27 d ago', state: 'unavailable' }),
];
// Task 47. An address as typed, lowercase as the database keeps it, and one past 40 characters.
const ANNA = 'anna.kowalska@gmail.com';
const LONG_ADDRESS = 'aleksandra.wisniewska-kowalczyk@outlook.com';
const SHARING = { screen: 'sharing', button: 'Invite', placeholder: INVITE_PLACEHOLDER, members: [{ name: 'Maya', role: 'owner', you: true }, { name: 'Sam', role: 'writer' }], invited: [{ name: 'Priya', role: 'reader', age: '5 h ago' }, { name: 'Jordan', role: 'writer', age: '2 d ago' }] };
const EMAIL_INVITED = [
  { email: LONG_ADDRESS, role: 'writer', age: '4 d ago', hint: true },
  { name: 'Jordan', role: 'writer', age: '2 d ago' },
  { email: ANNA, role: 'reader', age: '1 d ago' },
  { name: 'Priya', role: 'reader', age: '5 h ago' },
];
const CAP_NOTE = "ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.";
const MANY_BLOCKED =['Riley', 'Casey', 'Morgan', 'Taylor', 'Jamie', 'Quinn', 'Avery', LONG_NAME, 'Drew', 'Robin'].map((name) => ({ name }));

const SCENES = {
  // Calibration: the app as task 20 step 5 shot it on the 17e.
  'calib-lists': {
    screen: 'lists',
    header: 'pill',
    slot: { kind: 'add', placeholder: 'New list name', button: 'Create', disabled: true },
    toggle: { checked: false, label: 'Show 24 deleted' },
    rows: [L('Groceries'), L('Hardware store'), L('Pharmacy'), L('Weekend BBQ', 'writer'), L('Birthday party', 'reader'), L('Camping trip')],
  },
  'calib-detail': {
    screen: 'detail',
    slot: { kind: 'add', placeholder: 'Add an item', button: 'Add', disabled: true },
    toggle: { checked: true, label: 'Show 1 deleted' },
    rows: [I('Milk'), I('Bread', true), I('Eggs'), I('Apples'), I('Coffee', false, true)],
  },

  // The ten. Bin mode entered from the default search mode: the sentence takes the field's place,
  // the sort row's 44pt stays as sky, so `Show deleted` does not move.
  'lists-screen-bin': {
    screen: 'lists',
    slot: { kind: 'sentence', text: 'Deleted lists, newest first.', panelHeight: true },
    toggle: { checked: true, label: 'Show deleted' },
    rows: [L('Christmas dinner', 'owner', true), L('Ski trip', 'writer', true), L('Moving house', 'owner', true), L('Old groceries', 'owner', true)],
  },
  'list-detail-screen-bin': {
    screen: 'detail',
    slot: { kind: 'sentence', text: 'Deleted items, newest first.', panelHeight: true },
    toggle: { checked: true, label: 'Show deleted' },
    rows: [I('Paper towels', false, true), I('Coffee', true, true), I('Butter', false, true), I('Rice', false, true)],
  },
  'lists-screen-search': {
    screen: 'lists',
    button: PLUS,
    slot: { kind: 'search', placeholder: 'Search lists', value: 'gro', sorts: listSorts({ az: 'asc' }) },
    coverage: { text: 'Searching 100 of 240 lists · loading the rest…' },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [L('Big grocery run'), L('Groceries'), L('Grove Street party'), L('Weekend groceries', 'writer')],
  },
  'list-detail-screen-search': {
    screen: 'detail',
    button: PLUS,
    slot: { kind: 'search', placeholder: 'Search items', value: 'mi', sorts: itemSorts({ az: 'asc', todo: 'first' }) },
    coverage: { text: 'Searched the 400 loaded items. The rest need a connection.', tryAgain: true },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [I('Jasmine rice'), I('Mince'), I('Mint'), I('Miso paste'), I('Salami'), I('Oat milk', true)],
  },
  'list-detail-screen-search-sorted': {
    screen: 'detail',
    button: MAGNIFIER(true),
    slot: { kind: 'add', placeholder: 'Add an item', button: 'Add', disabled: true },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [I('Oat milk'), I('Eggs'), I('Cherry tomatoes'), I('Coffee beans'), I('Greek yogurt'), I('Sourdough bread', true), I('Olive oil', true), I('Bananas', true)],
  },

  // Review drafts only: the empty bin (question 7) and the new resting state (search mode).
  'lists-screen-bin-empty': {
    screen: 'lists',
    slot: { kind: 'sentence', text: 'Deleted lists, newest first.', panelHeight: true },
    toggle: { checked: true, label: 'Show deleted' },
    rows: [],
    empty: { title: 'The bin is empty', hint: 'Deleted lists wait here for 30 days.' },
  },
  'list-detail-screen-bin-empty': {
    screen: 'detail',
    slot: { kind: 'sentence', text: 'Deleted items, newest first.', panelHeight: true },
    toggle: { checked: true, label: 'Show deleted' },
    rows: [],
    empty: { title: 'The bin is empty', hint: 'Deleted items wait here for 30 days.' },
  },
  'lists-screen-search-resting': {
    screen: 'lists',
    button: PLUS,
    slot: { kind: 'search', placeholder: 'Search lists', value: '', sorts: listSorts() },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [L('Groceries'), L('Hardware store'), L('Pharmacy'), L('Weekend BBQ', 'writer'), L('Birthday party', 'reader'), L('Camping trip')],
  },
  'list-detail-screen-search-resting': {
    screen: 'detail',
    button: PLUS,
    slot: { kind: 'search', placeholder: 'Search items', value: '', sorts: itemSorts() },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [I('Milk'), I('Bread', true), I('Eggs'), I('Apples'), I('Coffee beans'), I('Bananas')],
  },

  // Task 25: Account and Sign in. Calibration first: the app as task 20 step 5 shot it on the 17e.
  'calib-account': { ...ACCOUNT, appearance: { checked: 'theme' } },
  'calib-account-editing': { ...ACCOUNT, appearance: { checked: 'theme' }, editing: { value: 'Maya' }, everywhere: true },
  'calib-sign-in': { screen: 'signIn' },

  // Deleting an account: its own card under the sign-out card, its confirm opening in place.
  'account-screen-delete': { ...ACCOUNT, appearance: AUTO, del: 'rest' },
  // Opening the confirm scrolls it into view: on the 17e the open card ends 12 pt past the safe area.
  'account-screen-delete-confirm': { ...ACCOUNT, appearance: AUTO, del: 'confirm', reveal: true },
  // The offline failure, inside the delete card above its control (the confirm closes on failure).
  'account-screen-delete-offline': { ...ACCOUNT, appearance: AUTO, del: 'rest', delError: 'You need a connection to delete your account.' },
  'sign-in-screen-deleted': { screen: 'signIn', notice: 'Your account was deleted.' },

  // Task 26: Sign in with Apple. Apple's button first, `CONTINUE`, black by day and white by night.
  'sign-in-screen-apple': { screen: 'signIn', apple: APPLE },
  // A relay address (Hide My Email) with Share beside it, and how to sign in elsewhere under it.
  // Share leaves the address too little room for one line, so it wraps, between letters.
  'account-screen-hidden-email': { ...ACCOUNT, email: RELAY, appearance: AUTO, del: 'rest', relayNote: RELAY_NOTE, share: true },

  // Task 28: invitations, notifications and blocking. The four `lists-screen-*` scenes above now draw
  // the round header; this one adds the bell's dot to Lists at rest.
  'lists-screen-unread': {
    screen: 'lists',
    button: PLUS,
    unread: true,
    slot: { kind: 'search', placeholder: 'Search lists', value: '', sorts: listSorts() },
    toggle: { checked: false, label: 'Show deleted' },
    rows: [L('Groceries'), L('Hardware store'), L('Pharmacy'), L('Weekend BBQ', 'writer'), L('Birthday party', 'reader'), L('Camping trip')],
  },
  'notifications-screen': { screen: 'notifications', items: NOTIFICATIONS },
  // The end of the loaded page: older notifications, the long name and list, and the next page's spinner.
  'notifications-screen-more': { screen: 'notifications', items: OLDER_NOTIFICATIONS, more: true, end: true },
  'notifications-screen-block-confirm': { screen: 'notifications', items: [{ ...NOTIFICATIONS[0], confirm: true }, ...NOTIFICATIONS.slice(1)] },
  'notifications-screen-empty': { screen: 'notifications', items: [] },
  'blocked-people-screen': { screen: 'blocked', people: [{ name: 'Maya' }, { name: 'Jordan' }, { name: 'Alex' }] },
  'blocked-people-screen-more': { screen: 'blocked', people: MANY_BLOCKED, more: true, end: true },
  'blocked-people-screen-empty': { screen: 'blocked', people: [] },
  'account-screen-blocked': { ...ACCOUNT, appearance: AUTO, del: 'rest', blocked: true },
  // A check, not a mockup: the delete confirm's `reveal` with the extra card above it.
  'check-account-blocked-delete-confirm': { ...ACCOUNT, appearance: AUTO, del: 'confirm', reveal: true, blocked: true },

  // Task 32: the website's pages at Account's foot, scrolled to the bottom, where they sit.
  'account-screen-links': { ...ACCOUNT, appearance: AUTO, del: 'rest', blocked: true, links: true, end: true },
  // Checks, not mockups: how the row wraps in two long languages.
  'check-account-links-de': { ...ACCOUNT, appearance: AUTO, del: 'rest', blocked: true, links: ['Datenschutzerklärung', 'Nutzungsbedingungen', 'Support'], end: true },
  'check-account-links-ru': { ...ACCOUNT, appearance: AUTO, del: 'rest', blocked: true, links: ['Политика конфиденциальности', 'Условия использования', 'Поддержка'], end: true },
  'sharing-screen-invited': {
    screen: 'sharing',
    button: 'Invite',
    members: [{ name: 'Maya', role: 'owner', you: true }, { name: 'Sam', role: 'writer' }],
    invited: [{ name: 'Priya', role: 'reader', age: '5 h ago' }, { name: 'Jordan', role: 'writer', age: '2 d ago' }],
  },

  // Task 47: inviting by email address, on `sharing-screen-invited`'s owner view.
  'sharing-screen-invite-email': { ...SHARING, query: ANNA, suggestions: [{ email: ANNA }] },
  // A layout check: the name search matches `%query%`, so a whole address meets a name only inside one.
  'sharing-screen-invite-email-names': { ...SHARING, query: ANNA, suggestions: [{ email: ANNA }, { name: 'Anna Kowalska' }, { name: 'Anna Nowak' }] },
  'sharing-screen-invite-email-long': { ...SHARING, query: LONG_ADDRESS, suggestions: [{ email: LONG_ADDRESS }] },
  // Invited, oldest first as `pending_invitations_of` orders it, scrolled to its end: the long address
  // 4 days old with the hint (D9), and `anna…` a day old without it.
  'sharing-screen-invited-email': { ...SHARING, invited: EMAIL_INVITED, scrollTo: 'Invited' },
  'sharing-screen-invited-email-confirm': { ...SHARING, invited: EMAIL_INVITED.map((p) => (p.email === ANNA ? { ...p, confirm: true } : p)), scrollTo: 'Invited' },
  // The inviter's cap (`IE001`, D3), refused where Sharing shows a refusal; the pick stays made.
  'sharing-screen-invite-email-limit': { ...SHARING, query: ANNA, selected: { role: 'writer' }, error: 'You can invite 10 people by email a day.' },
  // The daily-cap note after a successful address invitation; the invitation is on Invited below it.
  'sharing-screen-invite-email-cap-note': { ...SHARING, note: CAP_NOTE, invited: [{ name: 'Jordan', role: 'writer', age: '2 d ago' }, { name: 'Priya', role: 'reader', age: '5 h ago' }, { email: ANNA, role: 'writer', age: 'just now' }], end: true },
  // The address cue (follow-up): the resting bar's placeholder, and a name search that found nobody.
  'sharing-screen-invite-email-placeholder': { ...SHARING },
  'sharing-screen-invite-email-no-match': { ...SHARING, query: 'Anna Kowalska', noMatch: true },

  // Calibration: Sharing as task 20 step 6 shot it on the 18 Pro (render at w=402 h=874 inset=62).
  'calib-sharing': {
    screen: 'sharing',
    members: [{ name: 'Maya', role: 'owner', you: true }, { name: 'Sam', role: 'writer' }, { name: 'Priya', role: 'reader' }],
  },
  'calib-sharing-member': {
    screen: 'sharing',
    manageable: false,
    members: [{ name: 'Sam', role: 'owner' }, { name: 'Maya', role: 'writer', you: true }, { name: 'Priya', role: 'reader' }],
  },
};

// Task 36: the AI chat. The six signed-in screens at rest with the floating chat button, each the
// current mockup of its screen plus `chat`; Account adds the assistant's card.
const U = (text) => ({ kind: 'user', text });
const A = (text) => ({ kind: 'assistant', text });
const NOTE = (text) => ({ kind: 'note', text });
const CHAT_EXCHANGE = [
  U("What's left on Groceries?"),
  A('Five things are still to buy on Groceries:\n• Oat milk\n• Eggs\n• Cherry tomatoes\n• Coffee beans\n• Greek yogurt'),
];
Object.assign(SCENES, {
  'lists-screen-chat': { ...SCENES['lists-screen-search-resting'], chat: true },
  'list-detail-screen-chat': { ...SCENES['list-detail-screen-search-resting'], chat: true },
  'sharing-screen-chat': { ...SCENES['sharing-screen-invited'], chat: true },
  'notifications-screen-chat': { ...SCENES['notifications-screen'], chat: true },
  'blocked-people-screen-chat': { ...SCENES['blocked-people-screen'], chat: true },
  'account-screen-assistant': { ...ACCOUNT, appearance: AUTO, del: 'rest', blocked: true, links: true, assistant: 'on', chat: true },
  // A check, not a mockup: the alternative glyph, for the owner to compare.
  'check-chat-glyph-alt': { ...SCENES['lists-screen-search-resting'], chat: 'alt' },

  'chat-screen-new': { screen: 'chat', entries: [{ kind: 'intro' }] },
  // About a screen and a half, scrolled to its end. A device action's note lands when the action does,
  // before the reply that follows it.
  'chat-screen': {
    screen: 'chat',
    end: true,
    entries: [
      ...CHAT_EXCHANGE,
      U('Tick off the eggs, and switch to the night theme'),
      NOTE('Theme set to Night'),
      A('Done: Eggs is ticked off, and the app is on the Night theme.'),
      U('Which list has the party things?'),
      A(`That's ${LONG_LIST}. It has 12 items still to buy.`),
      U('Thanks. Take me back to Groceries'),
      NOTE('Opened Groceries'),
    ],
  },
  'chat-screen-working': {
    screen: 'chat',
    entries: [U('Add what I need for a lasagne to Groceries'), A('Sure. Adding the basics for a lasagne to Groceries:'), { kind: 'working', text: 'Making changes…' }],
    composer: { running: true },
  },
  'chat-screen-keyboard': {
    screen: 'chat',
    end: true,
    keyboard: true,
    entries: CHAT_EXCHANGE,
    composer: { text: 'Add flour, butter, sugar and two lemons to Groceries, and put charcoal on the Weekend BBQ list' },
  },
  // A refusal before the server read the message: the reason as an entry, the text back in the composer.
  'chat-screen-offline': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE, { kind: 'error', text: "You're offline. Your message wasn't sent." }],
    composer: { text: 'Move the oat milk to Weekend BBQ' },
  },
  'chat-screen-over-quota': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE, { kind: 'notice', text: "You've used today's assistant allowance. It resets at 1:00 AM." }],
    composer: { text: 'And what about Pharmacy?' },
  },
  'chat-screen-outdated': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE.map((e) => ({ ...e, dim: true })), { kind: 'notice', text: 'The assistant has been updated. Start a new chat.', action: 'New chat' }],
    composer: { text: 'And what about Pharmacy?' },
  },
  'chat-consent': { screen: 'chat', entries: [{ kind: 'intro' }], consent: true },
});

// Task 36 step 6: confirmation cards. The composer stays open while a card waits (the owner's pick):
// sending a message cancels the open cards.
const CONFIRM = (type, more) => ({ kind: 'card', type, ...more });
const INVITE_CELINA = { person: 'Celina Test', list: 'Groceries', role: 'reader' };
Object.assign(SCENES, {
  'chat-screen-confirm': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE, U('Invite Celina Test to Groceries as a reader'), CONFIRM('invite', INVITE_CELINA)],
  },
  'chat-screen-confirm-done': {
    screen: 'chat',
    end: true,
    entries: [
      ...CHAT_EXCHANGE,
      U('Invite Celina Test to Groceries as a reader'),
      CONFIRM('invite', { ...INVITE_CELINA, state: 'done' }),
      A('The invitation is sent. Celina Test can join Groceries as a reader after accepting it.'),
    ],
  },
  // Two calls from one message: the role change confirmed, waiting for the removal's answer.
  'chat-screen-confirm-two': {
    screen: 'chat',
    end: true,
    entries: [
      U('On Weekend BBQ, make Sam a reader and take Priya off the list'),
      CONFIRM('set_role', { person: 'Sam', list: 'Weekend BBQ', role: 'reader', state: 'confirming' }),
      CONFIRM('remove_member', { person: 'Priya', list: 'Weekend BBQ' }),
    ],
  },
  // The longest names the fixtures have, to show the cut.
  'chat-screen-confirm-danger': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE, U(`Remove ${LONG_NAME} from the party list`), CONFIRM('remove_member', { person: LONG_NAME, list: LONG_LIST })],
  },
  'chat-screen-confirm-failed': {
    screen: 'chat',
    end: true,
    entries: [
      ...CHAT_EXCHANGE,
      U('Invite Priya to Groceries as a writer'),
      CONFIRM('invite', { person: 'Priya', list: 'Groceries', role: 'writer', state: 'failed', reason: 'they already have this list' }),
      A('Priya is already on Groceries, so there was nothing to invite.'),
    ],
  },
});

// Task 36 step 7c: choose cards, and step 7b's eight kinds, which wait only when a mark says the
// quarantined model may have steered the call. Each follows a request that would have needed it.
const CHOOSE_LIDL = { kind: 'choose', question: 'Which Lidl?', rows: ['Lidl weekly shop', 'Lidl cabin trip'] };
const DAIRY = ['Oat milk', 'Greek yogurt', 'Kefir', 'Butter', 'Cheddar', 'Mozzarella', 'Cream cheese', 'Sour cream', 'Whole milk', 'Feta', 'Parmesan', 'Skyr'];
// "Fix the typos" is one card: rename_item takes many items in one call (the owner, 2026-11-11).
const TYPOS = [['Oat mlik', 'Oat milk'], ['Egsg', 'Eggs'], ['Cherry tomatos', 'Cherry tomatoes'], ['Cofee beans', 'Coffee beans'], ['Bananna', 'Banana'], ['Brocoli', 'Broccoli'], ['Avocadoe', 'Avocado'], ['Parmesean', 'Parmesan']];
// 100 characters each, the cap since step 7a.
const LONG_LIST_100 = "Grandma's 90th birthday garden party: drinks, decorations, and everything for the long table outside";
const LONG_ROW = 'Lidl on Puławska, the big one by the tram stop, for the weekly shop and anything for the cabin trips';
const ASKED = (request, card) => ({ screen: 'chat', end: true, entries: [...CHAT_EXCHANGE, U(request), card] });
Object.assign(SCENES, {
  'chat-screen-choose': ASKED('Add bread to Lidl', CHOOSE_LIDL),
  'chat-screen-choose-picked': {
    screen: 'chat',
    end: true,
    entries: [...CHAT_EXCHANGE, U('Add bread to Lidl'), { ...CHOOSE_LIDL, state: 'picked', picked: 0 }, A('Bread is on Lidl weekly shop now.')],
  },
  'chat-screen-confirm-delete-items': ASKED('Delete everything dairy from Groceries', CONFIRM('delete_items', { list: 'Groceries', items: DAIRY })),
  'chat-screen-confirm-delete-items-lists': ASKED('Delete the milk from all my lists', CONFIRM('delete_items', { lists: [['Groceries', ['Whole milk', 'Oat milk']], ['Lidl weekly shop', ['Milk']], ['Weekend BBQ', ['Milk for the coffee']]] })),
  'chat-screen-confirm-delete-list': ASKED('Delete the list with no food on it', CONFIRM('delete_list', { list: 'Hardware store' })),
  'chat-screen-confirm-accept': ASKED('Accept the invitation to the barbecue list', CONFIRM('accept', { person: 'Maya', list: 'Weekend BBQ' })),
  'chat-screen-confirm-unblock': ASKED('Unblock whoever invited me to the ski trip', CONFIRM('unblock', { person: 'Sam' })),
  'chat-screen-confirm-add-items': ASKED('Copy the dairy from Groceries to Weekend BBQ', CONFIRM('add_items', { list: 'Weekend BBQ', texts: DAIRY })),
  'chat-screen-confirm-rename-item': ASKED('Fix the typo in kefirr', CONFIRM('rename_item', { list: 'Groceries', pairs: [['kefirr', 'Kefir']] })),
  'chat-screen-confirm-rename-list': ASKED('Put the name of Zakupy into English', CONFIRM('rename_list', { list: 'Zakupy', newName: 'Shopping' })),
  'chat-screen-confirm-create-list': ASKED('Make a list for the dish on my Recipes list', CONFIRM('create_list', { name: 'Mushroom risotto' })),
  'chat-screen-confirm-many': ASKED('Fix the typos in Groceries', CONFIRM('rename_item', { list: 'Groceries', pairs: TYPOS })),
  // Checks, not mockups. Every new kind's in-flight word, for the pill fits (`measure`), and texts at
  // the 100-character cap, wrapping on a choose card and in a card's rows.
  'check-chat-confirm-busy': {
    screen: 'chat',
    entries: ['delete_items', 'delete_list', 'accept', 'unblock', 'add_items', 'rename_item', 'rename_list', 'create_list', 'set_note']
      .map((type) => CONFIRM(type, { state: 'confirming', list: 'Groceries', person: 'Sam', items: type === 'delete_items' ? ['Kefir'] : undefined, texts: type === 'add_items' ? ['Kefir'] : undefined, pairs: type === 'rename_item' ? [['kefirr', 'Kefir']] : undefined, notes: type === 'set_note' ? [['Kefir', 'Plain']] : undefined })),
  },
  'check-chat-long-text': {
    screen: 'chat',
    end: true,
    entries: [
      { kind: 'choose', question: 'Which Lidl?', rows: [LONG_ROW, 'Lidl cabin trip'] },
      CONFIRM('rename_list', { list: LONG_LIST, newName: LONG_LIST_100 }),
      CONFIRM('rename_item', { pairs: [[LONG_ROW, LONG_LIST_100]] }),
    ],
  },
  // Items from several lists: renames under each list's heading, a long list name cut, and enough
  // rows that the box scrolls with headings in it.
  'check-chat-item-lists': {
    screen: 'chat',
    entries: [
      CONFIRM('rename_item', { lists: [['Groceries', TYPOS.slice(0, 2)], [LONG_LIST, TYPOS.slice(2, 3)]] }),
      CONFIRM('delete_items', { lists: [['Groceries', DAIRY.slice(0, 6)], ['Lidl weekly shop', DAIRY.slice(6, 10)], [LONG_LIST, DAIRY.slice(10)]] }),
    ],
  },
});

// Task 46 step 1: speaking to the chat. Every chat scene has the Microphone since (none under the
// consent sheet); these add listening and the voice notes, each after the usual exchange.
const VOICE = (more) => ({ screen: 'chat', end: true, entries: CHAT_EXCHANGE, ...more });
const VOICE_NOTE = {
  denied: "To speak a message, allow the microphone and speech recognition in Settings.",
  nothing: 'Nothing was heard. Tap the microphone and speak.',
  offline: 'Speech recognition needs an internet connection.',
  web: "To speak a message, allow the microphone in your browser's settings for this site.",
};
Object.assign(SCENES, {
  // Listening, before any words: the placeholder says so, and send is enabled.
  'chat-screen-voice-listening': VOICE({ listening: true }),
  // Listening after typing: "Add milk and" typed, " two bags of flour" heard, in one box, one ink.
  'chat-screen-voice-joined': VOICE({ listening: true, composer: { text: 'Add milk and two bags of flour' } }),
  'chat-screen-voice-denied': VOICE({ voiceNote: { text: VOICE_NOTE.denied, settings: true } }),
  'chat-screen-voice-nothing': VOICE({ voiceNote: { text: VOICE_NOTE.nothing } }),
  'chat-screen-voice-failed': VOICE({ voiceNote: { text: VOICE_NOTE.offline } }),
  // Checks, not mockups: the listening Microphone in red, to compare; the longest note with no pill.
  'check-chat-voice-listening-alt': VOICE({ listening: true, micLook: 'alt', composer: { text: 'Add milk and two bags of flour' } }),
  'check-chat-voice-long-note': VOICE({ voiceNote: { text: VOICE_NOTE.web } }),
});

// Task 36 step 9: checks, not mockups. The confirm labels that clip at 16 in a translation, shrunk to fit
// (`fit`): Russian's Unblock at rest and on its way beside a Remove that fits, then the three widest
// in-flight words (Serbian, Spanish, Norwegian). The rest of each card is in its language too; the
// screen around it stays English.
const RU_UNBLOCK = { title: 'Разблокировать пользователя', yes: 'Разблокировать', busy: 'Разблокировка…', cancel: 'Отменить', note: 'Вы снова будете видеть приглашения от этого пользователя, включая ожидающие.', labels: { Person: 'Пользователь' } };
Object.assign(SCENES, {
  'check-chat-confirm-fit-ru': {
    screen: 'chat',
    entries: [
      CONFIRM('unblock', { person: 'Celina Test', words: RU_UNBLOCK }),
      CONFIRM('unblock', { person: 'Celina Test', state: 'confirming', words: RU_UNBLOCK }),
      CONFIRM('remove_member', { person: 'Bob Test', list: 'Groceries', words: { title: 'Удалить из списка', yes: 'Удалить', cancel: 'Отменить', note: 'Это действие нельзя отменить: чтобы вернуться, потребуется новое приглашение.', labels: { Person: 'Пользователь', List: 'Список' } } }),
    ],
  },
  'check-chat-confirm-fit-worst': {
    screen: 'chat',
    entries: [
      CONFIRM('rename_item', { list: 'Groceries', pairs: [['kefirr', 'Kefir']], state: 'confirming', words: { title: () => 'Преименуј 1 ставку', busy: 'Преименовање…', cancel: 'Откажи', labels: { List: 'Листа' } } }),
      CONFIRM('unblock', { person: 'Celina Test', state: 'confirming', words: { title: 'Desbloquear a una persona', busy: 'Desbloqueando…', cancel: 'Cancelar', note: 'Volverás a ver sus invitaciones, incluidas las pendientes.', labels: { Person: 'Persona' } } }),
      CONFIRM('withdraw_invitation', { person: 'Celina Test', list: 'Groceries', state: 'confirming', words: { title: 'Trekk tilbake en invitasjon', busy: 'Trekker tilbake …', cancel: 'Avbryt', labels: { List: 'Liste' } } }),
    ],
  },
});

// Task 49 step 2: item notes. A writer's Groceries in the resting search mode (`+` and `Share`, no
// `Rename`, which is an owner's), with `list-detail-screen-search-sorted`'s rows in the order they were
// added. Eggs has a one-line note; Sourdough bread one of 603 characters, folded with its control;
// Cherry tomatoes one that wraps to exactly 2 lines at 390, so it has no control; Coffee beans is done
// and has a note; the rest have none, and keep today's row.
const SOURDOUGH_NOTE = 'From the bakery on Elm Street, not the supermarket: theirs goes stale by the next morning. Ask for the seeded loaf if there is one left, otherwise the plain white sourdough is fine. Get it sliced, but not too thin. The slicer on the left does it right; the one by the till tears the crust. If they have sold out, try the market stall on Saturday instead, near the flower stand. Not the rye, nobody ate it last time. And if they have the small cinnamon buns, grab four for Sunday breakfast. Sam’s parents are coming over, and they always ask for them. Cash is easier there, the card reader is often down.';
const TOMATOES_NOTE = 'On the vine if they look fresh and red, otherwise the small sweet punnet.';
const COFFEE_NOTE = 'Whole beans, not ground. The Ethiopian one if they have it.';
const YOGURT_NOTE = 'Plain, the big 1 kg tub. It is for the overnight oat jars, so not the sweetened kind. If they only have the small pots, get three.';
const BUTTER_NOTE = 'Unsalted, for the birthday cake. The recipe needs 250 g, so two blocks: the Irish one if it is on offer, any brand otherwise.';
// The longest a note may be (D2): 1,000 characters.
const LONGEST_NOTE = [...`${SOURDOUGH_NOTE} ${SOURDOUGH_NOTE}`].slice(0, 1000).join('');
const noted = (item, note, more = {}) => ({ ...item, note, ...more });
const NOTE_ROWS = (sourdough = {}) => [
  I('Oat milk'),
  noted(I('Eggs'), 'Free range, 12'),
  noted(I('Sourdough bread'), SOURDOUGH_NOTE, sourdough),
  noted(I('Cherry tomatoes'), TOMATOES_NOTE),
  noted(I('Coffee beans', true), COFFEE_NOTE),
  noted(I('Greek yogurt'), YOGURT_NOTE),
  I('Olive oil', true),
  I('Bananas'),
];
const SEARCH_ITEMS = (value = '') => ({ kind: 'search', placeholder: 'Search items', value, sorts: itemSorts() });
const WRITER = { screen: 'detail', manageable: false, button: PLUS, slot: SEARCH_ITEMS() };
Object.assign(SCENES, {
  'list-detail-screen-notes': { ...WRITER, rows: NOTE_ROWS() },
  // The long note in full, scrolled until its row rests under the header, so its end shows.
  'list-detail-screen-notes-open': { ...WRITER, scrollTo: 'Sourdough bread', rows: NOTE_ROWS({ open: true }) },
  // The pencil's editor on the long note, its row scrolled to rest under the header, above the keyboard.
  'list-detail-screen-note-editing': { ...WRITER, scrollTo: 'Sourdough bread', keyboard: true, rows: NOTE_ROWS({ editing: {} }) },
  'list-detail-screen-note-editing-empty': { ...WRITER, keyboard: true, rows: [{ ...I('Oat milk'), editing: {} }, ...NOTE_ROWS().slice(1)] },
  // A reader: no `+` (a reader has no create mode), `Share` alone, the search with the read-only line.
  'list-detail-screen-notes-reader': { screen: 'detail', manageable: false, editable: false, slot: SEARCH_ITEMS(), coverage: { text: 'Read only — you can see this list but not change it.' }, rows: NOTE_ROWS() },
  'list-detail-screen-bin-notes': { ...SCENES['list-detail-screen-bin'], rows: [I('Paper towels', false, true), I('Coffee', true, true), noted(I('Butter', false, true), BUTTER_NOTE), I('Rice', false, true)] },
  // D8: `oat` matches Oat milk by its title and Greek yogurt by its note alone, which shows unfolded.
  'list-detail-screen-search-note': { ...WRITER, slot: SEARCH_ITEMS('oat'), rows: [I('Oat milk'), noted(I('Greek yogurt'), YOGURT_NOTE, { open: true })] },
  // A check, not a mockup: a 1,000-character note in full, for its height.
  'check-notes-longest': { ...WRITER, scrollTo: 'Sourdough bread', rows: NOTE_ROWS({ open: true, note: LONGEST_NOTE }) },
});

// Task 49 step 4: the assistant's note card (`set_note`). `set_item_note` waits for it only when a mark
// says the quarantined model may have steered the call: a note holding text it gave, such as a
// translation, or clearing a marked item's note. Each item under its title, its note in full; the
// long note is step 2's Sourdough bread, which scrolls inside the box.
Object.assign(SCENES, {
  'chat-screen-confirm-set-note': ASKED('Translate the note on kefir into English', CONFIRM('set_note', {
    list: 'Groceries',
    notes: [['Kefir', 'Plain, not the strawberry one. The 1 l bottle from the dairy shelf at the back.']],
  })),
  'chat-screen-confirm-set-note-long': ASKED('Fix the typos in the note on the sourdough', CONFIRM('set_note', {
    list: 'Groceries',
    notes: [['Sourdough bread', SOURDOUGH_NOTE]],
  })),
  // One card for two items: a note written, and one removed.
  'chat-screen-confirm-set-note-clear': ASKED('Move the deli note from oat milk to cheddar', CONFIRM('set_note', {
    list: 'Groceries',
    notes: [['Cheddar', 'Ask at the deli counter for the aged one, not the pre-sliced pack.'], ['Oat milk', null]],
  })),
});

// ---------- Boot ----------
(async () => {
  const tokens = await (await fetch('tokens.json')).json();
  C = tokens[THEME];
  const s = SCENES[SCENE];
  const root = document.getElementById('root');
  root.innerHTML = { lists: ListsScreen, detail: ListDetailScreen, account: AccountScreen, signIn: SignInScreen, notifications: NotificationsScreen, blocked: BlockedPeopleScreen, sharing: SharingScreen, chat: ChatScreen }[s.screen](s);
  // SkyFill measures its region, as the component does.
  for (const holder of root.querySelectorAll('.skyfill')) {
    const box = holder.parentElement.getBoundingClientRect();
    holder.outerHTML = SkyFill(Math.round(box.height));
  }
  // Sharing's status-bar strip, under a pinned banner: the header block's sky, from its top.
  for (const holder of root.querySelectorAll('.skyfill-strip')) {
    holder.outerHTML = SkyFill(Math.round(root.querySelector('.top').getBoundingClientRect().height));
  }
  document.body.style.width = px(W);
  shadeHomeIndicator(root);
  await document.fonts.ready;
  // Task 49: a note's control shows only when the note runs past 2 lines, folded or open, as step 3
  // decides it from the text's layout.
  for (const n of root.querySelectorAll('.note')) {
    const past = n.classList.contains('open') ? n.getBoundingClientRect().height > 2 * NOTE_LINE + 1 : n.scrollHeight > n.clientHeight + 1;
    if (past) n.closest('.row').querySelector('.notectl').style.visibility = 'visible';
  }
  // A `fit` label too long for its pill shrinks until it fits, down to `FIT_MIN` (text widens in step
  // with its size), as `adjustsFontSizeToFit` does on the phone.
  const shrunk = [];
  for (const t of root.querySelectorAll('.ptxt.fit')) {
    const p = t.closest('.pill'), cs = getComputedStyle(p);
    const room = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (t.scrollWidth <= room + 0.5) continue;
    const scale = Math.max(FIT_MIN, Math.floor((room / t.scrollWidth) * 1000) / 1000);
    t.style.fontSize = px(+(parseFloat(getComputedStyle(t).fontSize) * scale).toFixed(2));
    shrunk.push(`${t.textContent} ${Math.round(scale * 100)}%`);
    // Still too long at the floor: cut with `…`, as `numberOfLines={1}` does. Only then, since clipping
    // the box would also trim a tall glyph's top on a label that fits.
    if (t.scrollWidth > room + 0.5) Object.assign(t.style, { minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis' });
  }
  if (s.reveal) {
    const cards = root.querySelectorAll('.card');
    const over = cards[cards.length - 1].getBoundingClientRect().bottom - (H - INSET_BOTTOM);
    if (over > 0) { root.querySelector('.content').style.top = px(-over); shadeHomeIndicator(root); }
  }
  if (s.end && s.screen === 'chat') {
    // Chat scrolls its conversation alone, under the pinned header, down to the last entry.
    const region = root.querySelector('.region'), conv = root.querySelector('.conv');
    conv.style.top = px(Math.min(0, region.clientHeight - conv.offsetHeight));
  } else if ((s.end || s.scrollTo) && s.screen === 'sharing') {
    // Sharing scrolled — to its end, or until a heading (`scrollTo`) sits under the hill where `People
    // with access` rests (11 below it): the body moves up under the pinned header, which stays.
    const heading = s.scrollTo && [...root.querySelectorAll('.heading')].find((e) => e.textContent === s.scrollTo);
    const over = heading
      ? heading.getBoundingClientRect().top - (root.querySelector('.header').getBoundingClientRect().bottom + 11)
      : root.querySelector('.scrollcol').getBoundingClientRect().bottom - H;
    if (over > 0) { root.querySelector('.sharebody').style.top = px(-over); shadeHomeIndicator(root); }
  } else if (s.scrollTo && s.screen === 'detail') {
    // Task 49: List detail scrolled until a row rests at the hill's foot, under the pinned header.
    const row = [...root.querySelectorAll('.itemrow')].find((r) => [...r.querySelectorAll('.t')].some((t) => t.textContent === s.scrollTo));
    const over = row.getBoundingClientRect().top - root.querySelector('.dheader').getBoundingClientRect().bottom;
    if (over > 0) { root.querySelector('.detailbody').style.top = px(-over); shadeHomeIndicator(root); }
  } else if (s.end) {
    const content = root.querySelector('.content');
    content.style.top = px(-(content.getBoundingClientRect().height - H));
    shadeHomeIndicator(root);
  }
  // Step 7c: a card's rows box that overflows shows iOS's scroll indicator, as `flashScrollIndicators`
  // does when the card appears: 3 wide, 3 in from the right, as long as the share of the rows in view.
  for (const box of root.querySelectorAll('.rowsbox')) {
    if (box.scrollHeight <= box.clientHeight) continue;
    const length = Math.max(36, (box.clientHeight / box.scrollHeight) * (box.clientHeight - 6));
    box.insertAdjacentHTML('beforeend', V({ position: 'absolute', top: 3, right: 3, width: 3, height: +length.toFixed(1), borderRadius: 1.5, backgroundColor: isDay ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)' }));
  }
  // Report any segment title that does not fit its segment.
  const fit = [...root.querySelectorAll('.sortbtn')].map((b) => {
    const t = b.querySelector('.seg'), need = t.scrollWidth + (b.querySelector('svg') ? 20 : 0);
    return [t.textContent, need, b.clientWidth - 12];
  });
  // …and any pill label that does not fit its pill (numberOfLines 1 would cut it short).
  const pillFit = [...root.querySelectorAll('.pill')].map((p) => {
    const t = p.querySelector('.ptxt'), cs = getComputedStyle(p), svg = p.querySelector(':scope > svg');
    const need = t.scrollWidth + (svg ? svg.getBoundingClientRect().width + 12 : 0);
    return [t.textContent, need, p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)];
  });
  const over = ([, need, room]) => need > room + 0.5;
  // A label ending in `…` on purpose (`ellipsis`) is reported apart: iOS cuts it the same way.
  const ellipsized = pillFit.filter((f, i) => over(f) && [...root.querySelectorAll('.pill')][i].querySelector('.ellip')).map(([f]) => f);
  const clipped = [...fit, ...pillFit].filter(over).map(([f]) => f).filter((f) => !ellipsized.includes(f));
  const top = (txt) => { const e = [...root.querySelectorAll('.t')].find((t) => t.textContent === txt); return e ? +e.closest('.row').getBoundingClientRect().top.toFixed(1) : null; };
  const rect = (e) => e ? [+e.getBoundingClientRect().top.toFixed(1), +e.getBoundingClientRect().bottom.toFixed(1)] : null;
  // A text's line count, and its widest line's width against the width it has.
  const lines = (e, lineHeight) => {
    if (!e) return null;
    const range = document.createRange();
    range.selectNodeContents(e);
    return { rect: rect(e), lines: Math.round(e.getBoundingClientRect().height / lineHeight), need: +range.getBoundingClientRect().width.toFixed(1), room: e.clientWidth };
  };
  const framed = s.screen === 'account' || s.screen === 'signIn';
  // A text node's own extent: its glyphs, not its box.
  const ink = (e) => { if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [+b.left.toFixed(1), +b.right.toFixed(1)]; };
  const cardsOf = () => [...root.querySelectorAll('.card')].map(rect);
  const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => +v.toFixed(1)); };
  // Task 36: the chat button's rect (left, top, right, bottom), and what it covers: round buttons, pills,
  // and any other text, by its first words.
  const fabOf = () => {
    const f = root.querySelector('.fab');
    if (!f) return undefined;
    const r = f.getBoundingClientRect();
    const under = (e) => { const b = e.getBoundingClientRect(); return b.width && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom; };
    const covers = [...root.querySelectorAll('.pill, .ib, .t:not(.ptxt)')].filter((e) => !f.contains(e) && (e.classList.contains('pill') || !e.closest('.pill')) && under(e))
      .map((e) => e.classList.contains('pill') ? `pill ${e.textContent}` : e.classList.contains('ib') ? `round button at ${box(e).join(',')}` : `text ${e.textContent.slice(0, 32)}`);
    return { rect: box(f), covers };
  };
  const chatM = () => ({
    title: ink(root.querySelector('.title')),
    newChat: box([...root.querySelectorAll('.pill')].find((p) => p.textContent === 'New chat')),
    region: box(root.querySelector('.region')),
    conv: +root.querySelector('.conv').getBoundingClientRect().height.toFixed(1),
    composer: box(root.querySelector('.composerbar')),
    composerText: lines(root.querySelector('.composer'), 23),
    bubbles: [...root.querySelectorAll('.bubble > .v')].map(box),
    keyboard: box(root.querySelector('.keyboard')),
    sheet: box(root.querySelector('.consent .card')),
    consent: [...root.querySelectorAll('.consent .t.consent')].map((e) => lines(e, 22)),
    pills: pillFit.map(([f, need, room]) => [f, +need.toFixed(1), +room.toFixed(1)]),
    // Step 6: each card's rect, its names (cut when `need` passes `room`) and its note's lines.
    cards: cardsOf(),
    cardNames: [...root.querySelectorAll('.cardname')].map((e) => [e.textContent, e.scrollWidth, e.clientWidth]),
    notes: [...root.querySelectorAll('.card .confirm')].map((e) => lines(e, 21)),
    // Step 7c: each rows box (its rect, its rows' height against the box's cap, whether it scrolls),
    // each text that wraps in full on a card, and each choose card row's lines.
    boxes: [...root.querySelectorAll('.rowsbox')].map((b) => ({ rect: rect(b), rows: b.scrollHeight, max: BOX_MAX, scrolls: b.scrollHeight > b.clientHeight })),
    wrapped: [...root.querySelectorAll('.card .wrapname')].map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))]),
    choices: [...root.querySelectorAll('.choice .t')].map((e) => lines(e, 22)),
    // Task 46: the Microphone's rect, and a voice note's lines against its room.
    mic: box(root.querySelector('.mic')),
    voiceNote: lines(root.querySelector('.vnote'), 21),
  });
  const m = !q.get('measure') ? undefined : s.screen === 'chat' ? chatM() : ['notifications', 'blocked', 'sharing'].includes(s.screen) ? {
    cards: cardsOf(),
    sentences: [...root.querySelectorAll('.sentence')].map((e) => lines(e, 22)),
    people: [...root.querySelectorAll('.person')].map((e) => lines(e, 23)),
    confirms: [...root.querySelectorAll('.confirm')].map((e) => ({ rect: rect(e), lines: Math.round(e.getBoundingClientRect().height / 21) })),
    headings: [...root.querySelectorAll('.heading')].map((e) => [e.textContent, rect(e)]),
    pills: pillFit.map(([f, need, room]) => [f, +need.toFixed(1), +room.toFixed(1)]),
    spinner: rect(root.querySelector('.spinner')),
    content: root.querySelector('.content') ? +root.querySelector('.content').getBoundingClientRect().height.toFixed(1) : null,
    // Task 47: each address's lines and widest line against its room; the hints; the pinned banner or
    // note; the suggestion card; and each invited card's badge and × as [from the card's right, from its top].
    addresses: [...root.querySelectorAll('.addr')].map((e) => ({ text: e.textContent, ...lines(e, 23.19) })),
    hints: [...root.querySelectorAll('.hint')].map((e) => ({ rect: rect(e), lines: Math.round(e.getBoundingClientRect().height / 22) })),
    pinned: rect(root.querySelector('.pinned')),
    suggestions: rect(root.querySelector('.suggestions')),
    // The address cue: the no-match line's lines, and the placeholder's width against its room.
    noMatch: (() => { const e = root.querySelector('.nomatch'); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); return { rect: rect(e), lines: Math.round((e.getBoundingClientRect().height - 24) / 20), need: +r.getBoundingClientRect().width.toFixed(1), room: e.clientWidth - 30 }; })(),
    placeholder: (() => { const e = s.screen === 'sharing' && [...root.querySelectorAll('.t')].find((t) => t.textContent === (s.placeholder || 'Start typing a name')); return e ? [e.textContent, +e.scrollWidth.toFixed(1), e.parentElement.clientWidth] : null; })(),
    controls: [...root.querySelectorAll('.card')].filter((c) => c.querySelector('.badge')).map((c) => {
      const r = c.getBoundingClientRect();
      const at = (e) => (e ? [+(r.right - e.getBoundingClientRect().right).toFixed(2), +(e.getBoundingClientRect().top - r.top).toFixed(2)] : null);
      return { card: rect(c), badge: at(c.querySelector('.badge')), close: at(c.querySelector('.withdraw')) };
    }),
  } : framed ? {
    cards: [...root.querySelectorAll('.card')].map(rect),
    confirms: [...root.querySelectorAll('.confirm')].map((e) => ({ rect: rect(e), lines: Math.round(e.getBoundingClientRect().height / 21) })),
    pills: pillFit.map(([f, need, room]) => [f, +need.toFixed(1), +room.toFixed(1)]),
    apple: rect(root.querySelector('.apple')),
    email: lines(root.querySelector('.email'), 23),
    note: lines(root.querySelector('.note'), 21),
    // Task 32: each link's rect and left–right, and HorizonFooter's, all in screen pt.
    links: [...root.querySelectorAll('.link')].map((e) => [e.textContent, rect(e), ink(e)]),
    footer: root.querySelector('.links') ? rect(root.querySelector('.footer')) : null,
    content: +root.querySelector('.content').getBoundingClientRect().height.toFixed(1),
    scroll: -parseFloat(root.querySelector('.content').style.top) || 0,
    safeBottom: H - INSET_BOTTOM,
  } : {
    field: rect([...root.querySelectorAll('.t')].find((t) => /^(Search|gro$|mi$|Deleted|Add an|New list)/.test(t.textContent))?.closest('.row')),
    sorts: rect(root.querySelector('.sortbtn')),
    toggle: s.toggle ? top(s.toggle.label) : null,
    firstRow: s.rows && s.rows.length ? rect([...root.querySelectorAll('.t')].find((t) => t.textContent === (s.rows[0].name || s.rows[0].title)).closest('.row').parentElement) : null,
    // Lists' header fit (task 28): the title's last glyph, the buttons' extent, and the gap between.
    ...(s.screen === 'lists' ? (() => {
      const t = ink(root.querySelector('.title')), a = root.querySelector('.actions').getBoundingClientRect();
      return { title: t, actions: [+a.left.toFixed(1), +a.right.toFixed(1)], gap: +(a.left - t[1]).toFixed(1) };
    })() : {}),
    // Task 49: each row's title and rect; each note's row, its lines in full, the lines shown, whether
    // it has its control, and its text's [left, right]; the editor, its note field and the keyboard.
    ...(s.screen === 'detail' ? {
      rows: [...root.querySelectorAll('.itemrow')].map((r) => [r.querySelector('.t').textContent, ...rect(r)]),
      notes: [...root.querySelectorAll('.note')].map((n) => {
        const b = n.getBoundingClientRect(), r = document.createRange();
        r.selectNodeContents(n);
        // Where the note's last line ends, in full (not as folded).
        const last = [...r.getClientRects()].pop();
        return { row: n.closest('.itemrow').querySelector('.t').textContent, lines: Math.round(n.scrollHeight / NOTE_LINE), shown: Math.round(n.clientHeight / NOTE_LINE), control: n.closest('.row').querySelector('.notectl').style.visibility === 'visible', x: [+b.left.toFixed(1), +b.right.toFixed(1)], end: last ? +last.right.toFixed(1) : null };
      }),
      editor: rect(root.querySelector('.editor')),
      noteField: rect(root.querySelector('.notefield')),
      keyboard: rect(root.querySelector('.keyboard')),
    } : {}),
  };
  if (m && s.chat) {
    m.fab = fabOf();
    // Account's assistant card: its sentence's lines against its room.
    if (s.assistant) m.assistantNote = lines(root.querySelector('.anote'), 21);
  }
  document.title = JSON.stringify({ ready: true, clipped, ellipsized, shrunk, segs: fit, m });
})();
