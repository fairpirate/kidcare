import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useAIRequest } from '../hooks/useAIRequest';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('releases a cancelled request even when the underlying work ignores abort, and allows retry', async () => {
  const { result } = renderHook(() => useAIRequest());
  let pending!: Promise<unknown>;
  let signal!: AbortSignal;
  act(() => { pending = result.current.run(s => { signal = s; return new Promise(() => {}); }); });
  const rejected = expect(pending).rejects.toThrow('cancelled');
  expect(result.current.busy).toBe(true);
  await act(async () => { result.current.cancel(); await rejected; });
  expect(signal.aborted).toBe(true);
  expect(result.current.busy).toBe(false);
  await act(async () => { expect(await result.current.run(async () => 'Retried')).toBe('Retried'); });
});

it('bounds the entire action, including setup before inference, to 60 seconds', async () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useAIRequest());
  let pending!: Promise<unknown>;
  act(() => { pending = result.current.run(() => new Promise(() => {})); });
  const rejected = expect(pending).rejects.toThrow('timed out after 60 seconds');
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); await rejected; });
  expect(result.current.busy).toBe(false);
});

it('cancels pending work when the child changes', async () => {
  const { result, rerender } = renderHook(({ child }) => useAIRequest(child), { initialProps: { child: 'first' } });
  let pending!: Promise<unknown>;
  act(() => { pending = result.current.run(() => new Promise(() => {})); });
  const rejected = expect(pending).rejects.toThrow('cancelled');
  await act(async () => { rerender({ child: 'second' }); });
  await rejected;
  expect(result.current.busy).toBe(false);
});
