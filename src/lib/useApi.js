import { useEffect, useState } from "react";

// Tiny GET hook with an in-memory cache: shows cached data instantly, then refreshes it.
const cache = new Map();

export function useApi(path) {
  const [state, set] = useState(() =>
    cache.has(path) ? { data: cache.get(path), loading: false, error: null } : { data: null, loading: true, error: null }
  );
  useEffect(() => {
    let live = true;
    fetch(path)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText || r.status))))
      .then((data) => { cache.set(path, data); if (live) set({ data, loading: false, error: null }); })
      .catch((error) => { if (live) set({ data: null, loading: false, error }); });
    return () => { live = false; };
  }, [path]);
  return state;
}
