import type { BoundingBox } from '../types/domain';

export class PhotoPrivacyService {
  /**
   * Generates a separate annotated image highlighting detected regions.
   * Optionally blurs person/face regions before permitted cloud upload.
   */
  createAnnotatedIncidentImage(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    detections: Array<{ label: string; confidence: number; box: BoundingBox }>,
    options?: { blurPersonRegions?: boolean }
  ): { rawDataUrl: string; annotatedDataUrl: string } {
    const width =
      source instanceof HTMLVideoElement
        ? source.videoWidth || 640
        : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width || 640
        : source.width || 640;
    const height =
      source instanceof HTMLVideoElement
        ? source.videoHeight || 480
        : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height || 480
        : source.height || 480;

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = width;
    rawCanvas.height = height;
    const rawCtx = rawCanvas.getContext('2d');
    if (rawCtx) {
      rawCtx.drawImage(source, 0, 0, width, height);
    }

    const annCanvas = document.createElement('canvas');
    annCanvas.width = width;
    annCanvas.height = height;
    const annCtx = annCanvas.getContext('2d');

    if (annCtx) {
      annCtx.drawImage(rawCanvas, 0, 0);

      for (const det of detections) {
        const bx = det.box.x * width;
        const by = det.box.y * height;
        const bw = det.box.width * width;
        const bh = det.box.height * height;

        if (options?.blurPersonRegions && det.label === 'person') {
          annCtx.save();
          annCtx.filter = 'blur(14px)';
          annCtx.drawImage(rawCanvas, bx, by, bw, bh, bx, by, bw, bh);
          annCtx.restore();
        }

        annCtx.strokeStyle = det.label === 'person' ? '#4c86c6' : '#d9434e';
        annCtx.lineWidth = 3;
        annCtx.strokeRect(bx, by, bw, bh);

        const labelText = `${det.label} (${Math.round(det.confidence * 100)}%)`;
        annCtx.fillStyle = det.label === 'person' ? '#4c86c6' : '#d9434e';
        annCtx.fillRect(bx, Math.max(0, by - 22), Math.max(120, labelText.length * 7.5), 22);
        annCtx.fillStyle = '#ffffff';
        annCtx.font = '600 12px sans-serif';
        annCtx.fillText(labelText, bx + 5, Math.max(15, by - 6));
      }
    }

    return {
      rawDataUrl: rawCanvas.toDataURL('image/jpeg', 0.8),
      annotatedDataUrl: annCanvas.toDataURL('image/jpeg', 0.82),
    };
  }
}

export const photoPrivacyService = new PhotoPrivacyService();
