export interface WisprFlowStatus {
  apiConfigured: boolean;
  externalDictationSupported: boolean;
  mode: 'official_api' | 'external_dictation';
  label: string;
  description: string;
}

/**
 * WisprFlowAdapter integrates with Wispr Flow honestly:
 * 1. Official Wispr Flow WebSocket/REST API if authorized access token is provided.
 * 2. External Wispr Flow desktop/mobile dictation into standard editable text fields.
 * Never uses unofficial endpoints or falsely labels browser STT as Wispr Flow.
 */
export class WisprFlowAdapter {
  private wsUrl: string;
  private apiEnabled: boolean;

  constructor() {
    this.wsUrl = import.meta.env.VITE_WISPR_FLOW_WS_URL || 'wss://platform-api.wisprflow.ai/api/v1/dash/ws';
    this.apiEnabled = import.meta.env.VITE_WISPR_FLOW_ENABLED === 'true';
  }

  getStatus(): WisprFlowStatus {
    if (this.apiEnabled && this.wsUrl) {
      return {
        apiConfigured: true,
        externalDictationSupported: true,
        mode: 'official_api',
        label: 'Wispr Flow Official API',
        description: 'Authorized Wispr Flow API endpoint configured.',
      };
    }

    return {
      apiConfigured: false,
      externalDictationSupported: true,
      mode: 'external_dictation',
      label: 'Wispr Flow External Dictation Ready',
      description:
        'Focus any editable transcript field and activate Wispr Flow on macOS/Windows/iOS/Android to dictate directly.',
    };
  }

  /**
   * Connects to the official Wispr Flow WebSocket API using a short-lived client token
   * minted by the backend Cloud Function. Throws if official API is not enabled.
   */
  connectOfficialStream(
    clientAccessToken: string,
    onTranscript: (text: string, isFinal: boolean) => void,
    onError: (message: string) => void
  ): WebSocket {
    if (!this.apiEnabled) {
      throw new Error('Official Wispr Flow API is not enabled in environment configuration.');
    }

    const ws = new WebSocket(`${this.wsUrl}?client_key=${encodeURIComponent(clientAccessToken)}`);
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          text?: string;
          status?: string;
        };
        if (data.text) {
          onTranscript(data.text, data.status === 'final');
        }
      } catch {
        // Ignore malformed frame
      }
    };
    ws.onerror = () => {
      onError('Wispr Flow WebSocket connection error.');
    };
    return ws;
  }
}

export const wisprFlowAdapter = new WisprFlowAdapter();
