# KidsCare AI judging instructions

## Platform and setup

Select **Web / Chrome**. Use a supported desktop with Chrome 139 or later. On-device execution needs the Prompt API, supported hardware, available disk space, and an initial model download. Firebase's current setup guide documents the required Chrome flag and model download:

https://firebase.google.com/docs/ai-logic/hybrid/web/get-started

1. Install with `npm ci`. Copy `.env.example` to `.env` and provide your Firebase web app configuration. Do not commit local environment files or debug tokens.
2. In Firebase Console, complete the AI Logic setup using the Gemini Developer API provider. Configure App Check for the web app and enforce it for Firebase AI Logic.
3. For local development, set `VITE_APPCHECK_DEBUG=true` and provide the reCAPTCHA site key. Register the per-browser debug token printed by Firebase in the App Check console. Keep that token private. The debug flag is ignored in production builds.
4. For the hosted app, register its domain with the production App Check provider and its sign-in domain with Authentication. Set `VITE_FIREBASE_APPCHECK_PROVIDER=enterprise` for a reCAPTCHA Enterprise key, or `v3` for a classic reCAPTCHA v3 key (the default when unset). The site key must match that provider's Firebase registration. Rebuild after changing environment variables.
5. Start `npm run dev`, or use the entrant's hosted URL. Launch Demo Mode to use synthetic data. Demo Mode bypasses account setup, not AI Logic or App Check.

## Prove the hybrid behavior

Use fictional inputs only. Model preparation can take several minutes; complete it before recording.

1. Open **Settings → Choose how AI helps**. Cloud AI should be off in a fresh session. Existing legacy default-on settings are migrated off until explicit opt-in.
2. Click **Enable on-device AI**. Observe download progress and wait for **On-device AI is ready**. If the browser is unsupported, the app explains that limitation; do not count that as successful local inference.
3. Click **Verify on-device AI**. This sends a fixed fictional activity prompt through Firebase AI Logic using `ONLY_ON_DEVICE`. A successful result must say **On-device AI** and display generated text. These checks have no deterministic fallback.
4. Enable **Allow cloud AI when needed**, read the disclosure, and click **Verify cloud AI**. The request uses `ONLY_IN_CLOUD`; successful evidence must say **Cloud AI** and show text.
5. To demonstrate automatic fallback, open the same hosted app in a fresh supported Chrome profile where the Prompt API/local model is unavailable, explicitly enable cloud AI, and use **Speak & Care** or the assistant. Those features request `PREFER_ON_DEVICE`; the result should report **Cloud AI** if the SDK falls back. This is distinct from the forced cloud verification in step 4.
6. Click **Verify App Check** to verify token acquisition. Also confirm enforcement for AI Logic in Firebase Console; client token acquisition alone does not prove enforcement.
7. Return to **Speak & Care**, load the demo sentence, extract, review/edit, and save the records. Open **Insights → Timeline** to confirm persistence.
8. With a prepared local model, disconnect the network and repeat the local-only verification. Cloud requests should fail honestly offline. Local rules may still support care entry, but are labeled **Local rules (not generative AI)**.

The source label comes from `result.response.inferenceSource`. **AI source not reported by SDK** means the app cannot establish the execution location; it is not passing evidence of on-device or cloud execution.

## App flow checks

- Home → Speak & Care → review/edit → save → Insights timeline.
- Settings → add a synthetic profile → select it → confirm the correct timeline/health notes.
- Routine → mark an item done or skipped and reorder it.
- Settings → Manage Monitoring Devices → return home.
- Guardian → grant camera access → draw a zone → stop monitoring. Use staged household items without placing children near hazards. Review the supported detector categories first.
- Photo Assistant → choose a JPEG/PNG below 5 MB → analyze → review source and limitations.
- Sign out from Settings. Reload a protected deep link: it must return to sign-in.

## Honest fallback behavior

When AI is unavailable or cloud use is not consented, supported care-log sentences use a deterministic parser. Learning/story/assistant features may provide local template responses. These keep the prototype usable but do not satisfy live hybrid-AI proof. The app does not disguise a rule/template result as Gemini output.

## Known boundaries

Private health notes are local-only; the UI does not send them to any model. Family Firestore sync does not imply private health-note sync. External Wispr Flow dictation is compatible with editable fields; the optional official API adapter is not wired into the visible recording button. Browser speech recognition is labeled separately and requires transcription consent. Native platform builds and automated incident-photo cloud upload are not part of this Web submission.
