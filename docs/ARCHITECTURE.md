# KidsCare AI Architecture

## 1. Frontend & Native Bridge
- **Framework**: Ionic React 8 + React 18 + TypeScript + Vite
- **State**: Zustand store (`src/store/useAppStore.ts`) backed by modular services
- **Native**: Capacitor 7 (`capacitor.config.ts`) for camera & local notifications on Android/iOS

## 2. Service Layer (`src/services/`)
- `AuthService`, `FamilyService`, `ChildProfileService`
- `HybridAIService`: Official `firebase/ai` (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`) + deterministic local fallback
- `WisprFlowAdapter` & `SpeechInputService`: Provider-prioritized voice input
- `TextToSpeechService` & `AudioPriorityQueue`: Priority-ordered spoken output with mic feedback prevention
- `ObjectDetectionService`, `HazardDetectionService`, `PhotoPrivacyService`, `PhotoAnalysisService`
- `SafetyAlertService`, `NotificationService`, `SoundEventService`
- `CareTimelineService`, `RoutineService`, `NutritionService`, `SleepService`, `HealthJournalService`, `LearningService`, `SyncService`, `DiagnosticsService`

## 3. Firebase Backend
- `firestore.rules` & `storage.rules`: Family-scoped role-based access control
- `firestore.indexes.json`: Composite indexes for `careEvents`, `safetyIncidents`, `routines`, `auditEvents`
- `functions/src/index.ts`: FCM safety incident notifications & server-side Wispr Flow short-lived token minting
