# ShoppingLoop

A simple shopping list app built with React Native and Expo.

- Sign in with a six-digit code emailed to you — no password
- Create named lists ("Groceries", "Hardware", …)
- Add items to a list
- Tap an item to mark it done, tap again to unmark it

## Running

Sign-in needs the local Supabase stack, so start Docker Desktop first:

```bash
npm install
cp .env.example .env       # local URL + anon key; both are safe to commit
npx supabase start         # Postgres, auth, and Mailpit in Docker
npm run web                # opens in a browser at http://localhost:8081
```

`npx supabase status` reprints the URLs and keys. The six-digit code is not sent anywhere real —
it lands in **Mailpit at http://127.0.0.1:54324**, which is where you read it during development.

```bash
npm run ios       # builds the native dev client and installs it on an iOS simulator
npm start         # dev server; the dev client on a phone connects to it
```

### Three databases, chosen by where the app is running

| Running on | Database | Where the code arrives |
|---|---|---|
| browser (`npm run web`) | local, in Docker | Mailpit at http://127.0.0.1:54324 |
| iOS simulator (`npm run ios`) | local, in Docker | same |
| physical device, dev build (`npm start`) | staging, `gvosanjceygakbubjfkv` | your real inbox |
| TestFlight build (`testflight` profile, EAS `preview` environment) | staging | your real inbox |
| App Store build (`production` profile, EAS `production` environment) | production, `squnmieznquwjqchhxrc` | your real inbox |

On staging the app shows a small amber `STAGING` pill under the status bar
([`src/components/StagingMarker/index.tsx`](src/components/StagingMarker/index.tsx)). It is worked out from the
cloud address, so local and production never show it.

A phone cannot reach this machine's `127.0.0.1:54321`, which is why it gets a cloud project
instead. The simulator shares the host's loopback, so it stays local with the browser.

**The browser is still the path that works end to end**, and the one to verify against: Mailpit
makes the six-digit code machine-readable, so the whole sign-in flow can be driven by a script. On
a device the code lands in a real inbox and a human has to read it.

The choice is made at runtime in [`src/lib/supabaseTarget/index.ts`](src/lib/supabaseTarget/index.ts), not at
build time — a single `expo start` serves the browser and the dev build from the same bundle, so
nothing compiled in could tell them apart. Set `EXPO_PUBLIC_SUPABASE_TARGET=local|cloud` in `.env`
to override it, which is how you put two clients on one database.

`cloud` means whichever project the environment names. A dev `.env` names staging, and its cloud
key is blank in `.env.example`, which says how to fill it ([`.env.example`](.env.example)).
Everything on web and in the simulator works without it. Production's URL and key live only in
EAS's `production` environment and never in a dev `.env`; EAS's `preview` environment carries
staging's. Load tests (`scripts/load-test.mjs --target cloud --staging`) run on staging only, never
on production.

**Every backend change is deployed twice: staging first, then production.** That covers
migrations, Edge Functions and auth config. The CLI stays linked to staging, so a bare command
reaches staging, and production is always named with `--project-ref`. Never `supabase link` to
production: every bare command after that would reach production.

```bash
# staging (the linked project)
npx supabase db push
npx supabase functions deploy
npx supabase config push --project-ref gvosanjceygakbubjfkv

# then production
npx supabase db push --project-ref squnmieznquwjqchhxrc
npx supabase functions deploy --project-ref squnmieznquwjqchhxrc
npx supabase config push --project-ref squnmieznquwjqchhxrc
```

`db push` asks for that project's database password unless `SUPABASE_DB_PASSWORD` is set. Before a
`config push`, load `.env` into the shell (`set -a; . ./.env; set +a`): it fills in the mail and
Google secrets, and the comment at the end of [`supabase/config.toml`](supabase/config.toml) says
why that matters and how to review the diff.

`npm run ios` and `npm run android` build the native dev client and install it. Expo Go cannot run
this app: native Google sign-in ([`src/lib/googleSignIn/index.ts`](src/lib/googleSignIn/index.ts)) loads a
module Expo Go does not carry. iOS needs Xcode, an iOS simulator runtime and CocoaPods; Android
needs the Android SDK and Java 17 or newer. All of them are installed on this machine. `app.json`
sets `ios.bundleIdentifier` and `android.package` to `com.shoppingloop.app`, and the paid Apple
Developer team signs both the dev build on the registered iPhone and the EAS builds below.

### TestFlight builds

Store and TestFlight builds are made on EAS, not on this machine, and both kinds upload to the same
App Store Connect app (`com.shoppingloop.app`). [`eas.json`](eas.json) has one build profile per
cloud database:

| Profile | EAS environment | Database | TestFlight group |
|---|---|---|---|
| `testflight` | `preview` | staging | `Staging`: the testers and the owner |
| `production` | `production` | production | `Production check`: the owner only |

`eas` is installed only under nvm's Node 24. Build from the repo root with:

```bash
npm run build:staging      # eas build -p ios --profile testflight --auto-submit
npm run build:production   # eas build -p ios --profile production --auto-submit
```

`--auto-submit` uploads the finished build with the submit profile of the same name, which adds it
to that profile's group. If the upload fails after the build succeeded, don't build again: `eas
submit -p ios --profile <profile> --id <build id>` uploads the build that is already there.

**TestFlight tells the two kinds of build apart only by that group**, and inside the app by the
`STAGING` pill. The version and build number cannot do it: Apple allows only digits and dots in
them, and EAS keeps one build-number counter shared by both profiles. Builds carry no "What to
Test" note either. EAS sets one only on its Enterprise plan: `--what-to-test` gets "Changelog
submission is currently available for Enterprise plan only". Setting the note through App Store
Connect's own API is a proposal, not a step
([ai/suggestions/testflight-note-via-asc-api.md](ai/suggestions/testflight-note-via-asc-api.md)).

Both groups are internal (App Store Connect users on the team) and have **automatic distribution
off**, so a build reaches a group only through its profile and testers are never offered a
production build. Switching it back on for either group undoes that. An external tester's builds
are added by hand, and the first one goes through Apple's beta review. **Create both groups before
the first upload.** When the app has no TestFlight group at all, `eas submit` creates its own,
`Team (Expo)`, with every admin in it and access to every build. If it ever appears, delete it.

**One bundle ID means one app per phone.** Installing a TestFlight build replaces the dev client,
and getting the dev client back is a rebuild onto the phone, run by the owner with `xcodebuild
-allowProvisioningUpdates`
([ai/kb/entries/ios-device-build-skips-provisioning-flags.md](ai/kb/entries/ios-device-build-skips-provisioning-flags.md)).
The dev client and a TestFlight build both reach staging, so nothing changes in the database.
Moving between a TestFlight build and a production build is safe as well: the session is stored
under the project's ref, and the cached lists and queued writes under the user's id.

### Over-the-air updates

Builds made with `expo-updates` (EAS Update) can get new JavaScript without a new build or an App
Store review. On every launch the app asks Expo whether a newer bundle exists for its channel, and
downloads it in the background. The launch never waits for it, so **a published update runs from the
second cold start after it**: the first downloads it, the next one runs it. The dev client loads
its code from Metro and ignores updates.

**What an update can carry:** anything in the JavaScript bundle, meaning screens, logic, Lingui
catalogs and images. **What still needs a build:** a native module, a config plugin or its options,
an Expo SDK upgrade, and any `app.json` field that changes the native app (name, icon, permissions).
`runtimeVersion` uses the `fingerprint` policy, a hash of the native layer, so an update reaches only
builds whose native code is identical. Any native change starts a new runtime that only a new build
serves.

| Channel | EAS environment | Database | Builds |
|---|---|---|---|
| `staging` | `preview` | staging | the `testflight` profile |
| `production` | `production` | production | the `production` profile |

Publish only with [`scripts/publish-update.mjs`](scripts/publish-update.mjs), staging first:

```bash
npm run update:staging -- --message "Fix the empty-list text"
# check it on the TestFlight build: launch, close, launch again
npm run update:production -- --message "Fix the empty-list text"
```

The script exports the bundle with the channel's EAS variables only (no `.env`, no shell
`EXPO_PUBLIC_*`) and checks that it holds the channel's Supabase address before uploading.
`--dry-run` stops after that check, and `--rollout <1–100>` publishes to that share of installs. A
production update must come from a commit with no uncommitted changes, and asks you to type
`production`.

**Never republish an update from one channel to another** (`eas update:republish`). The Supabase
address and key are written into the bundle when it is built, so staging's bundle on `production`
would send every App Store user to the staging database. Production always gets a bundle of its own.

Rolling back and widening a rollout happen within one channel. `update:rollback` takes the latest
update group on its branch:

```bash
eas update:rollback <group id> -p ios                      # back to the update before it, or to the build's own bundle
eas update:roll-back-to-embedded --channel staging -p ios  # straight back to the build's own bundle
eas update:edit <group id> --rollout-percentage 50         # widen a partial rollout
eas update:revert-update-rollout --group <group id>        # undo a partial rollout
```

Like `eas build`, these run only under nvm's Node 24.

## Checks

```bash
npm test          # jest-expo + React Native Testing Library
npm run typecheck # tsc --noEmit
```

## Notes

**Lists live in Postgres, one owner each.** They survive a reload, and row-level security — not a
filter in the app — is what keeps them private: every query runs under the signed-in user's token,
and the policies allow only rows whose `owner_id` is that user. Sharing a list with someone else
remains out of scope, so there is no membership table yet.

Writes are optimistic. The client mints a row's uuid, the screen updates immediately, and the
insert follows; if it fails, the message appears at the top of the screen and the lists are
re-fetched, so what you see is what the database holds.

Ticking an item sends done or not-done — an absolute value rather than "flip it", so a retry cannot
double-apply — and the **database** stamps `done_at` from its own clock, through the
`set_item_done` function. Clients are not granted `update` on `items` at all, so a device whose
clock is wrong cannot record when an item was checked off; it can only say *that* it was.

Auth lives in [`src/state/SessionContext/index.tsx`](src/state/SessionContext/index.tsx), which models the
session as a union (`loading` / `signedOut` / `signedIn`) that
[`RootNavigator`](src/navigation/RootNavigator/index.tsx) switches on to pick a stack. `users` in the
database mirrors `auth.users`, populated by a trigger rather than by the client, and row-level
security limits each account to its own row.

List state lives in [`src/state/`](src/state/): `listsReducer.ts` is a pure reducer (ids arrive on
the action, so it stays deterministic and easy to test) and `ListsContext.tsx` wraps it in a
provider exposing `useLists()`. Swapping in persistence later means changing only the provider.

Screens receive `navigation`/`route` as props rather than calling `useNavigation()`, which lets the
component tests render them with a small stub instead of a whole navigation container.
