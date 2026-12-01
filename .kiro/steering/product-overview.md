# KidsCare AI — Product Overview

## What it is

KidsCare AI is a web application for parents and caregivers of children aged 1–10. It combines care logging, routine management, local safety monitoring, and AI-assisted insights into a single mobile-friendly interface. The tagline: **Intelligent care. Safer surroundings. Happier childhood.**

The app targets desktop Chrome for the full hybrid AI experience. Capacitor provides a native shell foundation; native Android/iOS hybrid inference is not production-tested.

## Users

- **Owners / Parents** — full read/write access including profile management, caregiver invitations, and consent decisions.
- **Authorized caregivers** — can log care events and interact with safety tools.
- **Read-only caregivers** — view-only access to care data.

Children aged 1–10 are profiled with four age groups (`1-2`, `3-5`, `6-8`, `9-10`). Each profile captures dietary preferences, allergies, sleep schedule, learning preferences, and per-child privacy/safety settings.

## Core features

### Speak & Care
Parents speak or type everyday care notes ("Arjun ate two idlis at 8 am, then played outside for 20 minutes"). The app extracts structured `CareEvent` records (food, water, sleep, wake_up, physical_activity, learning, hygiene, mood, appointment, reminder, safety_incident) using Firebase Hybrid AI. If AI is unavailable, a deterministic local parser runs transparently and labels its results as such.

Speech input supports three providers: Wispr Flow Official API, Wispr Flow external dictation, and browser Web Speech API. External transcription requires explicit parental consent.

### Guardian Monitor
Real-time camera feed processed locally by MediaPipe EfficientDet-Lite0 (COCO-80 classes). The app detects supported hazard categories (knives, scissors, glassware, hot appliances, etc.), evaluates objects against parent-drawn restricted and supervised zones, and fires tiered alerts (`INFORMATION`, `NOTICE`, `WARNING`, `URGENT`). It also runs amplitude-spike sound monitoring. The capability registry is explicit about unsupported categories — small objects, electrical outlets, open flames, and broken glass are listed as unsupported, never silently missed.

### Photo Assistant
Accepts JPEG/PNG photos, runs local MediaPipe detection, and optionally sends the image to Firebase Hybrid AI for a contextual inspection. Choosing a photo does not silently enable cloud upload; cloud use requires prior consent.

### Home Dashboard
Per-child summary of recent care events, open safety incidents, upcoming routine items, and learning activity suggestions. Shows live system diagnostics (Firebase, AI, App Check status).

### Routine
Scheduled daily activities per child with reminder support via Capacitor Local Notifications.

### Insights
Care timeline charts (food, sleep, activity counts) using Recharts.

### Settings Hub
Privacy consent controls, voice settings (TTS, quiet hours), family member management, caregiver invitations, AI mode selection, diagnostics, and account management.

## Privacy model

Privacy is a first-class product constraint, not a feature. Key rules baked into the code:

- **Private health journal entries** (`HealthJournalEntry`) carry `localOnly: true` permanently. They never enter the sync queue and never reach Firestore.
- **Cloud AI is off by default.** `ConsentService` defaults `cloudAiFallback: false`. The user must explicitly enable it in Settings. Private journal prompts are always routed `ONLY_ON_DEVICE`.
- **Incident photo cloud upload is off by default.** `incidentPhotoCloudUpload` defaults to `false`.
- **Demo data never syncs.** The sync service skips any path starting with `families/demo-`.
- **Scoped local storage.** All family data is stored under `kidscare_ai_v1_<familyId>_<key>`, preventing cross-family data leakage on shared browsers.

## Demo mode

The app ships with synthetic profiles (`DEMO_CHILDREN`, `DEMO_CARE_EVENTS`, `DEMO_INCIDENTS`, `DEMO_FAMILY_MEMBERS`). Demo mode is fully functional for care logging, timelines, routines, and local monitoring without any Firebase configuration or real child data.

## What the app is not

KidsCare AI is an assistive prototype. It is not a replacement for adult supervision, a medical device, or an emergency response system. All safety detection output carries explicit disclaimers. The app does not diagnose injuries, skin conditions, or diseases.
