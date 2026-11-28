# KidsCare AI — Speak, Care, Protect & Grow

**Tagline:** Intelligent care. Safer surroundings. Happier childhood.

KidsCare AI is a voice-first, privacy-respecting, hybrid-AI childcare assistant and supervised safety companion for parents and caregivers of children aged 1 to 10 years, built with **Ionic React**, **Firebase**, **Firebase AI Logic Hybrid SDK**, **MediaPipe Tasks Vision**, and **Wispr Flow** compatibility.

## Key Capabilities
- **Firebase Hybrid AI (`firebase/ai`)**: Supports `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, and `ONLY_IN_CLOUD` inference modes. Private health journals are strictly restricted to `ONLY_ON_DEVICE` and never silently fall back to cloud AI.
- **Wispr Flow Voice-First Logging (`Speak & Care`)**: Supports official Wispr Flow API (when configured via backend token minting) and external Wispr Flow dictation into editable transcript fields, alongside Browser Speech Recognition (`en-IN`, `ta-IN`, `hi-IN`) and manual input.
- **Automatic Spoken Announcements & Audio Priority Queue**: Interruptible priority queue (`CRITICAL_SAFETY > MONITORING_FAILURE > SAFETY_OBSERVATION > ROUTINE_REMINDER > CONVERSATIONAL > GENERAL_SUMMARY`) with quiet hours, critical override, duplicate suppression, and mic feedback prevention.
- **KidsCare Guardian (Local Camera Monitoring)**: Runs `@mediapipe/tasks-vision` (`efficientdet_lite0`) locally in the browser/device with adaptive frame sampling, frame quality checks (dark/obstructed), parent-drawn polygon restricted zones, object tracking, and consented incident photo capture.
- **AI Photo Assistant**: Inspects playrooms, toys, or meals locally first, then optionally runs consented Hybrid AI analysis with spoken findings.
- **Age-Adapted Care Modules (1–10 Years)**: Smart daily routines, allergy-filtered Tamil Nadu & Indian meal suggestions, sleep pattern charts, local-only private health journal, screen-free learning plans, and multilingual positive stories (English, Tamil, Hindi).
- **Offline-First & Multi-Caregiver**: LocalStorage/Firestore offline persistence, deduplicated sync queue, family roles (`owner`, `parent`, `authorized_caregiver`, `read_only_caregiver`), and strict Firestore/Storage security rules.

## Quick Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Firebase Web App credentials (or launch **Hackathon Demo Mode** directly in the app without Firebase keys).
3. Run locally:
   ```bash
   npm run dev
   ```
4. Run verification checks:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Run with Docker
- **Development mode (`http://localhost:5173`)**:
  ```bash
  docker-compose up --build
  ```
- **Production preview (`http://localhost:8080`)**:
  ```bash
  docker-compose --profile prod up --build web-prod
  ```
- **With Firebase Emulator Suite (`http://localhost:4000`)**:
  ```bash
  docker-compose --profile emulators up --build
  ```

## Deployment (Firebase)
```bash
npm run build
firebase deploy
```

## Safety Disclaimer
KidsCare AI is an assistive childcare tool, not a replacement for responsible adult supervision. AI may miss hazards, misidentify objects or produce inaccurate observations. Camera monitoring cannot guarantee a child's safety. Do not rely on this application as a medical device or emergency response system.
