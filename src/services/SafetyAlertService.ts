import { doc, setDoc } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { getFirebaseDb, getFirebaseStorage } from '../config/firebase';
import type { AlertLevel, IncidentStatus, SafetyIncident } from '../types/domain';
import { localStorageService } from './LocalStorageService';
import { textToSpeechService } from './TextToSpeechService';
import { SPEECH_PRIORITY } from './AudioPriorityQueue';
import { notificationService } from './NotificationService';
import { syncService } from './SyncService';

const INCIDENTS_KEY = 'safety_incidents';

export class SafetyAlertService {
  private lastAlertByCategory = new Map<string, number>();
  private defaultCooldownMs = 15000;

  getIncidents(): SafetyIncident[] {
    return localStorageService.get<SafetyIncident[]>(INCIDENTS_KEY, []);
  }

  saveIncidentsLocally(incidents: SafetyIncident[]): void {
    localStorageService.set(INCIDENTS_KEY, incidents);
  }

  async triggerAlert(
    incidentInput: Omit<SafetyIncident, 'id' | 'status' | 'detectedAt'>,
    options?: { cooldownMs?: number; speakAlert?: boolean }
  ): Promise<{ created: boolean; incident?: SafetyIncident }> {
    const now = Date.now();
    const cooldown = options?.cooldownMs ?? this.defaultCooldownMs;
    const dedupKey = `${incidentInput.childId}:${incidentInput.category}`;
    const last = this.lastAlertByCategory.get(dedupKey);

    if (last && now - last < cooldown) {
      return { created: false };
    }
    this.lastAlertByCategory.set(dedupKey, now);

    const incident: SafetyIncident = {
      ...incidentInput,
      id: `inc_${now}_${Math.random().toString(36).slice(2, 6)}`,
      detectedAt: new Date(now).toISOString(),
      status: 'open',
    };

    const updated = [incident, ...this.getIncidents()].slice(0, 100);
    this.saveIncidentsLocally(updated);

    if (options?.speakAlert !== false) {
      const priority = this.mapAlertLevelToSpeechPriority(incident.alertLevel);
      const speechText =
        incident.alertLevel === 'URGENT'
          ? `Attention. A possible ${incident.category.replace(/_/g, ' ')} has been detected near your child. Please check immediately.`
          : incident.explanation;
      textToSpeechService.speak(speechText, priority, {
        dedupKey,
        cooldownMs: cooldown,
      });
    }

    if (incident.alertLevel === 'WARNING' || incident.alertLevel === 'URGENT') {
      void notificationService.sendLocalNotification(
        `KidsCare ${incident.alertLevel}: ${incident.category.replace(/_/g, ' ')}`,
        incident.suggestedInspection
      );
    }

    // Sync metadata (never auto-upload localImageDataUrl without consent)
    const { localImageDataUrl: _local, annotatedImageDataUrl: _ann, ...syncable } = incident;
    const collectionPath = `families/${incident.familyId}/safetyIncidents`;
    const db = getFirebaseDb();
    if (db && typeof navigator !== 'undefined' && navigator.onLine) {
      await setDoc(doc(db, collectionPath, incident.id), syncable, { merge: true }).catch(() => {
        syncService.enqueue(collectionPath, incident.id, syncable as unknown as Record<string, unknown>);
      });
    } else if (db) {
      syncService.enqueue(collectionPath, incident.id, syncable as unknown as Record<string, unknown>);
    }

    return { created: true, incident };
  }

  updateIncidentStatus(
    incidentId: string,
    status: IncidentStatus,
    actorName = 'Parent'
  ): SafetyIncident[] {
    const now = new Date().toISOString();
    const updated = this.getIncidents().map((inc) => {
      if (inc.id !== incidentId) return inc;
      return {
        ...inc,
        status,
        acknowledgedBy: status === 'acknowledged' ? actorName : inc.acknowledgedBy,
        acknowledgedAt: status === 'acknowledged' ? now : inc.acknowledgedAt,
        resolvedAt: status === 'resolved' || status === 'false_positive' || status === 'dismissed' ? now : inc.resolvedAt,
      };
    });
    this.saveIncidentsLocally(updated);
    return updated;
  }

  private mapAlertLevelToSpeechPriority(level: AlertLevel) {
    switch (level) {
      case 'URGENT':
        return SPEECH_PRIORITY.CRITICAL_SAFETY;
      case 'WARNING':
      case 'NOTICE':
        return SPEECH_PRIORITY.SAFETY_OBSERVATION;
      default:
        return SPEECH_PRIORITY.GENERAL_SUMMARY;
    }
  }
}

export const safetyAlertService = new SafetyAlertService();
