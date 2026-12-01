# KidsCare AI — Architecture

## High-level structure

```
src/
  App.tsx                  — Root component, route guards, tab shell
  main.tsx                 — React entry point
  types/domain.ts          — All shared TypeScript types (single source of truth)
  store/useAppStore.ts     — Global Zustand store
  config/firebase.ts       — Lazy Firebase initialisation
  pages/                   — One file per route/screen
  components/              — Shared UI components
  services/                — All business logic and I/O
  hooks/                   — Custom React hooks
  i18n/                    — i18next configuration (en, ta, hi)
  theme/                   — Global CSS and Ionic variables
  data/demoData.ts         — Synthetic demo data
  constants/safety.ts      — Safety-related constants
functions/
  src/index.ts             — Firebase Cloud Functions (Node.js)
```

## State management

A single **Zustand store** (`useAppStore`) owns all runtime state: auth user, children, care events, incidents, monitoring session, voice settings, consent state, sync queue length, and connectivity. Components read from the store via selectors; they call store actions to mutate state. Services are plain TypeScript classes that do not import from the store — the store imports from services.

The `initialize()` action bootstraps the whole app: it restores a demo session or subscribes to Firebase Auth, then subscribes to Firestore via `subscribeFamilyData`, and wires up online/offline events and TTS state. It returns an unsubscribe function consumed by `useEffect` in `App.tsx`.

## Routing

Ionic React with React Router v5. Three route states:

1. `/auth` — unauthenticated
2. `/onboarding` — authenticated but `onboardingCompleted === false`
3. `/tabs/*`, `/photo-assistant`, `/settings`, `/devices` — authenticated and onboarded

`AppRoutes` enforces these states with redirects. The router outlet key `${uid}:${onboardingComplete}` forces Ionic to discard cached pages on session change.

The tab bar has five items: Home, Guardian, Speak & Care, Routine, Insights.

## Service layer

Services are singleton class instances exported from their module. They handle:

| Service | Responsibility |
|---|---|
| `AuthService` | Firebase Auth sign-in/out, demo user, `ensureUserDocument`, onboarding family setup |
| `ChildProfileService` | CRUD for child profiles, local storage + sync queue |
| `CareTimelineService` | Care event log, local storage + sync queue |
| `SyncService` | Outbox queue flushed to Firestore; skips private and demo data |
| `FamilyDataService` | Firestore real-time listener for family subcollections |
| `HybridAIService` | Firebase AI Logic hybrid inference, `PREFER_ON_DEVICE` by default, deterministic local fallback, privacy routing |
| `ObjectDetectionService` | MediaPipe EfficientDet-Lite0 via `@mediapipe/tasks-vision` |
| `HazardDetectionService` | COCO label → hazard mapping, zone evaluation, honest capability registry |
| `PhotoAnalysisService` | Combines local detection + hybrid AI for photo Q&A |
| `SpeechInputService` | Web Speech API + Wispr Flow integration, consent gate |
| `TextToSpeechService` | Prioritised TTS queue, quiet hours, language-aware |
| `AudioPriorityQueue` | Priority ordering for concurrent speech (safety > routine > assistant > story) |
| `ConsentService` | Persisted consent state, default-off for cloud AI and external transcription |
| `LocalStorageService` | Scoped `localStorage` wrapper (`kidscare_ai_v1_<familyId>_<key>`) |
| `FCMService` / `NotificationService` | FCM token registration, push permissions |
| `SafetyAlertService` | Safety incident CRUD, local storage + sync queue |
| `SoundEventService` | Microphone amplitude monitoring, no raw audio stored |
| `PhotoPrivacyService` | Face blur before optional cloud upload |
| `DiagnosticsService` | Live system health check (Firebase, AI, App Check, MediaPipe) |

## Firebase integration

All Firebase services are lazily initialised through getter functions in `config/firebase.ts`. Getters return `null` if the project is not configured (env vars missing), which lets the app run in demo/offline mode without crashing.

| Firebase service | Use |
|---|---|
| **Authentication** | Google OAuth, email/password, anonymous demo |
| **Firestore** | Family data: child profiles, care events, routines, incidents, members; persistent multi-tab cache enabled |
| **Firebase AI Logic** (`firebase/ai`) | Hybrid on-device + cloud inference via `GoogleAIBackend` |
| **Cloud Storage** | Optional incident photo upload (consent required) |
| **Cloud Functions** | Safety incident push notifications; Wispr Flow token minting |
| **App Check** | reCAPTCHA Enterprise or v3; debug token for localhost |
| **Remote Config** | `hybrid_ai_default_mode`, `safety_alert_cooldown_ms`, `max_incident_retention_days` |
| **FCM** | Push notifications for WARNING/URGENT incidents |

Emulator support is toggled by `VITE_USE_FIREBASE_EMULATORS=true`.

## Data flow: care event from voice to Firestore

```
User speaks → SpeechInputService (browser/Wispr)
  → transcript string
  → HybridAIService.extractCareEvents()
      → Firebase AI (PREFER_ON_DEVICE) → structured JSON
      → fallback: deterministicParseTranscript()
  → user reviews extracted records in SpeakAndCarePage
  → useAppStore.addCareEvent()
      → CareTimelineService.addEvent() → localStorage
      → SyncService.enqueue() → localStorage queue
  → SyncService.flush() → Firestore (if online, non-demo, non-private)
```

## Data flow: Guardian monitoring

```
Camera feed → HTMLVideoElement
  → ObjectDetectionService.detectVideoFrame() (MediaPipe, GPU delegate)
  → HazardDetectionService.evaluateDetections()
      → zone intersection tests (ray-casting)
      → hazard capability registry lookup
  → SafetyAlertService.createIncident() → localStorage
  → TextToSpeechService.speak() (priority 100 for URGENT)
  → SyncService.enqueue() → Firestore
  → Cloud Function → FCM push to family members
```

## Offline / sync strategy

The app is local-first. All writes go to `localStorage` immediately. `SyncService` maintains an outbox queue. `flush()` is called on sign-in, after each write action, and on `window.online`. Each queue item tracks revision to handle in-flight updates. Private records (`isPrivate: true`) and demo-family records are never enqueued.

Firestore uses `persistentLocalCache` with `persistentMultipleTabManager` for offline reads.

## Cloud Functions

Two functions in `functions/src/index.ts`:

- **`notifyFamilyOnSafetyIncident`** — Firestore trigger on `families/{familyId}/safetyIncidents/{incidentId}`. Sends FCM multicast to all active family members with a registered token when `alertLevel` is `WARNING` or `URGENT`.
- **`getWisprClientToken`** — HTTPS callable. Mints a short-lived Wispr Flow client token server-side so the API key is never exposed to the browser.

## Firestore security rules

Role-based rules at `firestore.rules`. Four roles: `owner`, `parent`, `authorized_caregiver`, `read_only_caregiver`. All writes to `careEvents`, `routines`, `safetyIncidents`, `monitoringSessions`, and `devices` require `canWriteCareData` (owner, parent, or authorized caregiver). Writes enforce `isPrivate == false` on care events. `auditEvents` are append-only (no update/delete). `healthJournalEntries` are never written to Firestore — they remain local by design.
