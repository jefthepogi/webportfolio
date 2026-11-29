import { useEffect, useState } from "react";

const cache = new Map();

export function useApi(path) {
  const [state, setState] = useState(() => ({
    data: cache.get(path) ?? null,
    loading: !cache.has(path),
    error: null,
  }));

  useEffect(() => {
    const controller = new AbortController();

    // Reset state immediately when path changes
    setState({
      data: cache.get(path) ?? null,
      loading: !cache.has(path),
      error: null,
    });

    fetch(path, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText || String(r.status)))))
      .then((data) => {
        cache.set(path, data);
        setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState({ data: null, loading: false, error });
        }
      });

    return () => controller.abort();
  }, [path]);

  return state;
}