import { expect, it, vi } from 'vitest';
import { photoAnalysisService } from '../services/PhotoAnalysisService';
import { hybridAIService } from '../services/HybridAIService';
import { objectDetectionService, type RawDetection } from '../services/ObjectDetectionService';

vi.mock('../services/HybridAIService', () => ({ hybridAIService: { generateText: vi.fn() } }));
vi.mock('../services/ObjectDetectionService', () => ({ objectDetectionService: { detectImage: vi.fn() } }));

it('does not send a photo to AI after cancellation during local detection', async () => {
  let finish!: (detections: RawDetection[]) => void;
  vi.mocked(objectDetectionService.detectImage).mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const controller = new AbortController();
  const pending = photoAnalysisService.analyzePhoto(document.createElement('img'), 'synthetic', 'A fictional room', 2, 'en', 'image/png', controller.signal);
  const rejected = expect(pending).rejects.toThrow();
  controller.abort();
  finish([]);
  await rejected;
  expect(hybridAIService.generateText).not.toHaveBeenCalled();
});
