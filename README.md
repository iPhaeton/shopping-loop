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
npm run ios       # boots an iOS simulator and opens the app in Expo Go
npm start         # dev server + QR code for Expo Go on a physical device
```

### Three databases, chosen by where the app is running

| Running on | Database | Where the code arrives |
|---|---|---|
| browser (`npm run web`) | local, in Docker | Mailpit at http://127.0.0.1:54324 |
| iOS simulator (`npm run ios`) | local, in Docker | same |
| physical device, dev build (`npm start`) | staging, `gvosanjceygakbubjfkv` | your real inbox |
| TestFlight build (EAS `preview` environment) | staging | your real inbox |
| App Store build (EAS `production` environment) | production, `squnmieznquwjqchhxrc` | your real inbox |

On staging the app shows a small amber `STAGING` pill under the status bar
([`src/components/StagingMarker.tsx`](src/components/StagingMarker.tsx)). It is worked out from the
cloud address, so local and production never show it.

A phone cannot reach this machine's `127.0.0.1:54321`, which is why it gets a cloud project
instead. The simulator shares the host's loopback, so it stays local with the browser.

**The browser is still the path that works end to end**, and the one to verify against: Mailpit
makes the six-digit code machine-readable, so the whole sign-in flow can be driven by a script. On
a device the code lands in a real inbox and a human has to read it.

The choice is made at runtime in [`src/lib/supabaseTarget.ts`](src/lib/supabaseTarget.ts), not at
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

`npm run ios` needs Xcode plus an iOS simulator runtime, both installed on this machine
(Xcode 26.6, iOS 26.5). `npm run android` still needs the Android SDK, which is not installed.

A native dev build (`npx expo run:ios`) would additionally need CocoaPods and an
`ios.bundleIdentifier` in `app.json` — neither is set up yet, because every dependency so far
ships inside the Expo Go runtime. That is the current state, not a rule: a feature may pull in a
native module that Expo Go does not carry, and the first one that does will bring a dev build with
it. A paid Apple Developer account is available on request for anything that needs one — running
such a build on a physical iPhone, or shipping through TestFlight and the App Store.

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

Auth lives in [`src/state/SessionContext.tsx`](src/state/SessionContext.tsx), which models the
session as a union (`loading` / `signedOut` / `signedIn`) that
[`RootNavigator`](src/navigation/RootNavigator.tsx) switches on to pick a stack. `users` in the
database mirrors `auth.users`, populated by a trigger rather than by the client, and row-level
security limits each account to its own row.

List state lives in [`src/state/`](src/state/): `listsReducer.ts` is a pure reducer (ids arrive on
the action, so it stays deterministic and easy to test) and `ListsContext.tsx` wraps it in a
provider exposing `useLists()`. Swapping in persistence later means changing only the provider.

Screens receive `navigation`/`route` as props rather than calling `useNavigation()`, which lets the
component tests render them with a small stub instead of a whole navigation container.
