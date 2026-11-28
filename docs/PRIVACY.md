# KidsCare AI Privacy & Security Design

1. **Private Health Journals**: Stored strictly on-device (`HealthJournalService`) and routed with `InferenceMode.ONLY_ON_DEVICE` in `HybridAIService` so sensitive health notes never silently fall back to cloud AI.
2. **Incident Photos**: Saved locally by default. Cloud upload (`incidentPhotoCloudUpload`) is disabled by default and requires explicit parental consent, with optional person-region blurring (`PhotoPrivacyService`).
3. **Voice & Audio**: External voice transcription requires explicit consent. Optional sound-event monitoring (`SoundEventService`) measures local RMS amplitude spikes only and never retains raw background audio or transcribes household conversations.
4. **Access Control**: Firestore and Cloud Storage rules enforce family membership and role permissions (`owner`, `parent`, `authorized_caregiver`, `read_only_caregiver`).
5. **Account & Data Deletion**: Parents can clear local data and delete their Firebase account from Settings.
6. **Legal Review Notice**: Applicable child privacy laws (India DPDP Act, COPPA, GDPR) must be reviewed by qualified legal counsel prior to public release.
