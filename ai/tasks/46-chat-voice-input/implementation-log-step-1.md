# Step 1 — implementation log: mockups of the Microphone

Done 2026-11-20. Harness work in `ai/ux/source/`, 5 new stems (10 PNGs) and 24 re-rendered stems (48 PNGs) in
`ai/ux/primary/`. No app code. Signed off by the owner the same day (below). Step 2 builds to the images and takes every
string below.

## Owner's decisions and sign-off (2026-11-20)

| question | answer |
|---|---|
| Listening look. Proposed: Microphone filled `primary`, same glyph; shown beside a red (`error`) alternative, since in navy the Microphone and Send were two identical filled circles | **"The icon should change while listening - suggest one."** Suggested: a sound wave (`wave`, five bars). Then asked navy or red with the wave: **navy** (`primary`, glyph `onPrimary`). Red stays reserved for errors |
| Voice notes: one quiet line above the composer, a `Settings` pill beside a refusal for good | **As drawn**, with the pill filled (below) |
| The Microphone at rest: outlined 44 circle left of Send, faded while a turn runs | **As drawn** |
| Strings and VoiceOver labels (below) | **Accepted, all** |

**Changed before sign-off, shown to the owner:** the `Settings` pill is filled, not outline. An outline pill's ring is
`outline`, made for the sky; on band 0's land it measured 1.67:1 by day and **1.01:1 by night**, where `Settings`
floated as bare text. Filled: 8.62 and 4.74.

## Departures from the description

- **`chat-screen-voice` and `chat-screen-voice-working` were not added.** The re-rendered `chat-screen-new` (the new chat
  with the Microphone) and `chat-screen-working` (Microphone faded) show exactly those states.
- **The description's "listening, words in the box" became two stems.** `-voice-listening` is listening before any
  words, the `Listening…` placeholder no listed scene drew. `-voice-joined` is listening with words. Heard-only and
  typed-then-heard look the same in one ink, so one image serves both.
- **`chat-consent` is unchanged** (byte-identical): rule 1 of step 2 hides the Microphone under the consent sheet.
- **`description-step-2.md` brought in line:**
  - the wave while listening;
  - `MicIcon` plus `WaveIcon`;
  - the filled `Settings` pill;
  - the placeholder's lower fit figure.

## What changed

| file | change |
|---|---|
| `ai/ux/source/mock.js` | `ICON.mic`, `ICON.wave`; `Composer` gains `mic`, `listening`, `micLook`; `VoiceNote`; `ChatScreen` passes `mic: !s.consent`, `listening`, `micLook` and draws `voiceNote`; task 46's scenes (`VOICE`, `VOICE_NOTE`); `chatM` reports `mic` and `voiceNote` |
| `ai/ux/source/README.md` | task 46 in the opening, `VoiceNote`, the glyphs, the measures, the Chat scene keys, the two check scenes |
| `ai/tasks/46-chat-voice-input/screenshots/step-1/` | review sheets shown to the owner (day over night) and `composer-states.png` (the composer at rest, listening empty, listening with words, and red). Not design |
| `ai/tasks/46-chat-voice-input/description-step-2.md` | brought in line (above) |

## Glyphs (step 2 copies these into `icons.tsx`)

24 viewBox, stroke 2, round caps and joins, as `ChatIcon`/`BellIcon`:

```
mic  (MicIcon, at rest):    <rect x="9" y="3" width="6" height="11" rx="3"/>
                            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>
wave (WaveIcon, listening): <path d="M4 10v4M8 6.5v11M12 4v16M16 8v8M20 10.5v3"/>
```

## Images

All 1170×2532 (390×844 pt @3x), day and night. `"clipped":[]` and `"ellipsized":[]` for every scene.

| stem | state |
|---|---|
| `chat-screen-voice-listening` | the usual exchange; listening, no words yet: `Listening…`, the wave on navy, Send enabled |
| `chat-screen-voice-joined` | listening with `Add milk and two bags of flour` ("Add milk and" typed, the rest heard), two lines |
| `chat-screen-voice-denied` | Microphone at rest; the iOS refused-for-good note, three lines, and a filled `Settings` |
| `chat-screen-voice-nothing` | the nothing-heard note, one line |
| `chat-screen-voice-failed` | the no-connection note, one line: a failure with no action |
| every other `chat-screen-*` (24) | re-rendered: the Microphone at rest beside Send; faded in `-working` |

Checks, not copied:
- `check-chat-voice-listening-alt`: the red listening look the owner turned down.
- `check-chat-voice-long-note`: the web refused-for-good note, the longest one with no pill.

## The design, for step 2

**The Microphone.**
- **Size and place.** 44 round, left of Send, the composer's `gap: 8` between them, so the input narrows by 52. At
  390 pt its rect is x 270–314, y 754–798; Send is x 322–366.
- **At rest.** A 1 pt `outline` ring, no fill, `MicIcon` at 20 in `text`.
- **While a turn runs** (`busy`). The same, at opacity 0.45, as `IconButton`'s `disabled`.
- **Listening.** Fill and ring `primary`, `WaveIcon` at 20 in `onPrimary`. Send is enabled (`primary`) even with a blank
  box, and a blank box shows the placeholder `Listening…` in `textMuted`.
- **Under the consent sheet.** Absent.

**A voice note.**
- **Placement.** A row inside the composer slot, above the pill: `marginHorizontal` 20, `paddingLeft` 4 (the working
  line's inset), `marginBottom` 8, `alignItems: 'center'`, `gap` 12.
- **The text.** 15/21 `fonts.sans` in ChatScreen's `hint` (the conversation notes' ink), `flex: 1`, left-aligned,
  wrapping.
- **The refusal for good, on iOS and Android.** Adds a filled `sm` `PillButton` labelled `Settings`, which calls
  `Linking.openSettings()`.
- **Above the keyboard.** Nothing to draw: rule 3 dismisses the keyboard before listening, and a note appears only after
  a Microphone tap.

**Measured fits** (`measure=1`):

| | 390×844 | 375×812 (13 mini) | 375×667 (SE) |
|---|---|---|---|
| composer text room (was 277 / 262 / 262) | 225 | 210 | 210 |
| `Ask about your lists` (150.8 pt) | 1 line | 1 line | 1 line |
| `Listening…` (81.1 pt) | 1 line | 1 line | 1 line |
| `chat-screen-keyboard`'s draft | 4 lines (was 3) | 4 | 4 |
| iOS refused note beside `Settings` (room) | 3 lines (240) | 3 lines (225) | 3 lines (225) |
| web refused note, no pill (room) | 2 lines (346) | 2 lines (331) | 2 lines (331) |
| nothing heard | 1 line | 2 lines | 2 lines |
| no connection | 1 line | 1 line | 1 line |

**Contrast** (the app's `contrastRatio`, `src/state/bands`), day / night:

| pair | day | night |
|---|---|---|
| Microphone ring (`outline`) on `surface` | 2.12 | 2.24 |
| Microphone glyph (`text`) on `surface` | 12.00 | 11.74 |
| listening fill (`primary`) on `surface` | 10.97 | 10.56 |
| wave (`onPrimary`) on `primary` | 10.86 | 12.60 |
| note (`hint`) on band 0 | 4.52 | 5.27 |
| filled `Settings` (`primary`) on band 0 | 8.62 | 4.74 |
| outline pill ring (`outline`) on band 0, rejected | 1.67 | 1.01 |

The ring at rest is under 3:1. So is the outlined Back button's on the sky, which measures 1.82 by day and 2.80–3.00 by
night. The glyph, at 12:1, is what identifies the control.

## Strings

Step 2 writes each one as a Lingui message with the comment below; step 3 translates. The notes are announced once by
VoiceOver, as the working line is.

| where | visible | a11y | comment |
|---|---|---|---|
| Microphone, at rest | glyph | label `Speak a message`, role button | "VoiceOver only: the round microphone button beside Send in the AI assistant chat. Tapping it starts listening, and what the user says is written into the message box." |
| Microphone, listening | glyph | label `Stop listening`, role button | "VoiceOver only: the same button while it listens. Tapping it stops listening; the words stay in the message box." |
| message box while listening, empty | placeholder `Listening…` | — | "Placeholder of the AI assistant's message box while the phone listens to the user speak. Fits about 24 characters on one line." |
| note, refused for good, iOS | `To speak a message, allow the microphone and speech recognition in Settings.` | announced | "Shown above the AI assistant's message box after the user refused iOS's microphone or speech recognition permission. 'Speech recognition' and 'Settings' are what iOS calls the permission and its Settings app in this language. Keep it under about 100 characters: three lines beside the Settings button." |
| note, refused for good, Android | `To speak a message, allow the microphone in Settings.` | announced | as iOS's, without speech recognition: "'Settings' is what Android calls its Settings app in this language." |
| note, refused, may ask again (Android, web) | `To speak a message, allow the microphone.` | announced | "Shown above the AI assistant's message box after the user refused the microphone; tapping the microphone asks again. One line holds about 45 characters." |
| note, refused for good, web | `To speak a message, allow the microphone in your browser's settings for this site.` | announced | "Web only: the browser won't ask again, and the app can't open its settings. Keep it under about 90 characters: two lines." |
| note, nothing heard | `Nothing was heard. Tap the microphone and speak.` | announced | "The phone listened but heard no words. One line holds about 45 characters; two lines are fine." |
| note, no connection | `Speech recognition needs an internet connection.` | announced | "The phone's speech recognition could not reach its server. One line holds about 45 characters; two lines are fine." |
| note, microphone busy or interrupted | `The microphone is busy. Try again in a moment.` | announced | "Another app, a call or Siri took the microphone. One line holds about 45 characters; two lines are fine." |
| note, `service-not-allowed` | `Speech recognition isn't available right now.` | announced | "The phone's speech recognition is turned off or unavailable. One line holds about 45 characters; two lines are fine." |
| note, `language-not-supported` | `Speech recognition isn't available in this language.` | announced | "The phone can't recognise speech in the app's language; the microphone button disappears. One line holds about 45 characters; two lines are fine." |
| note, anything else | `Something went wrong while listening. Try again.` | announced | "Any other failure while the phone listened. One line holds about 45 characters; two lines are fine." |
| the note's button | `Settings` | label `Settings`, role button | "Button beside the note: opens the app's page in the phone's Settings app. Use the name the Settings app has in this language. Fits about 14 characters (12 in Cyrillic)." |
| existing: message box placeholder | `Ask about your lists` | — | **lower the existing comment** from "Fits about 30 characters" to **"Fits about 24 characters on one line"**: the box lost 52 pt to the Microphone |

The two iOS permission prompts are step 2's (its description proposes them).

## Notes for step 2

- **iOS's keyboard has its own dictation key.** While typing, it sits on the keyboard's bottom row under our Microphone
  (`chat-screen-keyboard`). Ours dismisses the keyboard (rule 3), listens in the app's language and passes the words
  through the composer. Nothing to change. Expect it on the phone check.
- **Not in scope, offered to the owner:** the wave's bars could follow the voice's level (`volumechange`) while
  listening.

## Verification

- **Baseline first.** Before any edit, the current harness re-rendered all 27 baseline scenes byte-identical to the
  54 committed PNGs: every `chat-screen-*`, `chat-consent`, `lists-screen-chat` and `account-screen-assistant`.
- **After the edits.** Every `chat-screen-*` changed. `chat-consent`, `lists-screen-chat` and
  `account-screen-assistant` are byte-identical to the baseline.
- **The final harness reproduces the copied images.** It renders all 64 PNGs copied into `ai/ux/primary/` (32 stems)
  byte-identical, with no `clipped` and no `ellipsized` anywhere.
- **Fits at 375 pt.** Measured at 390×844, 375×812 and 375×667 (table above).
- **Contrast.** Measured with the app's own `contrastRatio`.
- **The owner's review.** The owner reviewed the sheets in `screenshots/step-1/`.

## KB

No entry written or changed. The harness facts live in `ai/ux/source/README.md`.
