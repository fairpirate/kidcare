import type {
  AlertLevel,
  BoundingBox,
  CameraPoint,
  CameraZone,
  DetectedObject,
  HazardCapability,
} from '../types/domain';
import type { RawDetection } from './ObjectDetectionService';

/**
 * Honest Capability Registry for MediaPipe EfficientDet-Lite0 (COCO-80 classes).
 * Explicitly distinguishes supported, experimental, and unsupported categories.
 */
export const HAZARD_CAPABILITY_REGISTRY: HazardCapability[] = [
  {
    category: 'knives',
    cocoLabels: ['knife'],
    supportLevel: 'supported',
    minConfidence: 0.45,
    defaultAlertLevel: 'URGENT',
    limitations: 'Requires clear lighting and unobstructed view; small paring knives may be missed.',
  },
  {
    category: 'scissors',
    cocoLabels: ['scissors'],
    supportLevel: 'supported',
    minConfidence: 0.42,
    defaultAlertLevel: 'WARNING',
    limitations: 'Closed scissors lying flat on patterned surfaces have lower recall.',
  },
  {
    category: 'sharp_utensils',
    cocoLabels: ['fork'],
    supportLevel: 'supported',
    minConfidence: 0.5,
    defaultAlertLevel: 'NOTICE',
    limitations: 'Plastic and metal forks cannot be distinguished reliably.',
  },
  {
    category: 'breakable_glassware',
    cocoLabels: ['wine glass', 'bottle', 'cup', 'vase'],
    supportLevel: 'supported',
    minConfidence: 0.5,
    defaultAlertLevel: 'NOTICE',
    limitations: 'Cannot distinguish glass from plastic bottles/cups without close inspection.',
  },
  {
    category: 'hot_appliances',
    cocoLabels: ['oven', 'microwave', 'toaster'],
    supportLevel: 'supported',
    minConfidence: 0.5,
    defaultAlertLevel: 'WARNING',
    limitations: 'Detects appliance presence only; cannot measure surface temperature.',
  },
  {
    category: 'unsupervised_electronics',
    cocoLabels: ['laptop', 'tv', 'cell phone', 'remote', 'keyboard'],
    supportLevel: 'experimental',
    minConfidence: 0.55,
    defaultAlertLevel: 'INFORMATION',
    limitations: 'Detects device presence; cannot detect power state or loose cords.',
  },
  {
    category: 'medication_containers',
    cocoLabels: ['bottle'],
    supportLevel: 'experimental',
    minConfidence: 0.55,
    defaultAlertLevel: 'NOTICE',
    limitations: 'Generic bottle class only; cannot read medicine labels locally.',
  },
  {
    category: 'small_objects',
    cocoLabels: [],
    supportLevel: 'unsupported',
    minConfidence: 1,
    defaultAlertLevel: 'NOTICE',
    limitations: 'Tiny choking hazards (coins, buttons, batteries) are below COCO EfficientDet-Lite0 resolution.',
  },
  {
    category: 'electrical_outlets_and_cables',
    cocoLabels: [],
    supportLevel: 'unsupported',
    minConfidence: 1,
    defaultAlertLevel: 'WARNING',
    limitations: 'Not included in COCO-80 classes; use Photo Assistant inspection or restricted zones.',
  },
  {
    category: 'open_flames_and_broken_glass',
    cocoLabels: [],
    supportLevel: 'unsupported',
    minConfidence: 1,
    defaultAlertLevel: 'URGENT',
    limitations: 'Not supported by COCO-80 model; never rely on camera AI for fire or broken glass.',
  },
  {
    category: 'cleaning_products_and_plastic_bags',
    cocoLabels: [],
    supportLevel: 'unsupported',
    minConfidence: 1,
    defaultAlertLevel: 'WARNING',
    limitations: 'Not reliably distinguished by generic COCO-80 object detection.',
  },
];

export interface HazardEvaluation {
  category: string;
  alertLevel: AlertLevel;
  detectedObject: DetectedObject;
  suggestedInspection: string;
  explanation: string;
}

export function isPointInPolygon(point: CameraPoint, polygon: CameraPoint[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function boxCenter(box: BoundingBox): CameraPoint {
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
}

export class HazardDetectionService {
  private trackCounter = 0;
  private previousBoxes: Array<{ id: string; label: string; center: CameraPoint }> = [];

  getCapabilityRegistry(): HazardCapability[] {
    return HAZARD_CAPABILITY_REGISTRY;
  }

  evaluateDetections(
    rawDetections: RawDetection[],
    zones: CameraZone[]
  ): {
    trackedObjects: DetectedObject[];
    hazards: HazardEvaluation[];
  } {
    const restrictedZones = zones.filter((z) => z.type === 'restricted');
    const supervisedZones = zones.filter((z) => z.type === 'supervised_play');
    const personBoxes = rawDetections.filter((d) => d.label === 'person').map((d) => d.box);

    const nextPrevious: Array<{ id: string; label: string; center: CameraPoint }> = [];
    const trackedObjects: DetectedObject[] = [];
    const hazards: HazardEvaluation[] = [];

    for (const det of rawDetections) {
      const center = boxCenter(det.box);
      const trackingId = this.assignTrackingId(det.label, center);
      nextPrevious.push({ id: trackingId, label: det.label, center });

      const inRestrictedZone = restrictedZones.some((z) => isPointInPolygon(center, z.points));
      const inSupervisedZone = supervisedZones.some((z) => isPointInPolygon(center, z.points));
      const nearPerson = personBoxes.some((pBox) => {
        const pCenter = boxCenter(pBox);
        const dist = Math.hypot(pCenter.x - center.x, pCenter.y - center.y);
        return dist < 0.28;
      });

      const nearSupervisedArea = inSupervisedZone || nearPerson;
      const visualProximityNote = inRestrictedZone
        ? 'Visually located inside a parent-defined restricted zone.'
        : nearSupervisedArea
        ? 'Visually appears near the supervised child area (estimated 2D frame proximity, not physical depth).'
        : 'Visually detected in camera frame.';

      const tracked: DetectedObject = {
        trackingId,
        label: det.label,
        confidence: det.confidence,
        box: det.box,
        inRestrictedZone,
        nearSupervisedArea,
        visualProximityNote,
      };
      trackedObjects.push(tracked);

      // Deterministic safety rules
      if (det.label === 'person' && inRestrictedZone && det.confidence >= 0.45) {
        hazards.push({
          category: 'restricted_area_entry',
          alertLevel: 'WARNING',
          detectedObject: tracked,
          explanation: 'A person was visually detected inside a parent-defined restricted zone.',
          suggestedInspection: 'Please check the restricted area immediately.',
        });
        continue;
      }

      const cap = HAZARD_CAPABILITY_REGISTRY.find(
        (c) => c.supportLevel !== 'unsupported' && c.cocoLabels.includes(det.label)
      );

      if (cap && det.confidence >= cap.minConfidence) {
        let level: AlertLevel = cap.defaultAlertLevel;
        if (nearSupervisedArea && (cap.category === 'knives' || cap.category === 'scissors')) {
          level = 'URGENT';
        }
        hazards.push({
          category: cap.category,
          alertLevel: level,
          detectedObject: tracked,
          explanation: `Possible ${det.label} detected (${Math.round(det.confidence * 100)}% model score). ${visualProximityNote}`,
          suggestedInspection: `Inspect the area for ${det.label} and move out of child reach if present.`,
        });
      }
    }

    this.previousBoxes = nextPrevious;
    return { trackedObjects, hazards };
  }

  private assignTrackingId(label: string, center: CameraPoint): string {
    const match = this.previousBoxes.find(
      (prev) =>
        prev.label === label &&
        Math.hypot(prev.center.x - center.x, prev.center.y - center.y) < 0.12
    );
    if (match) return match.id;
    this.trackCounter += 1;
    return `trk_${this.trackCounter}`;
  }
}

export const hazardDetectionService = new HazardDetectionService();
