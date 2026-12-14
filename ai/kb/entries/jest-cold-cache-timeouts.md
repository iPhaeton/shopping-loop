---
id: jest-cold-cache-timeouts
title: A full `npm test` times out a rotating handful of tests, worst on a cold cache — a timeout counts as a failure only if it survives running that suite alone
type: gotcha
status: current
tags: [testing, jest, environment]
sources: [ai/tasks/21-expo-sdk-57/implementation-log-step-1.md, ai/tasks/22-sticky-headers/implementation-log-step-2.md, ai/tasks/37-coding-rules/description-step-1.md]
last_verified: 2026-11-06
verify: ! grep -q 'testTimeout' package.json jest.setup.ts && ! grep -q 'cacheDirectory' package.json jest.setup.ts
related: [expo-sdk-version, update-list-identity-preserving, native-build-toolchain]
indexed: false
---

**On a cold transform cache, `npm test` fails the first test of several screen suites with a
timeout.** All 8 workers transform React Native at once, and each suite's first test pays for that
inside Jest's default 5 s `testTimeout`. Task 21 saw 5–6 failures across 5 suites. Every warm run
passed: 3 out of 3, 27 suites and 489 tests. Run alone and cold, `SignInScreen.test.tsx`'s first
test takes 1.6 s.

**It is not the SDK upgrade, and it is not the app.** A pre-upgrade tree (SDK 54, from
`git archive HEAD` and `npm ci`) did the same, with 1 and then 4 failures in the same suites. A
loaded machine makes it worse. The repo lives in Dropbox, which re-syncs `node_modules/` after an
install ([native-build-toolchain](native-build-toolchain.md)).

**A reboot empties the cache too.** Jest keeps it in the default `$TMPDIR/jest_dx`
(`/var/folders/…/T/`), which macOS clears at boot. Task 22 step 2 ran `npm test` right after a
reboot and got 4 failures, among them `SharingScreen.test.tsx`'s first test. The next two runs passed
489/489 with nothing changed. That log calls it load flakiness; a cold cache is the likelier cause.

**Warm runs time out too, since the suite grew.** At 75 suites and 1,706 tests on the 8 GB Mac, three
full runs in a row on 2026-11-06 (commit `fa88e98`) failed 14, 4 and 1 tests. The second and third
ran on a warm cache with nothing else running, failed in different places, and every failure was
`Exceeded timeout of 5000 ms`. The three suites the second run failed passed 104/104 alone, in 4 s.

**What to do:** run the failed suites alone, `npx jest <file> <file>`, before chasing a failure. A
timeout that passes alone is this. A failure that is not a timeout, or that survives alone, is real.
After `npm install`, `npm ci`, an SDK upgrade, a reboot, or `npx jest --clearCache`, expect more of
them on the first run.

Raising `testTimeout` would make this go away. That was left alone in task 21, because the
behaviour predates it. The `verify:` asserts no timeout override exists yet (retire this entry if
one is added) and that the cache is still at its default, temp-dir location.
