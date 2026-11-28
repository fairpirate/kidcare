import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision';
import type { BoundingBox } from '../types/domain';

export interface RawDetection {
  label: string;
  confidence: number;
  box: BoundingBox;
}

export interface FrameQualityReport {
  ok: boolean;
  avgBrightness: number;
  reason?: 'too_dark' | 'obstructed_or_uniform';
}

export class ObjectDetectionService {
  private detector: ObjectDetector | null = null;
  private loadingPromise: Promise<ObjectDetector> | null = null;
  private modelStatus: 'unloaded' | 'loading' | 'ready' | 'error' = 'unloaded';
  private lastError?: string;

  getStatus(): { status: 'unloaded' | 'loading' | 'ready' | 'error'; error?: string } {
    return { status: this.modelStatus, error: this.lastError };
  }

  async initialize(runningMode: 'VIDEO' | 'IMAGE' = 'VIDEO'): Promise<ObjectDetector> {
    if (this.detector) {
      await this.detector.setOptions({ runningMode });
      return this.detector;
    }

    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.modelStatus = 'loading';
    this.loadingPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
        );
        const detector = await ObjectDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite',
            delegate: 'GPU',
          },
          runningMode,
          scoreThreshold: 0.35,
          maxResults: 12,
        });
        this.detector = detector;
        this.modelStatus = 'ready';
        return detector;
      } catch (err) {
        this.modelStatus = 'error';
        this.lastError =
          err instanceof Error ? err.message : 'Failed to load MediaPipe EfficientDet-Lite0 model.';
        throw err;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  validateFrameQuality(canvas: HTMLCanvasElement): FrameQualityReport {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { ok: true, avgBrightness: 128 };

    const sampleW = Math.min(64, canvas.width);
    const sampleH = Math.min(64, canvas.height);
    if (sampleW === 0 || sampleH === 0) {
      return { ok: false, avgBrightness: 0, reason: 'obstructed_or_uniform' };
    }

    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let totalLum = 0;
    let minLum = 255;
    let maxLum = 0;
    const pixels = sampleW * sampleH;

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      totalLum += lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const avgBrightness = totalLum / pixels;
    if (avgBrightness < 18) {
      return { ok: false, avgBrightness, reason: 'too_dark' };
    }
    if (maxLum - minLum < 6) {
      return { ok: false, avgBrightness, reason: 'obstructed_or_uniform' };
    }

    return { ok: true, avgBrightness };
  }

  async detectVideoFrame(video: HTMLVideoElement, timestampMs: number): Promise<RawDetection[]> {
    const detector = await this.initialize('VIDEO');
    const result = detector.detectForVideo(video, timestampMs);
    const width = video.videoWidth || 1;
    const height = video.videoHeight || 1;

    return result.detections
      .filter((d) => d.categories.length > 0 && d.boundingBox)
      .map((d) => {
        const cat = d.categories[0];
        const box = d.boundingBox!;
        return {
          label: cat.categoryName.toLowerCase(),
          confidence: cat.score,
          box: {
            x: Math.max(0, box.originX / width),
            y: Math.max(0, box.originY / height),
            width: Math.min(1, box.width / width),
            height: Math.min(1, box.height / height),
          },
        };
      });
  }

  async detectImage(image: HTMLImageElement | HTMLCanvasElement): Promise<RawDetection[]> {
    const detector = await this.initialize('IMAGE');
    const result = detector.detect(image);
    const width =
      image instanceof HTMLImageElement ? image.naturalWidth || image.width || 1 : image.width || 1;
    const height =
      image instanceof HTMLImageElement
        ? image.naturalHeight || image.height || 1
        : image.height || 1;

    return result.detections
      .filter((d) => d.categories.length > 0 && d.boundingBox)
      .map((d) => {
        const cat = d.categories[0];
        const box = d.boundingBox!;
        return {
          label: cat.categoryName.toLowerCase(),
          confidence: cat.score,
          box: {
            x: Math.max(0, box.originX / width),
            y: Math.max(0, box.originY / height),
            width: Math.min(1, box.width / width),
            height: Math.min(1, box.height / height),
          },
        };
      });
  }

  dispose(): void {
    if (this.detector) {
      this.detector.close();
      this.detector = null;
      this.modelStatus = 'unloaded';
    }
  }
}

export const objectDetectionService = new ObjectDetectionService();
