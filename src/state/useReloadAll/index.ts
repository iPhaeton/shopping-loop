import { useCallback, type MutableRefObject } from 'react';

/**
 * Send whatever is queued, then re-read everything: what coming back to the app does, and what a
 * pull to refresh does (task 48 step 2) — one callback, so the two can never drift apart.
 *
 * Backoff is a floor, not a schedule — when the OS says the app is in front, or the browser says
 * the network is back, or the user pulls, there is no reason to keep waiting. The re-read is new with
 * sharing: the fetch used to happen only on mount, which was fine while you were the only writer, but
 * a list somebody else changed an hour ago would stay stale until a cold start and read as sharing
 * being broken. `refresh` is the guarded one, so it stands down if the flush it just ran is still
 * going — and then resolves with no error, since no read ran.
 *
 * Resolves to the re-read's error, or `null`: the foreground ignores it, a pull shows it.
 */
export function useReloadAll({
  retry,
  attempt,
  flush,
  refresh,
}: {
  retry: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  attempt: MutableRefObject<number>;
  flush: () => Promise<void>;
  refresh: () => Promise<{ error: string | null }>;
}) {
  return useCallback(async (): Promise<string | null> => {
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    attempt.current = 0;

    await flush();
    const { error } = await refresh();
    return error;
  }, [retry, attempt, flush, refresh]);
}
