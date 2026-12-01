# KidsCare AI — Kiroween Hackathon Submission

**Category: Frankenstein** — stitching Firebase AI Logic, MediaPipe on-device vision, Web Speech API, Wispr Flow dictation, Capacitor, and Firestore into one coherent childcare assistant.

**Bonus prizes entered: Social Blitz Prize, Blog Post**

---

## Inspiration

Caring for a child means tracking dozens of small details every day: meals, naps, routines, learning activities, and changes in the child's surroundings. Recording those details while actively caring for a child is hard, and sharing them across caregivers is harder.

We built KidsCare around a simple idea: recording care should be as easy as describing what happened out loud. We also wanted to bring everyday care and supervised safety observations into one place, with clear parental control over what stays on the device and what uses cloud AI.

Our focus is families with children aged 1–10, including caregivers who prefer English, Tamil, or Hindi.

---

## What it does

KidsCare is a voice-first childcare assistant that combines care logging, routines, insights, and a supervised safety companion.

- **Speak & Care:** Parents dictate or type a description of their child's day. Firebase Hybrid AI extracts structured care records — meals, sleep, activity, mood, appointments — which the caregiver reviews and edits before saving. Browser speech recognition and manual entry are also available. External transcription requires separate consent.
- **Guardian Monitor:** Local MediaPipe EfficientDet-Lite0 camera analysis identifies supported hazard objects and checks parent-drawn restricted zones in real time. Sound spike monitoring listens for sudden loud noise locally without recording audio. Caregivers review incidents, acknowledge warnings, and mark them resolved or false positives.
- **Photo Assistant:** Upload a room, toy, or meal photo for local object detection and optional, explicitly consented AI inspection with a parental question.
- **Daily care tools:** Child profiles with dietary preferences and allergies, flexible daily routines, allergy-filtered meal suggestions, sleep charts, private local health notes, learning activity plans, and multilingual stories in English, Tamil, and Hindi.
- **Privacy controls:** Private health journal entries never leave the device. Cloud AI fallback starts disabled and requires explicit opt-in. Incident photo cloud upload is off by default. A live diagnostics panel explains which capabilities are available on the current device.

A demo mode uses synthetic profiles so the full experience can be explored without an account or real child data.

---

## How we built it — and how Kiro helped

We built the interface with Ionic React, TypeScript, and Vite, using Zustand for state and a modular service layer for care records, profiles, routines, speech, and safety. Capacitor provides the native camera and notification foundation.

**Kiro was our primary development tool throughout.** Here is specifically how we used each feature:

### Vibe coding (chat)
We used Kiro's chat to generate large sections of the codebase through natural conversation — describing what we wanted and iterating on the output. The most significant generations were:

- The full `HybridAIService` class — describing the Firebase AI Logic SDK behaviour, the four inference modes, the privacy routing rules, and the deterministic fallback, then letting Kiro produce the implementation.
- The `SyncService` outbox pattern — explaining the local-first write strategy, deduplication by revision, and the rule that private/demo records never sync, and having Kiro generate the queue logic.
- The `HazardDetectionService` capability registry — describing the COCO-80 class limitations honestly and asking Kiro to produce the registry with explicit `supported`, `experimental`, and `unsupported` tiers.
- Firestore security rules — describing the role hierarchy (`owner > parent > authorized_caregiver > read_only_caregiver`) and access constraints, then having Kiro draft the full `firestore.rules` file.

### Fixing errors
Kiro diagnosed and fixed several real bugs during development:

- **Mobile sound monitor silence:** `AudioContext` was being created after an `await`, losing the user-gesture context on iOS Safari and Chrome for Android. Kiro identified the browser restriction, moved the `AudioContext` constructor before the first `await`, and added an explicit `ctx.resume()` for iOS Safari's suspended-by-default behaviour.
- **Navigation and session handling:** Ionic's page caching caused stale state after sign-out and demo mode transitions. Kiro traced the redirect conflicts, identified the missing router outlet key (`${uid}:${onboardingComplete}`), and fixed the demo sign-out path.
- **Sync race condition:** Concurrent edits during an in-flight Firestore write were being dropped. Kiro introduced the `revision` field on queue items and rewrote the flush logic to filter by revision rather than ID alone.

### Generating and updating documentation
Kiro generated the steering documents in `.kiro/steering/` from a full analysis of the actual codebase:

- `product-overview.md` — product scope, user roles, feature list, privacy model
- `architecture.md` — service layer, data flows, Firebase integration, sync strategy
- `tech-stack.md` — every dependency with version and role
- `coding-standards.md` — TypeScript conventions, privacy rules as non-negotiable code constraints, AI honesty requirements

These steering docs now guide every subsequent Kiro session on this project, keeping responses consistent with the actual architecture.

### What steering made possible
With steering in place, Kiro's suggestions in later sessions matched the existing patterns without being told: singleton service exports, `ONLY_ON_DEVICE` routing for private data, `AbortSignal` usage in AI requests, and the `localStorageService` wrapper instead of direct `localStorage` calls. The difference between sessions with and without steering was immediate.

---

## The Frankenstein stack

This is genuinely a chimera of technologies that don't normally appear together:

| Component | Technology |
|---|---|
| On-device generative AI | Firebase AI Logic — Gemini Nano via Chrome Prompt API |
| Cloud generative AI | Firebase AI Logic — Gemini 3.5 Flash Lite |
| Local computer vision | MediaPipe EfficientDet-Lite0 (COCO-80, GPU delegate) |
| Speech input | Web Speech API + Wispr Flow external dictation |
| Speech output | Web Speech Synthesis with priority queue |
| Native bridge | Capacitor (camera, local notifications) |
| Backend | Firebase Auth, Firestore, Storage, Functions, App Check, FCM |
| UI shell | Ionic React (mobile-first component library on a web app) |

Making these work together required solving real integration problems: the `AudioContext` gesture constraint on mobile, the Firebase AI Logic SDK's initialization/caching lifecycle, MediaPipe's WASM loading and GPU delegate fallback, and the offline-first sync queue operating alongside live Firestore listeners.

---

## Challenges

**AI availability without misleading the user.** Different browsers, devices, and consent states produce very different capability sets. We needed explicit source reporting, honest fallback labels, and a diagnostics panel rather than silent degradation.

**Object detection's real limits.** A general COCO-80 detector cannot reliably recognize every household hazard. We documented supported categories explicitly and avoided treating 2D frame proximity as physical distance. The capability registry marks choking hazards, electrical outlets, and open flames as `unsupported` — never silently missed.

**Navigation and session correctness.** Ionic's page caching, onboarding state, demo transitions, and Firebase Auth restoration interact in non-obvious ways. We traced and fixed several redirect loops and stale-cache problems, then added regression checks.

---

## Accomplishments

Voice-based care logging with editable AI-extracted records, routines, charts, and local safety observations in a working prototype accessible without an account.

We are especially proud of privacy being a code constraint, not a setting: private journals have `localOnly: true` enforced in the type system, cloud consent is off by default with a migration that resets any previously enabled state, and the sync service skips private and demo records at the queue level.

The project includes automated tests for hybrid SDK behaviour, consent routing, family data isolation, sync races, and navigation flows, plus Firestore emulator security rule checks and browser smoke tests.

---

## What we learned

An AI feature needs a review step, a useful fallback, and an honest explanation of its limits. Caregivers should be able to correct extracted records before saving and understand when a result came from local rules versus generative AI.

Navigation and session handling deserve as much attention as model integration. Privacy decisions need to shape storage, inference, and synchronization from the beginning — retrofitting them is much harder.

Kiro's steering system changed how we think about documentation: steering docs are not just reference material, they actively constrain future AI-assisted development to stay consistent with existing decisions.

---

## What's next for KidsCare

Test the prototype with real parents and caregivers, improve accessibility and multilingual input, and expand device validation beyond desktop Chrome.

Strengthen offline synchronization and caregiver handoffs, improve detection accuracy under varied lighting, and make unsupported situations clearer in the interface. Implement caregiver invitation redemption and validate the Wispr Flow official API path end-to-end.

Before broader release: security audit of Firestore rules and consent flows, data retention review, and feature refinement based on observed caregiver needs.

---

## Bonus Prize Requirements

### Social Blitz Prize

Share this post on X/Twitter, LinkedIn, or Instagram during the submission period and tag **@KiroHQ** and **#Kiroween**:

> Built KidsCare AI for #Kiroween — a voice-first childcare assistant that stitches Firebase Hybrid AI, MediaPipe on-device vision, Web Speech, and Capacitor into one app. Used @KiroHQ steering docs and vibe coding to generate the architecture, fix bugs, and keep the codebase consistent. 👶🎃 #builtwithkiro [YOUR_APP_URL]

### Blog Post

Suggested title: **"How I built a privacy-first childcare AI app with Kiro — and what I learned about steering docs"**

Suggested outline:
1. The problem — why care logging for children needs voice-first input and clear privacy boundaries
2. The Frankenstein stack — why these technologies don't normally coexist and what it took to integrate them
3. How Kiro steering docs changed the development workflow — before vs after
4. A concrete bug Kiro fixed: the mobile `AudioContext` gesture constraint on iOS Safari
5. What spec-driven and vibe coding approaches felt like in practice
6. What's next for KidsCare

Publish on Dev.to, Hashnode, Medium, or your personal blog. Submit the URL in the Devpost bonus field.
