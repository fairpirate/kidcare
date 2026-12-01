# KidsCare AI — Technology Stack

## Runtime & tooling

| Tool | Version | Role |
|---|---|---|
| Node.js | 22 | Required runtime |
| TypeScript | ^5.9 | Language (strict mode) |
| Vite | ^6.4 | Dev server and production bundler |
| Vitest | ^3.2 | Unit and integration tests (jsdom environment) |
| ESLint | ^10 + typescript-eslint | Linting (`src/**/*.{ts,tsx}` only) |

## Frontend framework

| Package | Version | Role |
|---|---|---|
| React | ^18.3 | UI library |
| `@ionic/react` | ^8.8 | Component library and mobile shell (Material Design mode) |
| `@ionic/react-router` | ^8.8 | Ionic integration with React Router |
| `react-router` / `react-router-dom` | ^5.3 | Client-side routing |
| Zustand | ^5.1 | Global state management |
| Recharts | ^3.11 | Care timeline charts in Insights |
| `ionicons` | ^7.4 | Icon set |
| `react-markdown` | ^10.1 | Rendering AI response text |

## Firebase (BaaS)

| Package | Version | Role |
|---|---|---|
| `firebase` | ^13.4 | Auth, Firestore, Storage, Functions, App Check, Remote Config, FCM |
| `firebase/ai` | (included in firebase ^13.4) | Firebase AI Logic — hybrid on-device + cloud Gemini inference |

The Firebase AI Logic SDK (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`) is the core AI integration. Default cloud model: `gemini-3.5-flash-lite` (configurable via `VITE_FIREBASE_AI_MODEL`).

## On-device ML

| Package | Version | Role |
|---|---|---|
| `@mediapipe/tasks-vision` | ^0.10.35 | EfficientDet-Lite0 object detection (COCO-80 classes, GPU delegate) |

The model WASM runtime is loaded from `cdn.jsdelivr.net`; the `.tflite` model from `storage.googleapis.com/mediapipe-models`. Both URLs are CDN loads at runtime — there is no bundled model binary.

## Speech

| Technology | Role |
|---|---|
| Web Speech API (`SpeechRecognition`) | Browser-native speech input, consent-gated |
| Wispr Flow (external + official API) | Optional dictation provider, server-token-gated via Cloud Function |
| Web Speech Synthesis (`speechSynthesis`) | Text-to-speech output with priority queue |

## Mobile / native

| Package | Version | Role |
|---|---|---|
| `@capacitor/core` | ^7.6 | Native bridge |
| `@capacitor/camera` | ^7.0 | Camera access for Photo Assistant |
| `@capacitor/local-notifications` | ^7.0 | Routine reminders |
| `@capacitor/cli` | ^7.6 | Build tooling |

Capacitor is configured in `capacitor.config.ts`. Current testing is web/desktop Chrome only.

## Internationalisation

| Package | Version | Role |
|---|---|---|
| `i18next` | ^24.2 | i18n framework |
| `react-i18next` | ^15.7 | React bindings |

Supported languages: English (`en-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`). Language drives both UI strings and TTS voice selection.

## Cloud Functions

| Package | Role |
|---|---|
| `firebase-admin` | Server-side Firestore + FCM access |
| `firebase-functions` v2 | Firestore triggers and HTTPS callable functions |

## Testing

| Tool | Role |
|---|---|
| Vitest + jsdom | Unit tests for services, store actions, and AI contract behaviour |
| `@testing-library/react` | Component rendering tests |
| `@testing-library/jest-dom` | DOM matchers |
| `scripts/browser-smoke.mjs` | Installed Chrome browser smoke tests (UI flows) |
| `scripts/rules-smoke.mjs` | Firestore security rules tests via Firebase emulators |

## Infrastructure

| Technology | Role |
|---|---|
| Firebase Hosting | Static hosting with deep-link rewrite |
| Firestore | Document database, persistent multi-tab offline cache |
| Firebase Cloud Storage | Optional incident photo storage |
| Firebase App Check | reCAPTCHA Enterprise or v3, debug token for localhost |
| Docker + docker-compose | Optional container build (`Dockerfile` + `docker-compose.yml`) |

## Environment variables

All Firebase config is injected at build time via `VITE_*` env vars. The app detects missing config via `isFirebaseConfigured()` and degrades gracefully to demo/offline mode.

Key variables:
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_AI_MODEL` — overrides the default Gemini model
- `VITE_FIREBASE_RECAPTCHA_SITE_KEY` — App Check reCAPTCHA key
- `VITE_FIREBASE_APPCHECK_PROVIDER` — `enterprise` or `v3`
- `VITE_APPCHECK_DEBUG` — enables debug token in dev
- `VITE_USE_FIREBASE_EMULATORS` — routes all Firebase calls to local emulators
- `WISPR_FLOW_API_KEY` — server-side secret for Cloud Function token minting
