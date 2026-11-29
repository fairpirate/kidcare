import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type Part,
} from 'firebase/ai';
import { getFirebaseApp, isFirebaseConfigured } from '../config/firebase';
import type {
  ExecutionSource,
  HybridInferenceMode,
  CareEventCategory,
  SupportedLanguage,
} from '../types/domain';
import { consentService } from './ConsentService';

export interface HybridAIRequest {
  prompt: string;
  mode?: HybridInferenceMode;
  isPrivateJournal?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  imageBase64?: string;
  imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface HybridAIResponse {
  text: string;
  source: ExecutionSource;
  latencyMs: number;
  error?: string;
  mode?: HybridInferenceMode;
}

export interface ExtractedCareRecord {
  category: CareEventCategory;
  title: string;
  description: string;
  quantity?: string;
  durationMinutes?: number;
  timeMentioned?: string;
}

export interface DeviceAICapabilities {
  browserPromptApiAvailable: boolean;
  firebaseConfigured: boolean;
  networkOnline: boolean;
  cloudFallbackConsented: boolean;
  deviceModel: DeviceModelState;
  cloudModel: string;
}

const MODE_MAP: Record<HybridInferenceMode, InferenceMode> = {
  ONLY_ON_DEVICE: InferenceMode.ONLY_ON_DEVICE,
  PREFER_ON_DEVICE: InferenceMode.PREFER_ON_DEVICE,
  PREFER_IN_CLOUD: InferenceMode.PREFER_IN_CLOUD,
  ONLY_IN_CLOUD: InferenceMode.ONLY_IN_CLOUD,
};

export type DeviceModelState = {
  status: 'idle' | 'downloading' | 'ready' | 'unavailable' | 'error';
  progress: number;
  message: string;
};

export const CLOUD_MODEL = import.meta.env.VITE_FIREBASE_AI_MODEL || 'gemini-3.5-flash-lite';
export const AI_REQUEST_TIMEOUT_MS = 60000;

async function withCancellation<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  let abort: () => void = () => {};
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => {
      abort = () => reject(new Error('AI request timed out or was cancelled.'));
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) abort();
    })]);
  } finally { signal.removeEventListener('abort', abort); }
}

export class HybridAIService {
  private models = new Map<HybridInferenceMode, GenerativeModel>();
  private initializations = new Map<GenerativeModel, Promise<void>>();
  private listeners = new Set<(state: DeviceModelState) => void>();
  private deviceState: DeviceModelState = {
    status: 'idle', progress: 0, message: 'Enable on-device AI to prepare the local model.',
  };

  getDeviceState(): DeviceModelState { return this.deviceState; }

  subscribeDeviceState(listener: (state: DeviceModelState) => void): () => void {
    this.listeners.add(listener);
    listener(this.deviceState);
    return () => { this.listeners.delete(listener); };
  }

  private updateDeviceState(state: DeviceModelState): void {
    this.deviceState = state;
    this.listeners.forEach((listener) => listener(state));
  }

  private getModel(mode: HybridInferenceMode): GenerativeModel {
    const existing = this.models.get(mode);
    if (existing) return existing;
    const app = getFirebaseApp();
    if (!app) throw new Error('Firebase AI is not configured. Local rule-based features remain available.');
    const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
      mode: MODE_MAP[mode], inCloudParams: { model: CLOUD_MODEL },
    });
    this.models.set(mode, model);
    return model;
  }

  private initializeModel(model: GenerativeModel): Promise<void> {
    const existing = this.initializations.get(model);
    if (existing) return existing;
    this.updateDeviceState({ status: 'downloading', progress: 0, message: 'Preparing the on-device model. The first download can take several minutes.' });
    const task = model.initializeDeviceModel((progress) => {
      this.updateDeviceState({ status: 'downloading', progress: Math.max(0, Math.min(1, progress)), message: 'Downloading the on-device model…' });
    }).then(() => {
      this.updateDeviceState({ status: 'ready', progress: 1, message: 'On-device AI is ready.' });
    }).catch((error: unknown) => {
      this.initializations.delete(model);
      const message = error instanceof Error ? error.message : 'On-device model initialization failed.';
      this.updateDeviceState({ status: 'error', progress: 0, message });
      throw error;
    });
    this.initializations.set(model, task);
    return task;
  }

  // Called directly by a user action; model downloads must not start during render.
  async prepareDeviceModel(mode?: HybridInferenceMode): Promise<void> {
    const effectiveMode = this.resolveEffectiveMode({ prompt: '', mode }).mode;
    const capabilities = await this.detectCapabilities();
    if (!capabilities.browserPromptApiAvailable) {
      const message = 'On-device AI is unavailable in this browser. Use supported desktop Chrome with the Prompt API enabled, or allow cloud AI.';
      this.updateDeviceState({ status: 'unavailable', progress: 0, message });
      throw new Error(message);
    }
    await this.initializeModel(this.getModel(effectiveMode));
  }

  async detectCapabilities(): Promise<DeviceAICapabilities> {
    const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
    const hasLanguageModel =
      Boolean(win.LanguageModel) ||
      Boolean((win.ai as Record<string, unknown> | undefined)?.languageModel);

    return {
      browserPromptApiAvailable: hasLanguageModel,
      firebaseConfigured: isFirebaseConfigured(),
      networkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      cloudFallbackConsented: consentService.hasConsent('cloudAiFallback'),
      deviceModel: this.deviceState,
      cloudModel: CLOUD_MODEL,
    };
  }

  resolveEffectiveMode(request: HybridAIRequest): {
    mode: HybridInferenceMode;
    blockedReason?: string;
  } {
    // Privacy rule: Private journals NEVER silently fall back to cloud AI
    if (request.isPrivateJournal) {
      return { mode: 'ONLY_ON_DEVICE' };
    }

    const requested = request.mode || 'PREFER_ON_DEVICE';
    const cloudConsented = consentService.hasConsent('cloudAiFallback');

    if ((requested === 'ONLY_IN_CLOUD' || requested === 'PREFER_IN_CLOUD') && !cloudConsented) {
      if (requested === 'ONLY_IN_CLOUD') {
        return {
          mode: 'ONLY_ON_DEVICE',
          blockedReason: 'Cloud AI requires explicit parental consent in Privacy Settings.',
        };
      }
      return { mode: 'ONLY_ON_DEVICE' };
    }

    if (requested === 'PREFER_ON_DEVICE' && !cloudConsented) {
      return { mode: 'ONLY_ON_DEVICE' };
    }

    return { mode: requested };
  }

  async generateText(request: HybridAIRequest): Promise<HybridAIResponse> {
    const start = performance.now();
    const { mode, blockedReason } = this.resolveEffectiveMode(request);

    if (blockedReason) {
      return {
        text: '',
        source: 'unavailable',
        latencyMs: Math.round(performance.now() - start),
        error: blockedReason,
      };
    }

    const app = getFirebaseApp();
    if (!app) {
      return {
        text: '',
        source: 'unavailable',
        latencyMs: Math.round(performance.now() - start),
        error: 'Firebase AI Logic is not configured in this environment. Running local deterministic fallback where supported.',
      };
    }

    if (mode === 'ONLY_IN_CLOUD' && typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        text: '',
        source: 'unavailable',
        latencyMs: Math.round(performance.now() - start),
        error: 'Device is offline and ONLY_IN_CLOUD mode was requested.',
      };
    }

    if (request.signal?.aborted) {
      return { text: '', source: 'unavailable', latencyMs: 0, mode, error: 'Request cancelled.' };
    }
    const timeoutMs = request.timeoutMs ?? AI_REQUEST_TIMEOUT_MS;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    request.signal?.addEventListener('abort', cancel, { once: true });
    let timedOut = false;
    const timeoutId = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);

    try {
      const model = this.getModel(mode);
      const hasPromptApi = (await this.detectCapabilities()).browserPromptApiAvailable;
      if (mode !== 'ONLY_IN_CLOUD' && hasPromptApi) {
        const alreadyDownloaded = this.deviceState.status === 'ready';
        const ready = this.initializeModel(model);
        if (mode === 'ONLY_ON_DEVICE') {
          // Preparation has its own UI; inference must not hang on a long download.
          await withCancellation(ready, controller.signal);
        } else if (alreadyDownloaded) {
          // A change of inference mode creates a new session, not a new model download.
          // Finish that session before generation so an available device is actually preferred.
          await withCancellation(ready.catch(() => undefined), controller.signal);
        } else {
          // The SDK can use cloud fallback while the first local download completes.
          void ready.catch(() => undefined);
        }
      } else if (mode === 'ONLY_ON_DEVICE') {
        throw new Error('On-device AI is unavailable. Enable the Prompt API in supported desktop Chrome, or allow cloud AI in Settings.');
      }

      const contentParts: Array<string | Part> = [request.prompt];
      if (request.imageBase64 && request.imageMimeType) {
        contentParts.push({
          type: 'inlineData', inlineData: { data: request.imageBase64, mimeType: request.imageMimeType },
        });
      }

      const result = await withCancellation(model.generateContent(contentParts, { timeout: timeoutMs, signal: controller.signal }), controller.signal);
      if (controller.signal.aborted) throw new Error('AI request timed out or was cancelled.');
      const rawSource = result.response.inferenceSource;
      const source: ExecutionSource = rawSource === InferenceSource.ON_DEVICE ? 'on_device'
        : rawSource === InferenceSource.IN_CLOUD ? 'cloud' : 'unknown';
      // Do not present a mode preference as proof of where inference ran.
      return { text: result.response.text(), source, mode, latencyMs: Math.round(performance.now() - start) };
    } catch (err) {
      return {
        text: '', source: 'unavailable', mode, latencyMs: Math.round(performance.now() - start),
        error: controller.signal.aborted ? timedOut
          ? this.deviceState.status === 'downloading' && mode === 'ONLY_ON_DEVICE'
            ? 'The on-device model is still being prepared. Wait for its download to finish, or allow cloud AI above and try again.'
            : `AI request timed out after ${Math.round(timeoutMs / 1000)} seconds. Check your connection and try again.`
          : 'AI request cancelled.'
          : err instanceof Error ? err.message : 'Hybrid AI inference failed.',
      };
    } finally {
      clearTimeout(timeoutId);
      request.signal?.removeEventListener('abort', cancel);
    }
  }

  /**
   * Extracts structured childcare events from natural-language parent transcripts.
   * Uses Firebase Hybrid AI when available; falls back to transparent deterministic local parsing
   * without inventing missing quantities or timestamps.
   */
  async extractCareEvents(
    transcript: string,
    childName: string,
    language: SupportedLanguage = 'en',
    signal?: AbortSignal
  ): Promise<{
    records: ExtractedCareRecord[];
    summaryResponse: string;
    source: ExecutionSource;
    latencyMs: number;
    fallbackReason?: string;
  }> {
    const cleanTranscript = transcript.trim();
    if (!cleanTranscript) {
      return {
        records: [],
        summaryResponse: 'No transcript provided.',
        source: 'deterministic_local',
        latencyMs: 0,
      };
    }

    const prompt = [
      'You are a careful childcare assistant. Extract structured care events from the parent note below.',
      'Return ONLY valid JSON: { "records": [{ "category": "...", "title": "...", "description": "...", "quantity": "...", "durationMinutes": number, "timeMentioned": "..." }], "summaryResponse": "..." }',
      'Allowed categories: food, water, sleep, wake_up, physical_activity, learning, hygiene, mood, caregiver_observation, appointment, reminder, safety_incident.',
      'STRICT RULE: Never invent missing quantities, timestamps, or medical claims.',
      `Child name: ${childName}. Language for summaryResponse: ${language}.`,
      `Parent note: """${cleanTranscript}"""`,
    ].join('\n');

    const aiResult = await this.generateText({
      prompt,
      mode: 'PREFER_ON_DEVICE',
      signal,
    });

    if (aiResult.text && aiResult.source !== 'unavailable') {
      const parsed = this.tryParseStructuredEvents(aiResult.text);
      if (parsed && parsed.records.length > 0) {
        return {
          records: parsed.records,
          summaryResponse: parsed.summaryResponse || `Prepared ${parsed.records.length} care records for ${childName}.`,
          source: aiResult.source,
          latencyMs: aiResult.latencyMs,
        };
      }
    }

    signal?.throwIfAborted();
    // Honest deterministic local parser when Firebase AI / Gemini Nano is unavailable
    const start = performance.now();
    const records = this.deterministicParseTranscript(cleanTranscript);
    const summaryResponse =
      records.length > 0
        ? `Extracted ${records.length} care ${records.length === 1 ? 'record' : 'records'} for ${childName} using local parser. Please review and confirm.`
        : `Recorded your observation for ${childName}. Please review and confirm.`;

    return {
      records:
        records.length > 0
          ? records
          : [
              {
                category: 'caregiver_observation',
                title: 'Caregiver note',
                description: cleanTranscript,
              },
            ],
      summaryResponse,
      source: 'deterministic_local',
      fallbackReason: aiResult.error || 'The AI response was not valid care-record JSON.',
      latencyMs: Math.round(performance.now() - start),
    };
  }

  private tryParseStructuredEvents(raw: string): {
    records: ExtractedCareRecord[];
    summaryResponse?: string;
  } | null {
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as {
        records?: ExtractedCareRecord[];
        summaryResponse?: string;
      };
      if (!Array.isArray(parsed.records)) return null;
      return {
        records: parsed.records.filter((r) => r &&
          ['food', 'water', 'sleep', 'wake_up', 'physical_activity', 'learning', 'hygiene', 'mood',
            'caregiver_observation', 'appointment', 'reminder', 'safety_incident'].includes(r.category) &&
          typeof r.title === 'string' && typeof r.description === 'string' &&
          (r.durationMinutes === undefined || (typeof r.durationMinutes === 'number' && r.durationMinutes >= 0)) &&
          (r.quantity === undefined || typeof r.quantity === 'string') &&
          (r.timeMentioned === undefined || typeof r.timeMentioned === 'string')),

        summaryResponse: typeof parsed.summaryResponse === 'string' ? parsed.summaryResponse : undefined,
      };
    } catch {
      return null;
    }
  }

  deterministicParseTranscript(text: string): ExtractedCareRecord[] {
    const wordToNum: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
      fifteen: 15,
      twenty: 20,
      thirty: 30,
      forty: 40,
      fortyfive: 45,
      fifty: 50,
      sixty: 60,
    };

    const clauses = text
      .split(/(?:,|\band\b|\bthen\b|\.|;)+/i)
      .map((c) => c.trim())
      .filter(Boolean);

    const records: ExtractedCareRecord[] = [];
    for (const clause of clauses) {
      const lower = clause.toLowerCase();
      const timeMatch = clause.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
      const durationMatch = clause.match(
        /\b(\d+|one|two|three|four|five|ten|fifteen|twenty|thirty|forty|fifty|sixty)\s*(?:min|mins|minute|minutes)\b/i
      );
      const durationMinutes = durationMatch
        ? Number(durationMatch[1]) || wordToNum[durationMatch[1].toLowerCase()]
        : undefined;

      if (/\b(woke|wake|got up|எழுந்த|उठी|उठा)\b/i.test(lower)) {
        records.push({
          category: 'wake_up',
          title: 'Wake-up',
          description: clause,
          timeMentioned: timeMatch?.[1],
        });
      } else if (/\b(ate|eat|breakfast|lunch|dinner|snack|idli|dosa|pongal|milk|porridge|சாப்பிட்ட|खाया)\b/i.test(lower)) {
        const qtyMatch = clause.match(
          /\b((?:\d+|one|two|three|four|five|six)\s+(?:idlis?|dosas?|cups?|bowls?|slices?|bananas?))\b/i
        );
        records.push({
          category: 'food',
          title: 'Meal / Food',
          description: clause,
          quantity: qtyMatch?.[1],
          timeMentioned: timeMatch?.[1],
        });
      } else if (/\b(water|drank|drink|hydration|தண்ணீர்|पानी)\b/i.test(lower)) {
        records.push({
          category: 'water',
          title: 'Water intake',
          description: clause,
        });
      } else if (/\b(slept|sleep|nap|napped|bedtime|தூங்க|सोया|सोई)\b/i.test(lower)) {
        records.push({
          category: 'sleep',
          title: 'Sleep / Nap',
          description: clause,
          durationMinutes,
          timeMentioned: timeMatch?.[1],
        });
      } else if (/\b(play|played|walk|ran|park|outside|cycle|விளையாட|खेला|खेली)\b/i.test(lower)) {
        records.push({
          category: 'physical_activity',
          title: 'Physical activity',
          description: clause,
          durationMinutes,
        });
      } else if (/\b(read|study|draw|puzzle|learn|story|rhymes|படித்த|पढ़ा)\b/i.test(lower)) {
        records.push({
          category: 'learning',
          title: 'Learning activity',
          description: clause,
          durationMinutes,
        });
      } else if (/\b(bath|brush|washed|hygiene|diaper)\b/i.test(lower)) {
        records.push({
          category: 'hygiene',
          title: 'Hygiene',
          description: clause,
        });
      } else if (/\b(happy|cranky|calm|sad|excited|mood|tired)\b/i.test(lower)) {
        records.push({
          category: 'mood',
          title: 'Mood observation',
          description: clause,
        });
      } else if (/\b(doctor|appointment|vaccine|clinic)\b/i.test(lower)) {
        records.push({
          category: 'appointment',
          title: 'Appointment',
          description: clause,
          timeMentioned: timeMatch?.[1],
        });
      } else if (/\b(remind|reminder)\b/i.test(lower)) {
        records.push({
          category: 'reminder',
          title: 'Reminder',
          description: clause,
          timeMentioned: timeMatch?.[1],
        });
      }
    }

    return records;
  }
}

export const hybridAIService = new HybridAIService();
