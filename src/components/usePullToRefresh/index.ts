import { useEffect, useRef, useState } from 'react';

/**
 * One screen's pull to refresh (task 48 step 2), for `PullRefresh`: `refreshing` from the release
 * until `read` settles — never longer than the read — and a pull while one is running starts
 * nothing. `read` shows its own failure, in the screen's own banner.
 */
export function usePullToRefresh(read: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  // What a second pull checks, set before the first one's state has rendered.
  const running = useRef(false);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  async function onRefresh() {
    if (running.current) return;
    running.current = true;
    setRefreshing(true);

    try {
      await read();
    } finally {
      running.current = false;
      if (live.current) setRefreshing(false);
    }
  }

  return { refreshing, onRefresh };
}
