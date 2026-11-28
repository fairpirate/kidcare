import type { ConsentState } from '../types/domain';
import { localStorageService } from './LocalStorageService';

const CONSENT_KEY = 'consent_state';

export const DEFAULT_CONSENT_STATE: ConsentState = {
  externalVoiceTranscription: false,
  cloudAiFallback: true,
  cameraMonitoring: false,
  incidentPhotoCapture: true,
  incidentPhotoCloudUpload: false, // Never upload incident photos by default
  soundEventMonitoring: false,
  pushNotifications: false,
  updatedAt: new Date().toISOString(),
};

export class ConsentService {
  getConsent(): ConsentState {
    return localStorageService.get<ConsentState>(CONSENT_KEY, DEFAULT_CONSENT_STATE);
  }

  updateConsent(partial: Partial<ConsentState>): ConsentState {
    const current = this.getConsent();
    const updated: ConsentState = {
      ...current,
      ...partial,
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
