import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import type { AgeGroup, ChildProfile, RoutineItem } from '../types/domain';
import { localStorageService } from './LocalStorageService';
import { syncService } from './SyncService';

const CHILDREN_KEY = 'child_profiles';

export function computeAgeGroup(ageYears: number): AgeGroup {
  if (ageYears <= 2) return '1-2';
  if (ageYears <= 5) return '3-5';
  if (ageYears <= 8) return '6-8';
  return '9-10';
}

export class ChildProfileService {
  getChildren(): ChildProfile[] {
    return localStorageService.get<ChildProfile[]>(CHILDREN_KEY, []);
  }

  saveChildrenLocally(children: ChildProfile[]): void {
    localStorageService.set(CHILDREN_KEY, children);
  }

  async upsertChild(profileInput: Omit<ChildProfile, 'ageGroup' | 'createdAt' | 'updatedAt'> & {
    createdAt?: string;
  }): Promise<ChildProfile> {
    const now = new Date().toISOString();
    const profile: ChildProfile = {
      ...profileInput,
      ageGroup: computeAgeGroup(profileInput.ageYears),
      createdAt: profileInput.createdAt || now,
      updatedAt: now,
    };

    const existing = this.getChildren();
    const idx = existing.findIndex((c) => c.id === profile.id);
    const updated =
      idx >= 0
        ? existing.map((c) => (c.id === profile.id ? profile : c))
        : [...existing, profile];
    this.saveChildrenLocally(updated);

    const collectionPath = `families/${profile.familyId}/childProfiles`;
    const db = profile.familyId.startsWith('demo-') ? null : getFirebaseDb();
    if (db && typeof navigator !== 'undefined' && navigator.onLine) {
      await setDoc(doc(db, collectionPath, profile.id), profile, { merge: true }).catch(() => {
        syncService.enqueue(collectionPath, profile.id, profile as unknown as Record<string, unknown>);
      });
    } else if (db) {
      syncService.enqueue(collectionPath, profile.id, profile as unknown as Record<string, unknown>);
    }

    return profile;
  }

  async deleteChild(familyId: string, childId: string): Promise<ChildProfile[]> {
    const updated = this.getChildren().filter((c) => c.id !== childId);
    this.saveChildrenLocally(updated);
    const db = familyId.startsWith('demo-') ? null : getFirebaseDb();
    if (db) {
      await deleteDoc(doc(db, `families/${familyId}/childProfiles`, childId)).catch(() => undefined);
    }
    return updated;
  }

  generateDefaultRoutine(child: ChildProfile): RoutineItem[] {
    const isToddler = child.ageGroup === '1-2';
    const isPreschool = child.ageGroup === '3-5';
    return [
      {
        id: `rt_${child.id}_wake`,
        childId: child.id,
        title: 'Wake up & morning cuddle',
        category: 'wake_up',
        scheduledTime: child.sleepSchedule.wakeTime || '07:00',
        durationMinutes: 20,
        status: 'completed',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_breakfast`,
        childId: child.id,
        title: 'Nutritious breakfast',
        category: 'breakfast',
        scheduledTime: '08:00',
        durationMinutes: 30,
        status: 'completed',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_hygiene`,
        childId: child.id,
        title: 'Brush teeth & wash hands',
        category: 'hygiene',
        scheduledTime: '08:30',
        durationMinutes: 15,
        status: 'completed',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_learn`,
        childId: child.id,
        title: isToddler
          ? 'Sensory play & picture words'
          : isPreschool
          ? 'Colors, shapes & storytelling'
          : 'Reading & hands-on discovery',
        category: 'learning',
        scheduledTime: '10:00',
        durationMinutes: isToddler ? 20 : 35,
        status: 'pending',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_lunch`,
        childId: child.id,
        title: 'Balanced lunch',
        category: 'lunch',
        scheduledTime: '12:30',
        durationMinutes: 30,
        status: 'pending',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_rest`,
        childId: child.id,
        title: isToddler || isPreschool ? 'Afternoon nap / quiet rest' : 'Quiet reading rest',
        category: 'rest',
        scheduledTime: '13:30',
        durationMinutes: child.sleepSchedule.napMinutes || 60,
        status: 'pending',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_outdoor`,
        childId: child.id,
        title: 'Supervised outdoor play',
        category: 'outdoor_play',
        scheduledTime: '17:00',
        durationMinutes: 40,
        status: 'pending',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_dinner`,
        childId: child.id,
        title: 'Warm family dinner',
        category: 'dinner',
        scheduledTime: '19:30',
        durationMinutes: 30,
        status: 'pending',
        reminderEnabled: true,
      },
      {
        id: `rt_${child.id}_bed`,
        childId: child.id,
        title: 'Bedtime story & sleep',
        category: 'bedtime',
        scheduledTime: child.sleepSchedule.bedtime || '20:30',
        durationMinutes: 30,
        status: 'pending',
        reminderEnabled: true,
      },
    ];
  }
}

export const childProfileService = new ChildProfileService();
