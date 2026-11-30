# Step 2 — the translation, a dev client with `expo-store-review`, the check on the iOS simulator

Requests and source: [description-step-1.md](description-step-1.md). Prepared 2026-11-30, **not
started**. Begins after step 1 is committed on `main`, on the owner's go-ahead.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **The translation of `Rate ShoppingLoop`** (KB `translation-workflow`). <ul><li>It is paid, so it runs only on the owner's go-ahead, in the owner's terminal. An agent's shell has no Anthropic credentials, so the owner runs the `--dry-run` too.</li><li>`node scripts/translate.mjs --catalog app --dry-run`, then the same without `--dry-run`. It sends only empty `msgstr`s, which after step 1 is this one message. Read only the `translation` rows of the dry run's table: a plain run never reviews.</li><li>A review of it alone is `--review --message <id>`, on its own go-ahead.</li><li>`sr-Latn` is generated from `sr-Cyrl` by the run, never by hand.</li><li>Then the agent runs `npm run i18n:compile` and `npm run i18n:check`, and commits the catalogs.</li></ul> |
| D2 | **The owner rebuilds the dev client** on the iPhone 18 Pro simulator, from step 1's commit on `main`. Agents never build the iOS dev client on this Mac. The commands are KB `native-build-toolchain`'s: `npm run ios` prebuilds only a missing `ios/`, so first `npx expo prebuild --platform ios --no-clean`, then `cd ios && pod install`, then `npm run ios -- --device "iPhone 18 Pro"`, each with `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`. The dev client installed today lacks `expo-store-review`. |
| D3 | **Booting the simulator is asked for first.** The owner has chosen web over the simulator before, but the dialog and the link exist on iOS only, so web has no stand-in. Read `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET` before the launch: local, unless the owner asks for cloud. |
| D4 | **A failure stops the step** and goes to the owner with the output. Never "fix" it by asking a question before the dialog, calling `requestReview()` from the link, moving the call into the state layer, or loosening step 1's D1 or D2. |

## Order

1. **Owner:** D1's dry run, then, on go-ahead, the run. **Agent:** compile, check, commit.
2. **Owner:** D2's rebuild.
3. **Agent, on D3's go-ahead**, signed in as `maya3@example.com` on the local stack:
   - **The dialog.** Three lists of two items each; tick both items in each. iOS's rating dialog
     appears about a second after the last tick of the third list, and not before. Shoot it, then
     dismiss it with "Not Now". A fourth finished list shows no dialog. A development build always
     shows the dialog when asked, and submitting it does nothing.
   - **The link.** Account, scrolled to its end, Day and Night (`set-theme` flow). Compare it with
     `account-screen-rate*` by measure: the 18 Pro sits ~15.3 pt lower (KB
     `phone-is-the-product`). Under `de` (`set-locale` flow) the row wraps as
     `check-account-rate-de` showed. Tapping "Rate ShoppingLoop" opens Safari at
     `https://apps.apple.com/app/id6818991409?action=write-review`.
   - Shots of the dialog and of Account only, never `shoot-all.sh`'s tours.
   - **The check runs once, from a fresh record.** A repeat needs the `rating-prompt` key gone,
     and only deleting the app removes it. Ask the owner first: reinstalling is their build.
4. **Not checked, by design:** a TestFlight build (`isAvailableAsync()` is `false` there, so no
   dialog and nothing counted); a real rating, which shows only after release.

## Afterwards

Write `implementation-log-step-2.md`, ending in **KB candidates**: the table below, corrected to
what was done.

| entry | change |
|---|---|
| native-build-toolchain | the 18 Pro's dev client rebuilt with `expo-store-review`, and its date |
| translation-workflow | the run's cost, and any edit of the new message |
| phone-is-the-product | Account's rate link checked on the 18 Pro, Day and Night, and under `de`; or what stayed unverified |

## Release

Not a step of this task. For the owner, at 1.1.0:

- 1.1.0's production build carries this. That build is task 50 step 3, which the owner put off on
  2026-11-30.
- Publish the privacy pages before the App Store release (KB `site-pages-markdown-conventions`).
- App Store Connect's App Privacy answers do not change: the counter never leaves the phone, and the
  dialog is Apple's.
- A TestFlight build shows no dialog, as Apple intends. That is not a failure.
- The only measure is the rating count in App Store Connect. The app is never told whether the
  dialog appeared or whether anyone rated.
