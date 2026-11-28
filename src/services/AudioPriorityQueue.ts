import type { SpeechPriority, SupportedLanguage } from '../types/domain';

export interface QueuedSpeechItem {
  id: string;
  text: string;
  language: SupportedLanguage;
  priority: SpeechPriority;
  dedupKey?: string;
  cooldownMs?: number;
  createdAt: number;
}

export const SPEECH_PRIORITY = {
  CRITICAL_SAFETY: 100 as SpeechPriority,
  MONITORING_FAILURE: 90 as SpeechPriority,
  SAFETY_OBSERVATION: 75 as SpeechPriority,
  ROUTINE_REMINDER: 55 as SpeechPriority,
  CONVERSATIONAL: 40 as SpeechPriority,
  GENERAL_SUMMARY: 20 as SpeechPriority,
};

export class AudioPriorityQueue {
  private queue: QueuedSpeechItem[] = [];
  private lastSpokenAt = new Map<string, number>();

  enqueue(item: Omit<QueuedSpeechItem, 'id' | 'createdAt'>): {
    accepted: boolean;
    shouldInterrupt: boolean;
    item?: QueuedSpeechItem;
  } {
    const now = Date.now();
    const dedupKey = item.dedupKey || item.text.toLowerCase().trim();
    const cooldownMs = item.cooldownMs ?? 12000;
    const prev = this.lastSpokenAt.get(dedupKey);

    if (prev && now - prev < cooldownMs) {
      return { accepted: false, shouldInterrupt: false };
    }

    const queued: QueuedSpeechItem = {
      ...item,
      id: `tts_${now}_${Math.random().toString(36).slice(2, 6)}`,
      dedupKey,
      createdAt: now,
    };

    this.lastSpokenAt.set(dedupKey, now);
    this.queue.push(queued);
    this.queue.sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);

    return {
      accepted: true,
      shouldInterrupt: queued.priority >= SPEECH_PRIORITY.MONITORING_FAILURE,
      item: queued,
    };
  }

  dequeue(): QueuedSpeechItem | undefined {
    return this.queue.shift();
  }

  peek(): QueuedSpeechItem | undefined {
    return this.queue[0];
  }

  size(): number {
    return this.queue.length;
  }

  clear(): void {
    this.queue = [];
  }
}
