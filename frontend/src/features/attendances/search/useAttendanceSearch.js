import { useState, useEffect, useRef } from 'react';
import { apiCall } from '../../../lib/api';
export function useAttendanceSearch(request, active, revision) {
  const [state, set] = useState(null);
  const [page, setPage] = useState(null);
  const sequence = useRef(0);
  const sent = useRef(null);
  const current = page?.request === request && page.revision === revision ? page : null;
  useEffect(() => {
    if (!active) return;
    const id = ++sequence.current;
    const ctl = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          sent.current = request;
          const res = await apiCall('/api/attendances/search', {
            signal: ctl.signal,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: request.query,
              filters: request.filters,
              cursor: current?.cursor ?? null,
            }),
          });
          const data = await res.json();
          if (!res.ok)
            throw new Error(res.status === 400 ? data.error : 'Falha ao pesquisar. Tente novamente.');
          if (!ctl.signal.aborted && sequence.current === id) {
            const items = [
              ...new Map(
                [...(current?.items || []), ...data.items].map((row) => [row.id, row]),
              ).values(),
            ];
            set({ ...data, items, request, revision, current });
          }
        } catch (err) {
          if (!ctl.signal.aborted && sequence.current === id)
            set({ request, revision, current, error: err.message, items: current?.items || [] });
        }
      },
      request.delay && !current ? 350 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [active, request, current, revision]);
  const loading =
    active && (state?.request !== request || state?.revision !== revision || state?.current !== current);
  return {
    loading,
    ...(loading ? { items: current?.items || [] } : state),
    sent: () => sent.current === request,
    retry: () => setPage({ request, revision }),
    more: () => setPage({ request, revision, items: state.items, cursor: state.nextCursor }),
  };
}
