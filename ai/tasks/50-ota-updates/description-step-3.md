# Step 3 — the production build of the next release; one `production` publish and a rollback before the App Store release

Requests and source: [description-step-1.md](description-step-1.md). Prepared 2026-11-29, **not
started**. It runs when the owner prepares the next store release, which is the first to carry
`expo-updates`: 1.1.0 if it is cut from `main`, 2.0.0 if it is cut from `feat/ai-chat-voice`
(`app.json` on each). Each `eas update` runs once per go-ahead.

**Put off by the owner on 2026-11-30** ("Skip step 3"), on `main` after task 50 was ported there
(`db7a175`, `683e985`, `ec07630`). No build was made. P1–P3 were checked first; the results are
below, so a resumed step 3 starts from P3's App Store Connect setup and P4.

## Before it starts

- Step 2 is done, and every step 1 prerequisite is met: P1 (DPA), P2 (DPF), P3 (App Privacy
  answers) and P4 (privacy pages published).

## Prerequisites, checked 2026-11-30

The owner asked the agent to check P1–P3 ("do it yourself"). Not legal advice.

- **P1, DPA with Expo: met, with one wording gap.**
  - **The DPA is in the terms.** [expo.dev/terms](https://expo.dev/terms) (updated and effective
    2026-11-02), §3.2 "GDPR": the developer is the controller; Expo "acts as a: processor … and …
    complies with module two of the standard contractual clauses … (C/2021/3972)". The options are
    clause 9 option 2 (general sub-processor authorisation, one week's notice) and clause 17
    option 2, with clause 18 the courts of the exporter's Member State, and annexes "deemed completed
    with the information in these Terms". It binds every account, the free plan included, with
    nothing to sign.
  - **Module two is the Art. 28 contract.** Decision (EU) 2021/914 Art. 1(2): the clauses "also set
    out the rights and obligations of controllers and processors with respect to the matters
    referred to in Article 28(3) and (4)".
  - **The gap.** §3.2 covers "personal data included in the User Content", which §3.1 defines as
    what the developer submits. Update-check data comes from users' devices.
    [expo.dev/privacy-explained](https://expo.dev/privacy-explained) says Expo processes end-user
    data as a processor "on behalf of the developer". A separate DPA exists only for Enterprise
    (expo.dev/trust), and expo.dev/dpa is still 404. Confirming in writing that §3.2 covers EAS Update
    requests is the owner's option (Expo support).
  - **No retention period** is published, so the privacy pages keep no Expo retention line.
- **P2, Data Privacy Framework: met.** On [dataprivacyframework.gov/list](https://www.dataprivacyframework.gov/list),
  "Expo" (650 Industries, Inc., Burlingame, CA) is Active under the EU-U.S. DPF, the Swiss-U.S. DPF
  and the UK Extension, for HR and non-HR data. Next certification due 2027-10-06.
- **P3, App Privacy: two data types to add, set up now, published only at the release.**
  - **The live label** (apps.apple.com/us/app/id6818991409) has only "Data Linked to You", purpose App
    Functionality: Email Address, Name, Other User Content, User ID, Other Diagnostic Data.
  - **Apple's definition** ([app-privacy-details](https://developer.apple.com/app-store/app-privacy-details/)):
    data is "collected" when it is kept longer than it takes to serve the request in real time,
    third-party SDK code included.
  - **What Expo keeps** (KB `expo-updates-check-sends-and-keeps`):
    - `EAS-Client-ID`, the install token it counts installs by: **Device ID**;
    - `Expo-Fatal-Error`: **Crash Data**.

    OS, version and update ids fall under the existing Other Diagnostic Data. The IP address needs
    no type, because Expo publishes no location use.
  - **The manifests declare neither.** `expo-updates` ships no `PrivacyInfo.xcprivacy`, and
    `expo-eas-client`'s declares no collected data.
  - **Timing.** Apple's
    [help](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy)
    says a live app's answers reflect "the data collected only from that app version". 1.0.1 does
    not contact Expo, so publish at the release, not before.

  **Owner's steps:**
  1. App Store Connect → Apps → ShoppingLoop → **App Privacy** (sidebar) → **Edit** next to Data
     Types. Keep every existing tick; add **Identifiers → Device ID** and **Diagnostics → Crash
     Data** → **Continue**.
  2. Click into each new type and answer:

     | | Device ID | Crash Data |
     |---|---|---|
     | Purposes | App Functionality, Analytics ("measure audience size": Expo counts installs) | App Functionality |
     | Linked to the user's identity | No | No |
     | Used for tracking | No | No |

  3. Product Page Preview now shows a new "Data Not Linked to You" card (Identifiers,
     Diagnostics). **Do not click Publish yet.** New data types reach the App Store only on Publish.
  4. Set the release version (1.1.0 or 2.0.0) to **manual release**. When it is approved:
     **Publish** on App Privacy, confirm, then release the version.

  **A 2.0.0 release from `feat/ai-chat-voice` also owes the AI assistant's label changes.** They are
  not part of task 50 and were not checked here. The lists are:
  - [task 36 step 8's log](../36-ai-chat/implementation-log-step-8.md), § "App Store privacy-label
    checklist";
  - [task 46 step 4's log](../46-chat-voice-input/implementation-log-step-4.md), § "App Store privacy
    label: voice changes no answer".

  Set them up in the same Edit pass as the two types above, and publish them together at the release.
- **P4, privacy pages published: not met on 2026-11-30.** shopping-loop.com/privacy and /pl/privacy
  are dated 9.11.2026 and do not name Expo.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **The first `production` publish happens before the App Store release.** <ul><li>The build goes first to TestFlight group `Production check`, which is the owner only (KB `testflight-builds-told-apart-by-group`).</li><li>Until the App Store release, the owner's install is the only one on that runtime, so the test reaches nobody else.</li><li>The App Store releases the same binary, which has the same runtime. So the channel must be back on the embedded bundle **before** the owner releases it, or every user gets the test.</li></ul> |
| D2 | **The test change is committed on a throwaway branch** `ota-production-test`, never merged and deleted afterwards. A production upload needs a clean tree (step 1, publish script item 3). <ul><li>Make it a visible text change on a screen the owner reaches while signed in to production.</li><li>Not in a Lingui message: an edited source string loses its translations.</li><li>Not the `STAGING` pill, which production never shows.</li></ul> |
| D3 | **Production is the real users' database.** The owner's check signs in with the owner's own production account only. |
| D4 | **Step 2's D4 applies:** a failure stops the step, and no check is loosened. |

## Order

1. **Owner:** run `eas build -p ios --profile production --auto-submit` from the release commit, as
   the README says, and install it from `Production check`.
2. **Agent, reads only.**
   - `eas build:view <id> --json` shows `channel` `production` and a fingerprint `runtimeVersion`.
   - `eas fingerprint:compare --build-id <id> --environment production` shows the release commit
     matching it.
   - `npm run update:production -- --message "dry run" --dry-run` passes from the release commit.
3. **Agent, on go-ahead,** from `ota-production-test`:
   `npm run update:production -- --message "Task 50 step 3: test update"`. The owner types
   `production` at the prompt; the agent never answers it.
4. **Owner:** after two cold starts the change shows, and the lists are the owner's production
   lists.
5. **Agent, on go-ahead:**
   `eas update:roll-back-to-embedded --channel production -p ios --runtime-version <the build's runtime.version> --message "Task 50 step 3: rollback" --non-interactive`.
   eas-cli 25.1.1 refuses `--non-interactive` without `--runtime-version` (step 2 log); the value is
   `runtime.version` in item 2's `build:view`. The owner confirms the change is gone after two cold
   starts.
6. Delete `ota-production-test`, locally and on the remote if it was pushed.
7. **Owner:** submit for App Store review on their schedule, with manual release. At the release,
   P3's step 4: publish App Privacy, then release. From then on, publishes follow the README.

## Verification

Items 2, 4 and 5 above. Also:

- expo.dev shows branch `production` ending in the rollback;
- the App Store release goes out while the rollback is the latest update on `production`;
- after the release, the public App Store page shows "Data Not Linked to You" with Identifiers and
  Diagnostics;
- `npm run kb:audit` passes.

## Notes for whoever resumes it (2026-11-30)

- **Every `eas` command in step 3 runs on the branch the release is cut from.** `main`'s runtime
  differs from `feat/ai-chat-voice`'s, so an update never crosses between them, and that includes
  the test update and the rollback.
  - **From `main` (1.1.0):** TestFlight build 11 never receives `main`'s updates. The README's
    "staging first" for 1.1.0's fixes needs a `testflight` build from `main`
    (`npm run build:staging`). Step 3 itself does not.
  - **From `feat/ai-chat-voice` (2.0.0):** build 11 serves "staging first" only while
    `eas fingerprint:compare --build-id 601d7116-65dc-4012-8ae1-be74e5765f91 --environment preview`
    still matches. Any native change since `3bfe326` needs a new `testflight` build.
- **D2's change, proposed and not yet approved by the owner:** `{' ·U'}` after `<Trans>My
  Lists</Trans>` inside the Lists title `<Text>`. The file is `src/screens/ListsScreen.tsx` on
  `main` and `src/screens/ListsScreen/index.tsx` on `feat/ai-chat-voice`. It is outside the Lingui
  message and is the first screen after sign-in.
- **The owner ran step 2's publish and rollback themselves.** The `production` prompt needs the
  owner's typing anyway, so item 3 is likely theirs too. Hand them the command.

## Afterwards

Write `implementation-log-step-3.md`, end with **KB candidates**, then run `/librarian deposit 50`.
Expected:

- `native-build-toolchain`: production on EAS Update since <date>, release <version>;
- `scope-boundaries`: over-the-air updates are in; in-app update prompts and Android updates are out
  until asked for;
- the release rule: before an App Store release of a build already on `Production check`, the
  `production` channel must not carry a test update.
