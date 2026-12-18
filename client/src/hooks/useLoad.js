import { useCallback, useEffect, useRef, useState } from 'react';

// Loads data when a component first shows and whenever reload or refresh is called.
// load: an async function that returns the data (or throws an ApiError).
// Returns { status: 'loading' | 'error' | 'ready', data, error, reload, refresh }.
// reload shows the loading state again; refresh swaps in new data without it.
export default function useLoad(load) {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const [reloadKey, setReloadKey] = useState(0);
  // The newest load function, so the effect below runs only when asked.
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    // "cancelled" stops an old request from overwriting a newer one.
    let cancelled = false;
    async function run() {
      try {
        const data = await loadRef.current();
        if (!cancelled) setState({ status: 'ready', data, error: '' });
      } catch (error) {
        if (!cancelled) setState({ status: 'error', data: null, error: error.message });
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);
  const reload = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading' }));
    setReloadKey((key) => key + 1);
  }, []);

  return { ...state, reload, refresh };
}
