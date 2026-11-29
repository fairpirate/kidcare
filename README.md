# KidsCare AI — Speak, Care, Protect & Grow

**Intelligent care. Safer surroundings. Happier childhood.**

KidsCare helps parents and caregivers of children aged 1–10 turn everyday care notes into reviewed records, manage routines, and inspect supported safety observations. This competition entry targets **Web / desktop Chrome** and uses **Firebase AI Logic hybrid inference**. Capacitor provides a foundation for native integrations; native Android/iOS hybrid inference is not claimed as tested.

## Try the project

Requires Node.js 22 and npm.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open the local URL and select **Launch Hackathon Demo Mode**. Synthetic profiles let you use care logging, timelines, routines, profiles, and local health notes without an account. No real child information is needed. Manual entry and the rule-based care parser work without Firebase configuration. A demo fallback is **not proof of generative AI**.

To run the application with the Firebase services configured in `.env`:

```sh
npm start
```

Open http://127.0.0.1:5173. Keep `VITE_USE_FIREBASE_EMULATORS=false` to use the deployed Firebase backend. Cloud Functions run on Firebase and do not need a separate local process. Press Ctrl+C to stop the app. Production App Check keys require an allowed domain; for localhost, follow the App Check debug-token setup in [the judging instructions](docs/JUDGING_GUIDE.md).

For actual AI, replace the example Firebase configuration, configure App Check, and follow [the judging instructions](docs/JUDGING_GUIDE.md). In **Settings**, use **Enable on-device AI**, **Verify on-device AI**, **Verify cloud AI**, and **Verify App Check** to check the live environment. Cloud AI starts off and requires an explicit opt-in. Preparation displays download progress; inference results report the SDK's actual source.

## What works

- **Speak & Care:** Typed notes, external Wispr Flow dictation compatibility, and browser speech recognition with separate transcription consent. Review extracted records before saving. Local fallback results are clearly labeled and include the reason AI was unavailable.
- **Firebase hybrid AI:** Device preparation, cached model instances, progress, cancellation, on-device-only privacy routing, and optional cloud fallback using `firebase/ai`. The default cloud model is `gemini-3.5-flash-lite`, configurable with `VITE_FIREBASE_AI_MODEL`.
- **Guardian:** Local MediaPipe EfficientDet Lite detection, caregiver-drawn restricted zones, reviewable incident metadata, and local incident images. See [supported categories and limitations](docs/MODEL_CAPABILITIES.md).
- **Photo Assistant:** JPEG/PNG input validation, local detection, and optional hybrid AI inspection. Choosing a photo does not automatically enable cloud use.
- **Everyday care:** Multiple profiles, routines, allergy-filtered meal suggestions, sleep charts, local health notes, learning plans, and English/Tamil/Hindi story options. Browser speech and model language support vary.
- **Family data:** Family-scoped local storage, Firestore listeners for cloud profiles/records, a retryable sync queue, and role-based backend rules. Demo data and private health notes never enter cloud sync.
- **Voice:** Prioritized text-to-speech with quiet hours and microphone feedback prevention.

Caregiver invitations currently store pending requests; the prototype does **not** email invitations or implement invitation redemption. Incident images remain local; automatic cloud incident-image upload is not implemented. Push notifications need browser permission, a VAPID key, and deployed Cloud Functions. Account deletion removes the sign-in identity and this family's local browser data; shared cloud family records are retained.

## Verification

```sh
npm run check                 # TypeScript, lint, unit/integration-contract tests, production build
npm --prefix functions ci
npm --prefix functions run build
npm run test:browser          # Installed desktop Chrome; isolated profile, ports 4175 and 9225
npm run test:rules            # Firebase CLI + Java 21; local demo project only
```

Set `CHROME_BIN` if Chrome is not installed at the default platform location. Browser smoke tests check real UI flows and honest unsupported-device behavior; the camera lifecycle check uses synthetic media and a stub detector. Automated hybrid tests mock SDK responses to verify integration behavior; they do not replace the live on-device/cloud evidence described in the judging guide.

## Architecture

Ionic React, React Router, TypeScript, Vite, Zustand, Firebase Authentication, Firestore, App Check, Remote Config, Firebase AI Logic, MediaPipe Tasks Vision, Recharts, and Capacitor. Modular services separate inference, care data, privacy, speech, and monitoring. See [architecture](docs/ARCHITECTURE.md) and [privacy](docs/PRIVACY.md).

## Deploy to your Firebase project

Configure the app's authorized authentication domains, Firebase AI Logic, and App Check first. Use your own Firebase project ID:

```sh
npm run build
firebase deploy --project YOUR_PROJECT_ID --only hosting,firestore:rules,firestore:indexes,storage
# Optional notification/backend integrations:
npm --prefix functions ci
firebase deploy --project YOUR_PROJECT_ID --only functions
```

The Hosting rewrite supports deep links. Environment variables are read at build time; rebuild after configuration changes. Keep the live app and judging access available through the judging period. See [competition handoff](docs/COMPETITION_READINESS.md), [submission text](docs/HACKATHON_SUBMISSION.md), and [three-minute video script](docs/HACKATHON_DEMO_SCRIPT.md).

## Safety and privacy

KidsCare is an assistive prototype, not a replacement for adult supervision, a medical device, or an emergency response system. Detection can miss hazards and produce false positives. Private journal entries stay on the device and are not sent to AI. Local storage is browser storage, not encrypted clinical storage. Use fictional data for evaluation.

## License

[MIT](LICENSE). Third-party packages, models, and services retain their own licenses and usage terms.
