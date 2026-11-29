import type { ExecutionSource, SupportedLanguage } from '../types/domain';
import { consentService } from './ConsentService';
import { hybridAIService } from './HybridAIService';
import { objectDetectionService, type RawDetection } from './ObjectDetectionService';
import { hazardDetectionService } from './HazardDetectionService';

export interface PhotoAnalysisResult {
  summary: string;
  detections: RawDetection[];
  source: ExecutionSource;
  disclaimer: string;
}

export class PhotoAnalysisService {
  async analyzePhoto(
    imageElement: HTMLImageElement | HTMLCanvasElement,
    imageBase64: string,
    question: string,
    childAgeYears: number,
    language: SupportedLanguage = 'en',
    imageMimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
    signal?: AbortSignal
  ): Promise<PhotoAnalysisResult> {
    signal?.throwIfAborted();
    let detections: RawDetection[] = [];
    try {
      detections = await objectDetectionService.detectImage(imageElement);
    } catch {
      detections = [];
    }

    signal?.throwIfAborted();
    const { hazards } = hazardDetectionService.evaluateDetections(detections, []);
    const localFindings =
      hazards.length > 0
        ? hazards.map((h) => h.explanation).join(' ')
        : detections.length > 0
        ? `Locally detected objects: ${detections.map((d) => d.label).join(', ')}.`
        : 'No supported COCO hazard objects were detected locally in this image.';

    const cloudConsented = consentService.hasConsent('cloudAiFallback');
    const prompt = [
      'You are KidsCare AI Photo Assistant. Answer the parent question about this household/childcare photo.',
      `Child age: ${childAgeYears} years. Response language: ${language}.`,
      `Local object detection findings: ${localFindings}`,
      `Parent question: """${question}"""`,
      'Rules: Do not diagnose injuries, skin conditions, or diseases. Do not claim a meal is allergen-free from a photo. State clearly that the image does not show every possible hazard.',
    ].join('\n');

    const aiResponse = await hybridAIService.generateText({
      prompt,
      mode: cloudConsented ? 'PREFER_ON_DEVICE' : 'ONLY_ON_DEVICE',
      imageBase64,
      imageMimeType,
      signal,
    });

    signal?.throwIfAborted();
    if (aiResponse.text && aiResponse.source !== 'unavailable') {
      return {
        summary: aiResponse.text,
        detections,
        source: aiResponse.source,
        disclaimer: 'This image inspection does not show every possible hazard. Always verify in person.',
      };
    }

    return {
      summary: `${localFindings} Please inspect the area in person. This image does not show every possible hazard.`,
      detections,
      source: 'deterministic_local',
      disclaimer: 'Local MediaPipe object detection only (cloud AI unavailable or not consented).',
    };
  }
}

export const photoAnalysisService = new PhotoAnalysisService();
