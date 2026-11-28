import type { ConsentState } from '../types/domain';
import { localStorageService } from './LocalStorageService';

const CONSENT_KEY = 'consent_state';

export const DEFAULT_CONSENT_STATE: ConsentState = {
  externalVoiceTranscription: false,
  cloudAiFallback: false,
  cloudAiConsentVersion: 1,
  cameraMonitoring: false,
  incidentPhotoCapture: true,
  incidentPhotoCloudUpload: false, // Never upload incident photos by default
  soundEventMonitoring: false,
  pushNotifications: false,
  updatedAt: new Date().toISOString(),
};

export class ConsentService {
  getConsent(): ConsentState {
    const saved = localStorageService.get<ConsentState>(CONSENT_KEY, DEFAULT_CONSENT_STATE);
    // Older versions enabled cloud by default. Require a new explicit choice.
    if (saved.cloudAiFallback && saved.cloudAiConsentVersion !== 1) {
      const migrated = { ...saved, cloudAiFallback: false, cloudAiConsentVersion: 1 };
      localStorageService.set(CONSENT_KEY, migrated);
      return migrated;
    }
    return saved;
  }

  updateConsent(partial: Partial<ConsentState>): ConsentState {
    const current = this.getConsent();
    const updated: ConsentState = {
      ...current,
      ...partial,
      ...(partial.cloudAiFallback !== undefined ? { cloudAiConsentVersion: 1 } : {}),
      updatedAt: new Date().toISOString(),
    };
    localStorageService.set(CONSENT_KEY, updated);
    return updated;
  }

  hasConsent(key: keyof Omit<ConsentState, 'updatedAt'>): boolean {
    return Boolean(this.getConsent()[key]);
  }

  resetConsent(): ConsentState {
    const reset = { ...DEFAULT_CONSENT_STATE, updatedAt: new Date().toISOString() };
    localStorageService.set(CONSENT_KEY, reset);
    return reset;
  }
}

export const consentService = new ConsentService();
