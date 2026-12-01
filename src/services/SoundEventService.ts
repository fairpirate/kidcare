/**
 * Optional local sound-event level monitor (amplitude spike detection).
 * Keeps zero raw audio recordings and does NOT claim to diagnose crying causes or breathing.
 */
export class SoundEventService {
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private intervalId: number | null = null;
  private active = false;

  isActive(): boolean {
    return this.active;
  }

  async start(onSuddenNoise: (rmsLevel: number) => void, onError: (msg: string) => void): Promise<boolean> {
    if (this.active) return true;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('Microphone access is unavailable in this browser.');
      return false;
    }

    // Create AudioContext synchronously here, while still inside the user-gesture
    // call stack. Mobile browsers (iOS Safari, Chrome on Android) suspend or block
    // AudioContext creation once any await has yielded — even if the original click
    // triggered this call. We resume() after getUserMedia in case the browser still
    // starts it suspended (required on iOS Safari).
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'AudioContext could not be created.');
      return false;
    }
    this.audioCtx = ctx;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // iOS Safari starts AudioContext suspended even inside a gesture; resume it.
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(this.stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      this.active = true;
      let lastAlert = 0;

      this.intervalId = window.setInterval(() => {
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const norm = (buffer[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const now = Date.now();
        if (rms > 0.25 && now - lastAlert > 8000) {
          lastAlert = now;
          onSuddenNoise(Number(rms.toFixed(2)));
        }
      }, 400);

      return true;
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to start local sound-event monitor.');
      // audioCtx was created before the await; close it explicitly since stop()
      // may not reach it if this.audioCtx was already set above.
      this.stop();
      return false;
    }
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    this.active = false;
  }
}

export const soundEventService = new SoundEventService();
