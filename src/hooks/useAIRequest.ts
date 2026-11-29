import { useCallback, useEffect, useRef, useState } from 'react';
import { AI_REQUEST_TIMEOUT_MS } from '../services/HybridAIService';

// Bound the whole action, including local photo detection and SDK setup.
export function useAIRequest(scope?: string) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const cancel = useCallback(() => active.current?.abort(), []);
  useEffect(() => cancel, [cancel, scope]);

  const run = useCallback(async <T,>(task: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    if (active.current) throw new Error('An AI request is already running.');
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    let timedOut = false;
    let abort: () => void = () => {};
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, AI_REQUEST_TIMEOUT_MS);
    try {
      const cancelled = new Promise<never>((_, reject) => {
        abort = () => reject(new Error(timedOut
          ? 'AI request timed out after 60 seconds. Check your connection and try again.'
          : 'AI request cancelled.'));
        controller.signal.addEventListener('abort', abort, { once: true });
      });
      return await Promise.race([task(controller.signal), cancelled]);
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener('abort', abort);
      active.current = null;
      setBusy(false);
    }
  }, []);
  return { busy, run, cancel };
}
