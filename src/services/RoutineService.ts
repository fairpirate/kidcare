import type { RoutineItem, ChildProfile } from '../types/domain';
import { localStorageService } from './LocalStorageService';
import { childProfileService } from './ChildProfileService';
import { textToSpeechService } from './TextToSpeechService';
import { SPEECH_PRIORITY } from './AudioPriorityQueue';

const ROUTINES_KEY = 'child_routines';

export class RoutineService {
  getRoutines(child: ChildProfile): RoutineItem[] {
    const all = localStorageService.get<Record<string, RoutineItem[]>>(ROUTINES_KEY, {});
    if (all[child.id] && all[child.id].length > 0) {
      return all[child.id];
    }
    const generated = childProfileService.generateDefaultRoutine(child);
    all[child.id] = generated;
    localStorageService.set(ROUTINES_KEY, all);
    return generated;
  }

  saveRoutines(childId: string, items: RoutineItem[]): RoutineItem[] {
    const all = localStorageService.get<Record<string, RoutineItem[]>>(ROUTINES_KEY, {});
    all[childId] = items;
    localStorageService.set(ROUTINES_KEY, all);
    return items;
  }

  updateStatus(
    childId: string,
    routineId: string,
    status: RoutineItem['status']
  ): RoutineItem[] {
    const all = localStorageService.get<Record<string, RoutineItem[]>>(ROUTINES_KEY, {});
    const list = all[childId] || [];
    const updated = list.map((item) => (item.id === routineId ? { ...item, status } : item));
    all[childId] = updated;
    localStorageService.set(ROUTINES_KEY, all);

    const target = updated.find((i) => i.id === routineId);
    if (target && status === 'completed') {
      textToSpeechService.speak(
        `${target.title} has been marked completed.`,
        SPEECH_PRIORITY.ROUTINE_REMINDER,
        { dedupKey: `routine_done_${routineId}` }
      );
    }
    return updated;
  }

  moveItem(childId: string, routineId: string, direction: 'up' | 'down'): RoutineItem[] {
    const all = localStorageService.get<Record<string, RoutineItem[]>>(ROUTINES_KEY, {});
    const list = [...(all[childId] || [])];
    const idx = list.findIndex((i) => i.id === routineId);
    if (idx < 0) return list;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return list;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    all[childId] = list;
    localStorageService.set(ROUTINES_KEY, all);
    return list;
  }
}

export const routineService = new RoutineService();
