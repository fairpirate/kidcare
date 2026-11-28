# Competition handoff — KidsCare AI

Prepared November 28, 2026 for [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/).

## Submission target

Web / Chrome. The submission closes November 30, 2026 at 2:00 PM PST, which is December 1, 2026 at 3:30 AM IST. The [official rules](https://firebasehybridaihackathon.devpost.com/rules) control eligibility and submission requirements.

## Project requirements implemented

- Firebase AI Logic runtime calls, all four inference modes, user-triggered device-model initialization, model caching, progress, SDK-reported execution source, and cancellation.
- Configurable supported cloud fallback model instead of the hardcoded Gemini 2.5 model.
- Explicit cloud opt-in, migration of legacy default-on consent, and local-only private-journal storage/routing.
- Production App Check initialization, development-only debug mode without embedded debug tokens, and an interactive token verification check.
- Separate real-family/demo browser data, local-first care/profile writes, race-safe deduplicated sync, and live Firestore family data listeners.
- Protected routes, session restoration, demo sign-out, profile/caregiver actions, validated photo inputs, and monitoring cleanup.
- Hardened Firestore membership rules, read-only restrictions, private-care-record sync prevention, and restricted Storage image writes.
- Reproducible tests, CI configuration, MIT licensing, setup instructions, and judging/demo documentation.

## Checks and evidence

The local validation run passed **43 automated tests**, **20 Firestore/Storage emulator checks**, type checking, lint, production/Functions builds, and the browser smoke suite. The camera lifecycle smoke check uses synthetic media and a stub detector; it does not validate detection accuracy.

To reproduce, run `npm run check`, `npm --prefix functions run build`, `npm run test:rules`, and `npm run test:browser` on the final revision. Contract tests check SDK integration with mocked model responses. Emulator tests use synthetic local accounts. Browser tests check the actual interface. None of these establishes live Gemini inference or production App Check enforcement.

Use [JUDGING_GUIDE.md](JUDGING_GUIDE.md) to collect actual on-device, cloud, automatic-fallback, offline, and App Check evidence. Keep failed or unsupported checks visible; never substitute a deterministic result for AI proof.

## Entrant-owned final steps

The entrant is handling hosting/submission links and the video. Before submitting:

- Confirm your personal/team eligibility and list team members in Devpost.
- Make the repository public with the MIT license visible, and push the final source/docs. Check it is accessible in a signed-out browser.
- Configure and verify the live Firebase project, AI Logic APIs, Authentication domains, App Check registration/enforcement, and the hosted app's build-time configuration.
- Run the live model proof described in the judging guide on compatible hardware. Save evidence of both actual inference sources and automatic fallback.
- Provide a functioning demo URL or test build, and login/testing instructions if needed. Keep judge access available through December 16, 2026 at 2:00 PM PST (December 17 at 3:30 AM IST), the published judging-period end.
- Upload a public YouTube video of no more than three minutes, in English or with English subtitles. Follow [the script](HACKATHON_DEMO_SCRIPT.md) and show real operation.
- Copy [HACKATHON_SUBMISSION.md](HACKATHON_SUBMISSION.md) into Devpost. Confirm the development-period summary and disclose any pre-existing work and third-party assets accurately.
- Use only synthetic child data. Do not publish production credentials, debug tokens, private family information, or real child images in the repository or submission.

A pitch deck supports the story but does not replace the required functioning project, source repository, description, and demonstration video.
