import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from './api';

interface Result<T> {
  /** Which request this result belongs to. */
  key: string | null;
  data?: T;
  error?: string;
}

/**
 * Runs `load` on mount and whenever `deps` change. Loading is derived (the
 * latest result belongs to an older request), so the previous data stays on
 * screen while new results load, and late responses from superseded
 * requests are ignored. `deps` must be JSON-serialisable.
 */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: null });
  const key = JSON.stringify([...deps, attempt]);

  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setResult({ key, data }),
      (error: unknown) =>
        current &&
        setResult((previous) => ({ key, data: previous.data, error: errorMessage(error) })),
    );
    return () => {
      current = false;
    };
    // `key` captures everything `load` depends on (see `deps`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = result.key !== key;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  /** Replace the loaded data locally, e.g. after a mutation returned the new value. */
  const setData = useCallback(
    (update: (data: T) => T) =>
      setResult((previous) =>
        previous.data === undefined ? previous : { ...previous, data: update(previous.data) },
      ),
    [],
  );

  return {
    loading,
    data: result.data,
    error: loading ? undefined : result.error,
    reload,
    setData,
  };
}
