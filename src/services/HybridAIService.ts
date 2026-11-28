import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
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
}

const MODE_MAP: Record<HybridInferenceMode, InferenceMode> = {
  ONLY_ON_DEVICE: InferenceMode.ONLY_ON_DEVICE,
  PREFER_ON_DEVICE: InferenceMode.PREFER_ON_DEVICE,
  PREFER_IN_CLOUD: InferenceMode.PREFER_IN_CLOUD,
  ONLY_IN_CLOUD: InferenceMode.ONLY_IN_CLOUD,
};

export class HybridAIService {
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

    const timeoutMs = request.timeoutMs ?? 20000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    if (request.signal) {
      request.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    try {
      const ai = getAI(app, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(
        ai,
        {
          mode: MODE_MAP[mode],
          inCloudParams: { model: 'gemini-2.5-flash' },
        },
        { timeout: timeoutMs }
      );

      const contentParts: Array<
        string | { type: 'inlineData'; inlineData: { data: string; mimeType: string } }
      > = [request.prompt];
      if (request.imageBase64 && request.imageMimeType) {
        contentParts.push({
          type: 'inlineData',
          inlineData: {
            data: request.imageBase64,
            mimeType: request.imageMimeType,
          },
        });
      }

      const result = await model.generateContent(contentParts);
      const responseText = result.response.text();
      const rawSource = (result.response as unknown as { inferenceSource?: string }).inferenceSource;

      let source: ExecutionSource = mode === 'ONLY_ON_DEVICE' ? 'on_device' : 'cloud';
      if (rawSource === InferenceSource.ON_DEVICE) {
        source = 'on_device';
      } else if (rawSource === InferenceSource.IN_CLOUD) {
        source = 'cloud';
      }

      return {
        text: responseText,
        source,
        latencyMs: Math.round(performance.now() - start),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Hybrid AI inference failed.';
      return {
        text: '',
        source: 'unavailable',
        latencyMs: Math.round(performance.now() - start),
        error: message,
      };
    } finally {
      clearTimeout(timeoutId);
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
    language: SupportedLanguage = 'en'
  ): Promise<{
    records: ExtractedCareRecord[];
    summaryResponse: string;
    source: ExecutionSource;
    latencyMs: number;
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
      timeoutMs: 12000,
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
        records: parsed.records.filter((r) => r && r.category && r.title),
        summaryResponse: parsed.summaryResponse,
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
