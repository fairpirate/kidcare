# KidsCare AI architecture

## Client and service layer

Ionic React 8, React 18, React Router 5, TypeScript, and Vite render the Web/Chrome app. Zustand coordinates session, family data, privacy choices, and monitoring state. Capacitor provides a native bridge foundation; this entry validates the Web application.

## Hybrid inference

`HybridAIService` calls `getAI`, `getGenerativeModel`, `initializeDeviceModel`, and `generateContent` from `firebase/ai`. Model instances are cached per inference mode. A user action starts preparation, with progress published to the interface. The SDK reports actual execution through `response.inferenceSource`; missing metadata is labeled unknown rather than guessed.

Cloud inference starts disabled. `ConsentService` migrates old default-on settings to require fresh opt-in. Requests marked private use `ONLY_ON_DEVICE`; health journal UI does not send its entries to AI at all. The configurable cloud model defaults to `gemini-3.5-flash-lite`. Rule/template fallbacks are distinguished from generative results.

## Persistence and synchronization

`LocalStorageService` separates real-family and demo records by family scope and migrates only matching legacy data. Care/profile edits save locally before entering a deduplicated sync queue. `SyncService` sends only the active real family's records and removes only the revision actually sent, retaining concurrent edits and failed writes. Private records and demo records never enter the queue.

`FamilyDataService` subscribes to Firestore child profiles, care events, safety metadata, and members. Pending local edits take precedence over remote snapshots. Incident images remain local when metadata is synchronized. Private health journals and routine state remain browser-local.

## Security and services

Firebase Authentication restores real sessions. Firestore rules scope family access by active membership, restrict management by role, prevent self-enrollment into someone else's family, and reject private care-record uploads. Storage rules restrict image types/sizes and write roles. App Check uses a production reCAPTCHA provider, with per-browser debug mode limited to development.

MediaPipe EfficientDet Lite runs local object detection. Guardian combines supported detections with caregiver-drawn polygon zones; two-dimensional proximity is an estimate. Monitoring stops camera tracks/timers and marks cloud sessions ended. Photo inspection validates JPEG/PNG inputs and labels inference sources.

Browser speech recognition requires separate external-transcription consent. External Wispr Flow dictation can fill editable fields. The optional official API adapter/backend token function exists but is not connected to the visible recording action. Text-to-speech uses a priority queue with quiet hours and microphone feedback prevention.

Cloud Functions provide optional family push notifications and Wispr token minting. Family invitation emails/redemption and automatic cloud incident-photo upload are not implemented in the Web prototype.
