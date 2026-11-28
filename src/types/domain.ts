export type SupportedLanguage = 'en' | 'ta' | 'hi';

export type FamilyRole = 'owner' | 'parent' | 'authorized_caregiver' | 'read_only_caregiver';

export type AgeGroup = '1-2' | '3-5' | '6-8' | '9-10';

export type CareEventCategory =
  | 'food'
  | 'water'
  | 'sleep'
  | 'wake_up'
  | 'physical_activity'
  | 'learning'
  | 'hygiene'
  | 'mood'
  | 'caregiver_observation'
  | 'appointment'
  | 'reminder'
  | 'safety_incident';

export type AlertLevel = 'INFORMATION' | 'NOTICE' | 'WARNING' | 'URGENT';

export type IncidentStatus = 'open' | 'acknowledged' | 'dismissed' | 'false_positive' | 'resolved';

export type VoiceMode = 'silent' | 'conversational' | 'proactive' | 'safety_only';

export type SpeechPriority = 100 | 90 | 75 | 55 | 40 | 20;

export type HybridInferenceMode =
  | 'ONLY_ON_DEVICE'
  | 'PREFER_ON_DEVICE'
  | 'PREFER_IN_CLOUD'
  | 'ONLY_IN_CLOUD';

export type ExecutionSource = 'on_device' | 'cloud' | 'deterministic_local' | 'unknown' | 'unavailable';

export type SpeechProviderType =
  | 'wispr_flow_api'
  | 'wispr_flow_external'
  | 'on_device_speech'
  | 'browser_speech'
  | 'manual';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  familyIds: string[];
  activeFamilyId?: string;
  preferredLanguage: SupportedLanguage;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Family {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMember {
  uid: string;
  familyId: string;
  email: string;
  displayName: string;
  role: FamilyRole;
  status: 'active' | 'invited' | 'revoked';
  invitedBy?: string;
  joinedAt: string;
}

export interface RoutineItem {
  id: string;
  childId: string;
  title: string;
  category:
    | 'wake_up'
    | 'breakfast'
    | 'hygiene'
    | 'learning'
    | 'outdoor_play'
    | 'creative_play'
    | 'lunch'
    | 'rest'
    | 'family_activity'
    | 'dinner'
    | 'bedtime';
  scheduledTime: string; // HH:mm
  durationMinutes: number;
  status: 'pending' | 'completed' | 'skipped';
  reminderEnabled: boolean;
  notes?: string;
}

export interface ChildProfile {
  id: string;
  familyId: string;
  displayName: string;
  nickname?: string;
  ageYears: number;
  dateOfBirth?: string;
  ageGroup: AgeGroup;
  photoURL?: string;
  preferredLanguage: SupportedLanguage;
  interests: string[];
  foodPreferences: {
    dietaryType: 'vegetarian' | 'non_vegetarian' | 'eggetarian';
    regionalPreference: 'tamil_nadu' | 'south_indian' | 'north_indian' | 'general';
    favorites: string[];
  };
  allergies: string[];
  sleepSchedule: {
    bedtime: string;
    wakeTime: string;
    napMinutes: number;
  };
  learningPreferences: string[];
  caregiverNotes: string;
  accessibilityPreferences: {
    highContrast: boolean;
    largeText: boolean;
    visualAlertCaptions: boolean;
  };
  safetyPreferences: {
    cameraMonitoringEnabled: boolean;
    photoCaptureOnHazard: boolean;
    cloudIncidentUploadConsented: boolean;
    faceBlurBeforeUpload: boolean;
    retentionDays: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CareEvent {
  id: string;
  familyId: string;
  childId: string;
  category: CareEventCategory;
  title: string;
  description: string;
  quantity?: string;
  durationMinutes?: number;
  occurredAt: string;
  createdByUid: string;
  createdByName: string;
  source: 'voice_wispr' | 'voice_browser' | 'manual' | 'ai_extracted' | 'system';
  isPrivate: boolean; // Sensitive health/journal records stay local by default
  syncedToCloud: boolean;
  metadata?: Record<string, string | number | boolean>;
}

export interface HealthJournalEntry {
  id: string;
  childId: string;
  entryType: 'symptom' | 'temperature' | 'appointment' | 'vaccination' | 'medication' | 'observation' | 'doctor_question';
  title: string;
  notes: string;
  temperatureCelsius?: number;
  recordedAt: string;
  localOnly: true; // Always local by default for child privacy
}

export interface CameraPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface CameraZone {
  id: string;
  name: string;
  type: 'supervised_play' | 'restricted';
  points: CameraPoint[];
}

export interface BoundingBox {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  width: number; // Normalized 0..1
  height: number; // Normalized 0..1
}

export interface DetectedObject {
  trackingId: string;
  label: string;
  confidence: number;
  box: BoundingBox;
  inRestrictedZone: boolean;
  nearSupervisedArea: boolean;
  visualProximityNote: string;
}

export interface HazardCapability {
  category: string;
  cocoLabels: string[];
  supportLevel: 'supported' | 'experimental' | 'unsupported';
  minConfidence: number;
  defaultAlertLevel: AlertLevel;
  limitations: string;
}

export interface SafetyIncident {
  id: string;
  familyId: string;
  childId: string;
  category: string;
  alertLevel: AlertLevel;
  confidence?: number;
  cameraLabel: string;
  roomLabel: string;
  detectionSource: 'mediapipe_efficientdet_local' | 'photo_assistant_ai' | 'sound_local' | 'manual';
  explanation: string;
  suggestedInspection: string;
  detectedAt: string;
  status: IncidentStatus;
  localImageDataUrl?: string;
  annotatedImageDataUrl?: string;
  cloudImageUrl?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export interface MonitoringSession {
  id: string;
  familyId: string;
  childId: string;
  deviceId: string;
  deviceLabel: string;
  role: 'camera_device' | 'parent_viewer';
  status: 'active' | 'paused' | 'degraded' | 'stopped' | 'error';
  cameraLabel: string;
  batterySavingMode: boolean;
  fps: number;
  avgInferenceMs: number;
  startedAt: string;
  lastHeartbeatAt: string;
  failureReason?: string;
  incidentCount?: number;
}

export interface VoiceSettings {
  spokenResponsesEnabled: boolean;
  safetyAnnouncementsEnabled: boolean;
  routineAnnouncementsEnabled: boolean;
  monitoringStatusAnnouncementsEnabled: boolean;
  caregiverSummariesEnabled: boolean;
  voiceMode: VoiceMode;
  language: SupportedLanguage;
  voiceURI?: string;
  rate: number;
  pitch: number;
  volume: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:mm
  quietHoursEnd: string; // HH:mm
  criticalAlertOverride: boolean;
}

export interface ConsentState {
  externalVoiceTranscription: boolean;
  cloudAiFallback: boolean;
  cloudAiConsentVersion?: number;
  cameraMonitoring: boolean;
  incidentPhotoCapture: boolean;
  incidentPhotoCloudUpload: boolean;
  soundEventMonitoring: boolean;
  pushNotifications: boolean;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  familyId: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId?: string;
  timestamp: string;
}

export interface StoryItem {
  id: string;
  childId: string;
  title: string;
  theme: string;
  language: SupportedLanguage;
  content: string;
  createdAt: string;
  source: ExecutionSource;
}

export interface LearningActivity {
  id: string;
  ageGroup: AgeGroup;
  category: string;
  title: string;
  description: string;
  durationMinutes: number;
  screenFree: boolean;
  materials: string[];
}
