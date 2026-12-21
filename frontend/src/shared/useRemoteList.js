import { useCallback, useEffect, useState } from 'react';
import { request } from '../lib/api';

export function useRemoteList(path, refreshKey) {
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      setState('loading');
      try {
        const res = await request(path, { signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!Array.isArray(data)) throw Error();
        if (!signal.aborted) {
          setItems(data);
          setState('ready');
        }
      } catch {
        if (!signal.aborted) setState('failed');
      }
    }
    load();
    return () => controller.abort();
  }, [path, refreshKey, attempt]);
  const reload = useCallback(() => retry(n => n + 1), []);
  return { items, setItems, state, reload };
}
