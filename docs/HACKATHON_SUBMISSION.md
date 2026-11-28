# KidsCare AI

## Inspiration

Caring for a child involves dozens of small details: meals, naps, routines, learning activities, and changes in the child's surroundings. Those details can be difficult to record and share while a parent or caregiver is busy with the child.

We built KidsCare around a simple idea: recording care should be as easy as describing what happened. We also wanted to bring everyday care and supervised safety observations into one place, with clear choices about what stays on the device and what can use cloud AI.

Our focus is families with children aged 1–10, including caregivers who prefer English, Tamil, or Hindi.

## What it does

KidsCare is a voice-first childcare assistant that brings together care logging, routines, insights, and a supervised safety companion.

- **Speak & Care:** Parents can dictate or type a description of their child's day, extract structured care records, review and edit them, and save them to a timeline. Editable fields support external Wispr Flow dictation, with browser speech recognition and manual entry also available.
- **Guardian Monitor:** Local camera analysis identifies supported objects and checks parent-drawn restricted zones. Caregivers can review incidents, acknowledge warnings, and mark them resolved or as false positives.
- **Photo Assistant:** Caregivers can upload a room, toy, or meal photo for supported local analysis and optional, consented AI analysis.
- **Daily care tools:** Child profiles, flexible routines, allergy-filtered meal suggestions, sleep charts, private health notes, learning activities, and multilingual stories support everyday care.
- **Privacy controls:** Private health journals remain local. Cloud AI fallback requires consent, and diagnostics help explain which capabilities are available.

A demo mode uses synthetic profiles and staged records so the core experience can be explored immediately. Generative features depend on configuration and device support; supported workflows offer local fallbacks. KidsCare supports responsible adult supervision and does not provide medical diagnosis or guarantee hazard detection.

## How we built it

We built the interface with Ionic React, TypeScript, and Vite, using Zustand to coordinate application state and a modular service layer for care records, profiles, routines, speech, and safety observations. Capacitor provides the foundation for native camera and notification integrations.

Firebase supplies authentication, Firestore, storage, and Cloud Functions. Family-scoped security rules define access roles, while separate local family storage and a deduplicated synchronization queue support offline workflows. We used Codex for implementation assistance and reviewed the resulting code and tests. Third-party frameworks, models, and SDKs are identified in the repository. The competition work includes the hybrid AI integration, care workflow, privacy controls, and reliability fixes described here.

Our AI service integrates Firebase AI Logic's hybrid inference modes, user-triggered device-model preparation with download progress, and source reporting from the SDK. Cloud AI starts disabled and requires explicit consent; private journals stay local. Deterministic parsing provides a fallback for supported care-log sentences when generative AI is unavailable.

MediaPipe Tasks Vision runs EfficientDet Lite object detection locally. We combine detections with two-dimensional proximity estimates and caregiver-defined zones. A speech priority queue gives safety announcements precedence over routine reminders and conversational responses.

## Challenges we ran into

One challenge was handling differences in browser, device, and AI availability without making the interface misleading. We needed explicit capability reporting and useful fallbacks when a feature could not run.

Another was working within object detection's limits. A general object detector cannot reliably recognize every household hazard, so we documented supported categories and avoided treating estimated proximity as a physical distance measurement.

Application flow also required attention. Conflicting redirects, cached Ionic pages, onboarding state, and demo actions waiting on Firebase writes caused navigation and sign-out problems. We corrected those paths and added regression checks.

## Accomplishments that we're proud of

We brought voice-based care logging, editable records, routines, insights, and local safety observations into a working prototype. The demo makes core workflows accessible without requiring a new account or Firebase credentials.

We are especially proud of making privacy choices part of the implementation: local private journals, explicit cloud consent, and visible capability information. Regional meal suggestions and English, Tamil, and Hindi options also give the product a clear starting audience.

The project includes automated checks for hybrid SDK behavior, consent, family isolation, synchronization races, and navigation. Dedicated Firestore emulator checks exercise access control, and browser smoke checks cover the core demo flows. Live model verification controls let judges check actual on-device and cloud inference without a rule-based fallback.

## What we learned

We learned that an AI feature needs a clear review step, a useful fallback, and an honest explanation of its limits. Caregivers should be able to correct extracted records before saving and understand when a result comes from local rules or generative AI.

We also learned that navigation and session handling deserve as much attention as model integration. A useful feature becomes frustrating if the user cannot reach it reliably or sign out cleanly. Privacy decisions similarly need to shape storage, inference, and synchronization from the beginning.

## What's next for KidsCare

Our next steps are to test the prototype with parents and caregivers, improve accessibility and multilingual input, and expand device validation beyond the desktop Web target.

We also want to strengthen offline synchronization and caregiver handoffs, evaluate detection accuracy under varied lighting and camera placement, and make unsupported situations clearer in the interface. Further work will expand care-log parsing and validate the configured Wispr Flow API path, while retaining external dictation and manual entry.

Before broader release, we plan to review security rules, data retention, and consent flows, and refine features based on observed caregiver needs.
