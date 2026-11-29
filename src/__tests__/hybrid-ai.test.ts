import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InferenceMode, InferenceSource } from 'firebase/ai';
import { HybridAIService, CLOUD_MODEL } from '../services/HybridAIService';
import { consentService } from '../services/ConsentService';
import { localStorageService } from '../services/LocalStorageService';

const sdk = vi.hoisted(() => ({
  initialize: vi.fn(), generate: vi.fn(), create: vi.fn(), app: vi.fn(() => ({})),
}));
vi.mock('../config/firebase', () => ({ getFirebaseApp: sdk.app, isFirebaseConfigured: () => true }));
vi.mock('firebase/ai', async (importOriginal) => ({
  ...await importOriginal<typeof import('firebase/ai')>(),
  getAI: vi.fn(() => ({})),
  getGenerativeModel: sdk.create,
}));

let service: HybridAIService;
beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  localStorageService.setScope('');
  consentService.resetConsent();
  vi.stubGlobal('LanguageModel', {});
  sdk.initialize.mockResolvedValue(undefined);
  sdk.generate.mockResolvedValue({ response: { text: () => 'Build a cardboard castle.', inferenceSource: InferenceSource.ON_DEVICE } });
  sdk.create.mockImplementation(() => ({ initializeDeviceModel: sdk.initialize, generateContent: sdk.generate }));
  service = new HybridAIService();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('Firebase hybrid inference integration contract', () => {
  it('initializes and reuses an actual SDK model before private inference', async () => {
    const response = await service.generateText({ prompt: 'A synthetic note', isPrivateJournal: true, mode: 'ONLY_IN_CLOUD' });
    expect(sdk.create).toHaveBeenCalledWith(expect.anything(), {
      mode: InferenceMode.ONLY_ON_DEVICE, inCloudParams: { model: CLOUD_MODEL },
    });
    expect(sdk.initialize.mock.invocationCallOrder[0]).toBeLessThan(sdk.generate.mock.invocationCallOrder[0]);
    expect(response.source).toBe('on_device');
    await service.generateText({ prompt: 'Another private note', isPrivateJournal: true });
    expect(sdk.initialize).toHaveBeenCalledTimes(1);
    expect(sdk.create).toHaveBeenCalledTimes(1);
  });

  it('blocks cloud-only requests before touching the SDK without consent', async () => {
    const response = await service.generateText({ prompt: 'A note', mode: 'ONLY_IN_CLOUD' });
    expect(response.source).toBe('unavailable');
    expect(response.error).toContain('consent');
    expect(sdk.create).not.toHaveBeenCalled();
  });

  it('allows cloud fallback while a device model downloads, only with consent', async () => {
    consentService.updateConsent({ cloudAiFallback: true });
    sdk.initialize.mockReturnValue(new Promise(() => {}));
    sdk.generate.mockResolvedValue({ response: { text: () => 'A cloud response.', inferenceSource: InferenceSource.IN_CLOUD } });
    const response = await service.generateText({ prompt: 'A synthetic note', mode: 'PREFER_ON_DEVICE' });
    expect(sdk.initialize).toHaveBeenCalled();
    expect(response.source).toBe('cloud');
    expect(sdk.create.mock.calls[0][1].mode).toBe(InferenceMode.PREFER_ON_DEVICE);
  });

  it('never guesses the inference source from the requested mode', async () => {
    sdk.generate.mockResolvedValue({ response: { text: () => 'An answer.' } });
    expect((await service.generateText({ prompt: 'A note' })).source).toBe('unknown');
  });

  it('passes AbortSignal to the SDK and returns a cancellation error', async () => {
    consentService.updateConsent({ cloudAiFallback: true });
    const controller = new AbortController();
    sdk.generate.mockImplementation((_parts, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    const pending = service.generateText({ prompt: 'A note', mode: 'ONLY_IN_CLOUD', signal: controller.signal });
    await vi.waitFor(() => expect(sdk.generate).toHaveBeenCalled());
    controller.abort();
    expect((await pending).error).toContain('cancelled');
  });

  it('bounds inference even if the SDK ignores cancellation', async () => {
    consentService.updateConsent({ cloudAiFallback: true });
    sdk.generate.mockReturnValue(new Promise(() => {}));
    const response = await service.generateText({ prompt: 'A note', mode: 'ONLY_IN_CLOUD', timeoutMs: 10 });
    expect(response.source).toBe('unavailable');
    expect(response.error).toContain('timed out');
  });

  it('allows a slow cloud response beyond the former 15-second cutoff', async () => {
    vi.useFakeTimers();
    consentService.updateConsent({ cloudAiFallback: true });
    sdk.generate.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({
      response: { text: () => 'A gentle bedtime story.', inferenceSource: InferenceSource.IN_CLOUD },
    }), 20000)));
    const pending = service.generateText({ prompt: 'A fictional bedtime question', mode: 'ONLY_IN_CLOUD' });
    await vi.advanceTimersByTimeAsync(20000);
    expect(await pending).toMatchObject({ source: 'cloud', text: 'A gentle bedtime story.' });
  });

  it('explains an unfinished local download without calling it a cancellation', async () => {
    vi.useFakeTimers();
    sdk.initialize.mockReturnValue(new Promise(() => {}));
    const pending = service.generateText({ prompt: 'A fictional bedtime question', timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    const response = await pending;
    expect(response.error).toContain('model is still being prepared');
    expect(response.error).not.toContain('cancelled');
    expect(sdk.generate).not.toHaveBeenCalled();
  });

  it('reports model download progress and permits retry after a failed initialization', async () => {
    sdk.initialize.mockRejectedValueOnce(new Error('Download interrupted'));
    await expect(service.prepareDeviceModel()).rejects.toThrow('interrupted');
    expect(service.getDeviceState().status).toBe('error');
    sdk.initialize.mockImplementation(async (progress) => { progress(0.5); });
    const states: number[] = [];
    const dispose = service.subscribeDeviceState((state) => states.push(state.progress));
    await service.prepareDeviceModel();
    expect(states).toContain(0.5);
    expect(service.getDeviceState().status).toBe('ready');
    dispose();
  });

  it('returns an honest fallback reason when local AI is unavailable', async () => {
    vi.stubGlobal('LanguageModel', undefined);
    const response = await service.extractCareEvents('She ate two idlis.', 'Fictional child');
    expect(response.source).toBe('deterministic_local');
    expect(response.fallbackReason).toContain('unavailable');
    expect(sdk.generate).not.toHaveBeenCalled();
  });

  it('revalidates AI-produced records instead of trusting an arbitrary category', async () => {
    sdk.generate.mockResolvedValue({ response: {
      text: () => JSON.stringify({ records: [{ category: 'prescribe_medicine', title: 'Dose', description: 'Invalid' }] }),
      inferenceSource: InferenceSource.ON_DEVICE,
    } });
    const response = await service.extractCareEvents('She ate two idlis.', 'Fictional child');
    expect(response.source).toBe('deterministic_local');
    expect(response.records.every((record) => record.category !== ('prescribe_medicine' as string))).toBe(true);
  });
});

describe('Cloud consent migration', () => {
  it('starts off and revokes legacy default-on consent until the user opts in', () => {
    expect(consentService.hasConsent('cloudAiFallback')).toBe(false);
    localStorageService.set('consent_state', { ...consentService.getConsent(), cloudAiFallback: true, cloudAiConsentVersion: undefined });
    expect(consentService.hasConsent('cloudAiFallback')).toBe(false);
    consentService.updateConsent({ cloudAiFallback: true });
    expect(consentService.hasConsent('cloudAiFallback')).toBe(true);
    consentService.updateConsent({ cloudAiFallback: false });
    expect(consentService.hasConsent('cloudAiFallback')).toBe(false);
  });
});
