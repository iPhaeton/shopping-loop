# Step 4 — implementation log: what the public pages say about voice

Spec: [description-step-4.md](description-step-4.md). Done 2026-11-25 on `feat/ai-chat-voice`, from `136704c`. Draft
legal text in three `site/free` pages. No app code, no paid run, nothing uploaded to Cloudflare Pages, nothing
committed. **The owner reviews the wording and decides what is published, and when.**

Needs, both met: step 2 (voice built) and task 36 step 8 (`948673a`, the assistant on the pages).

User requests and answers, verbatim, in order:

1. "Implement step 4"
2. Asked in planning (the spec makes the Support FAQ the owner's call): **"Both (Recommended)"**, meaning a voice
   sentence in "What does it send, and to whom?" plus the new FAQ "Why is there no microphone in my language?".
3. Plan approved as written.

## Facts the pages rest on

| claim | where |
|---|---|
| the recognizer is the platform's own; iOS may use Apple's servers | `src/lib/voiceInput/constants.ts` `START_OPTIONS`: `requiresOnDeviceRecognition: false`; D2, request 3 ("Apple's servers allowed always") |
| no recording kept, nothing about the user's lists sent with the audio | `START_OPTIONS` sets no `recordingOptions` and no `contextualStrings` (D9) |
| Android uses the device's **default** service, usually Google's | no `androidRecognitionServicePackage`, so `ExpoSpeechService.kt:108` calls `SpeechRecognizer.createSpeechRecognizer(reactContext)`. The package README lists other services, e.g. `com.samsung.android.bixby.agent` |
| web: the browser's recognizer; Chrome → Google, Safari → Apple | `webkitSpeechRecognition` through the package; D5, V5 |
| the microphone is on only from a tap | listening starts in `startListening` on the Microphone's tap. It stops on a second tap, on Send, on Back, on `AppState` `'background'`, when a turn starts, or ~4–5 s after speech on iOS 27 ([step 2 log](implementation-log-step-2.md) § Decisions, § The phone) |
| nothing is sent until Send; the text then travels as a typed message | D1, D7; step 2 web check 6: one `/functions/v1/chat` request with the heard text as `input.text` |
| the dictated text stays in memory only | nothing in `src/screens/ChatScreen/`, `src/state/ChatContext/` or `src/lib/voiceInput/` uses AsyncStorage, SecureStore or web storage (grep, 2026-11-25) |
| permissions asked on a tap, not at launch | `askToListen` runs on the Microphone's tap; D3 |
| iOS 27 has no Slovenian, Serbian, Belarusian or Bulgarian | [step 2 log](implementation-log-step-2.md) § Languages on iOS (iPhone 13, iOS 27.0.1, 2026-11-24) |
| Firefox has no Microphone | D5; `voiceAvailable()` is `isRecognitionAvailable()` |

## The wording

### `site/free/privacy.md`

1. **What we collect and why.** A new paragraph after "Other people's data in the assistant." and before "We keep no
   conversation.":

   > **Speaking to the assistant.** You can speak a message instead of typing it. The microphone is on only after you
   > tap it in the assistant, and goes off at the latest when you tap it again, send the message or leave the chat. Your
   > phone or browser turns what you say into text, not ShoppingLoop. On an iPhone that is Apple's speech recognition,
   > which may send the recording to Apple. On Android it is your phone's, usually Google's, which may send it to
   > Google. On the web it is your browser's, which may send it to the browser's maker: Google for Chrome, Apple for
   > Safari. Each handles the recording under its own privacy policy. ShoppingLoop never receives or keeps a recording.
   > It gets only the text, which appears in the message box for you to check, and nothing is sent until you tap Send.
   > The text then goes to the assistant like a typed message, as described above.

2. **What we don't do**, after "…and it sends no push notifications.":

   > It asks for the microphone, and on an iPhone for speech recognition, only when you tap the microphone in the AI
   > assistant.

3. **Who can see your data**, the independent controllers:

   > - **Apple**: the App Store, Sign in with Apple, if you use it, and speech recognition, if you speak to the AI
   >   assistant on an iPhone or in Safari.
   > - **Google**: Sign in with Google, if you use it, speech recognition, if you speak to the AI assistant on Android
   >   or in Chrome, and Gmail, where email sent to support@shopping-loop.com is kept.

4. **How long we keep data**, after the conversations bullet:

   > - **Recordings of what you say to the assistant:** we never receive them.

### `site/free/pl/privacy.md`

The same four changes. No gendered past forms are used, as on the existing PL pages ("do sprawdzenia", not "abyś
mógł").

1. > **Mówienie do asystenta.** Zamiast wpisywać wiadomość, możesz ją powiedzieć. Mikrofon włącza się dopiero, gdy
   > dotkniesz go w asystencie, i wyłącza się najpóźniej wtedy, gdy dotkniesz go ponownie, wyślesz wiadomość albo
   > wyjdziesz z czatu. Twoją mowę zamienia na tekst Twój telefon lub przeglądarka, a nie ShoppingLoop. Na iPhonie robi
   > to rozpoznawanie mowy Apple, które może wysłać nagranie do Apple. Na Androidzie robi to rozpoznawanie mowy
   > telefonu, zwykle Google, które może wysłać nagranie do Google. W przeglądarce robi to jej własne rozpoznawanie
   > mowy, które może wysłać nagranie do producenta przeglądarki: Google w przypadku Chrome, Apple w przypadku Safari.
   > Każda z tych firm przetwarza nagranie na podstawie własnej polityki prywatności. ShoppingLoop nigdy nie otrzymuje
   > ani nie przechowuje nagrania. Dostaje tylko tekst, który pojawia się w polu wiadomości do sprawdzenia, a nic nie
   > jest wysyłane, dopóki nie dotkniesz „Wyślij”. Tekst trafia wtedy do asystenta jak wpisana wiadomość, tak jak
   > opisujemy wyżej.

   „Wyślij” is the Send button's label in the `pl` catalog.
2. > O dostęp do mikrofonu, a na iPhonie także do rozpoznawania mowy, prosi dopiero wtedy, gdy dotkniesz mikrofonu
   > w asystencie AI.
3. > - **Apple**: App Store, logowanie przez Apple, jeśli z niego korzystasz, oraz rozpoznawanie mowy, jeśli mówisz do
   >   asystenta AI na iPhonie lub w Safari.
   > - **Google**: logowanie przez Google, jeśli z niego korzystasz, rozpoznawanie mowy, jeśli mówisz do asystenta AI
   >   na Androidzie lub w Chrome, oraz Gmail, w którym przechowywana jest poczta wysłana na support@shopping-loop.com.
4. > - **Nagrania tego, co mówisz do asystenta:** nigdy ich nie otrzymujemy.

### `site/free/support.md` (English only; owner: "Both")

- **"What does it send, and to whom?"** gains, after "…only when it must read them to answer you.":

  > If you speak a message instead of typing it, your phone or browser turns it into text first, and may send the
  > recording to Apple or Google for that. ShoppingLoop gets only the text.

- **A new question, the last of the assistant's** (id `why-is-there-no-microphone-in-my-language`):

  > ### Why is there no microphone in my language?
  >
  > The microphone appears only where your phone or browser can turn speech into text in the app's language, which
  > follows your device's language. Apple's speech recognition doesn't cover every language ShoppingLoop is in: on
  > iOS 27 it has no Slovenian, Serbian, Belarusian or Bulgarian. Some browsers, such as Firefox, can't recognise speech
  > at all. You can always type your message instead.

## Decisions

- **Android: "usually Google's"**, not the spec's "Google's". The code takes the device's default service. On most
  phones that is Google's, but nothing pins it.
- **Web: "the browser's maker"**, with Chrome and Safari as the examples. Edge, for one, also has
  `webkitSpeechRecognition`. Only Apple and Google are named in "Who can see your data", which is the spec's list.
- **The paragraph sits above the assistant's `Legal basis:` line**, so the dictated text is covered by the same basis as
  any typed message: consent for the user's own data, and legitimate interest for other people's. No new legal basis is
  added. ShoppingLoop never processes the audio. Apple and Google process it as independent controllers, under the
  permission the user gives in iOS or Android.
- **Two additions beyond the spec's four bullets.**
  - "What we don't do" gains the microphone sentence. It lists the permissions the app doesn't ask for, so a reader
    could otherwise think it asks for none.
  - "How long we keep data" gains the recordings bullet. The step 8 bullet for conversations sits there too.
- **Left unchanged:**
  - **The Transfers section.** Apple and Google receive the audio as independent controllers, as they do for sign-in.
    Apple isn't in that section for sign-in either.
  - **The terms.** "ask the AI assistant to do these things for you, in your own words" covers speaking.
  - **"Data stored on your device".** The dictated text is the composer's draft, in memory.
- **The FAQ names iOS 27's missing languages.** If Apple adds them, the FAQ is stale but the app is not: Chat reads the
  recognizer's list at run time.
- **No look-up of Apple's or Google's own retention or training terms.** The pages state only that the audio may go to
  them and is handled under their own policies. Neither the spec nor D2/D5 asked for more.

## App Store privacy label: voice changes no answer

This adds the spec's check to [task 36 step 8's checklist](../36-ai-chat/implementation-log-step-8.md) § App Store
privacy-label checklist. That log is a record and is not edited, so the answer is kept here. It is for the production
task. Nothing was changed in App Store Connect.

Source: [App privacy details](https://developer.apple.com/app-store/app-privacy-details/), read 2026-11-25 by WebFetch.
The page shows no date.

- "Audio Data": "The user’s voice or sound recordings"; "Mark "Other User Content" to represent generic free form text
  fields and "Audio Data" for voice recordings."
- "“Collect” refers to transmitting data off the device in a way that allows you and/or your third-party partners to
  access it for a period longer than what is necessary to service the transmitted request in real time."
- "Data that is processed only on device is not “collected” and does not need to be disclosed in your answers."
- Under "You use Apple frameworks or services, such as MapKit, CloudKit, or App Analytics.": "You are not responsible for
  disclosing data collected by Apple."
- "“Third-party partners” refers to analytics tools, advertising networks, third-party SDKs, or other external vendors
  whose code you’ve added to your app."

| data | answer | why |
|---|---|---|
| the recording | **not collected; no Audio Data** | The app never sends or stores audio (no `recordingOptions`). On iOS, Apple's Speech framework sends it to Apple, which the page says the developer need not disclose. `expo-speech-recognition` is code in the app, but it calls the OS's recognizer and sends nothing to its own authors. |
| the transcript, before Send | not collected | it stays on the device, in the composer |
| the transcript, sent | **Other User Content**, already on step 8's checklist | it is the user's message, sent exactly as a typed one (D7) |
| tracking | none | |
| age-rating questionnaire | unchanged | no question concerns speech or the microphone; voice adds no content type |

Not covered: Google Play's Data safety form.

## Review points for the owner

1. **This is legal text.** The owner checks above all two phrases. "Each handles the recording under its own privacy
   policy" places Apple and Google as independent controllers. "usually Google's" is about Android.
2. **Publishing.** The next upload of `site/free`, for any reason, publishes the voice text with the assistant text
   that's already there, though the chat is local and staging only (task 36 step 8, review point 7). The terms promise
   14 days' notice of a change, and the privacy policy promises notice before a change that matters.
3. The four "Last updated" `[[TODO`s are still the owner's.

## Verification

- `npm run site:build` refused, as expected, on exactly the four "Last updated" `[[TODO`s:
  `site/free/{,pl/}{privacy,terms}.md:3`. No date was invented. `npm run site:build -- --draft` built.
- In `site/dist`:
  - `privacy.html` and `pl/privacy.html` hold the new paragraph, each as its own `<p>` with its bold lead. They also
    hold the Apple and Google entries, the microphone sentence and the recordings bullet.
  - `support.html` has the id `why-is-there-no-microphone-in-my-language`.
- **Legal-basis lines:** each privacy markdown still has 14, and each HTML page opens 14 `<p>`s with them. None was
  joined to the paragraph above.
- **`site-pages-markdown-conventions` checks** on the edited pages pass: no bold-line questions, every label line has
  its blank line, no Polish Support page.
- **`npm run kb:audit`** (after the KB hand-off): 115 entries, 0 errors, 46 warnings.
  - Both entries touched are `ok`.
  - Every warning is of a kind there before: "ground moved", from earlier commits (step 3's `app.json` and
    `package.json` among them), and entry and INDEX word budgets.
- **Not run:** `npm test`, typecheck and `rules:check`, because no code changed.

## KB

One hand-off to `kb-writer`.

- **Updated: [voice-audio-goes-to-the-platform-recognizer](../../kb/entries/voice-audio-goes-to-the-platform-recognizer.md).**
  It gains three things:
  - Android uses the device's default service, usually Google's, and the pages say so on purpose.
  - What on the three pages must change when the recognizer setup or the voice languages change, including the FAQ's
    iOS 27 list. Transfers and the terms were left alone.
  - The privacy-label answer, with Apple's quotes and the read date.

  Its `verify:` now also checks that `androidRecognitionServicePackage` is absent and that both privacy pages hold the
  voice paragraph. `sources:` and `last_verified` were updated. It stays `indexed: false`.
- **Unchanged:** [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md). It still
  holds, and its `verify:` passes.
- Nothing was dropped.

## Next

None of task 46's steps remain. Publishing the pages is the owner's call.
