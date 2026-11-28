import { hybridAIService, type DeviceAICapabilities } from './HybridAIService';
import { wisprFlowAdapter, type WisprFlowStatus } from './WisprFlowAdapter';
import { objectDetectionService } from './ObjectDetectionService';
import { textToSpeechService } from './TextToSpeechService';
import { syncService } from './SyncService';
import { consentService } from './ConsentService';

export interface SystemDiagnostics {
  ai: DeviceAICapabilities;
  wispr: WisprFlowStatus;
  ttsSupported: boolean;
  visionModelStatus: string;
  pendingSyncCount: number;
  cloudFallbackConsented: boolean;
  checkedAt: string;
}

export class DiagnosticsService {
  async collect(): Promise<SystemDiagnostics> {
    const ai = await hybridAIService.detectCapabilities();
    return {
      ai,
      wispr: wisprFlowAdapter.getStatus(),
      ttsSupported: textToSpeechService.isSupported(),
      visionModelStatus: objectDetectionService.getStatus().status,
      pendingSyncCount: syncService.getQueue().length,
      cloudFallbackConsented: consentService.hasConsent('cloudAiFallback'),
      checkedAt: new Date().toISOString(),
    };
  }
}

export const diagnosticsService = new DiagnosticsService();
