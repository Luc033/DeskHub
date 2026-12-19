import {sessionMarker, request as apiRequest} from './api.js';
import { useEffect, useRef, useState } from 'react';
import { operationalDate } from './kpi';

const pad = (n) => String(n).padStart(2, '0');

export function useDailyKpi() {
  const [date, setDate] = useState(operationalDate);
  const [values, setValues] = useState(null);
  const [limit, setLimit] = useState(null);
  const [error, setError] = useState('');
  const queue = useRef(Promise.resolve());
  const version = useRef();
  const [revision, refresh] = useState(0);
  const session = useRef(sessionMarker());

  useEffect(() => {
    const controller = new AbortController();
    const sync = (e) => {
      if (e.key === 'dh:kpis') {
        version.current = null;
        refresh((n) => n + 1);
      }
    };
    window.addEventListener('storage', sync);
    const timer = setInterval(() => setDate(operationalDate()), 30000);
    async function load() {
      try {
        const response = await apiRequest('/api/kpis', { signal: controller.signal });
        if (!response.ok) throw new Error();
        const row = (await response.json()).find((item) => item.date.slice(0, 10) === date);
        const minutes = row?.pausesMins ?? 0;
        if (!controller.signal.aborted) {
          version.current = { date, base: row ?? null };
          setValues({
            date,
            missedCalls: String(row?.missedCalls ?? 0),
            pauses: pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60),
          });
          setError('');
        }
      } catch {
        if (!controller.signal.aborted)
          setError('Falha ao consultar os indicadores de hoje. Recarregue a página.');
      }
    }
    apiRequest('/api/settings/kpi', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setLimit(data?.dailyPauseLimitMins))
      .catch(() => setLimit(null));
    load();
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', sync);
      controller.abort();
    };
  }, [date, revision]);

  function change(field, value) {
    const today = operationalDate();
    if (values?.date !== today) return setDate(today);
    const snapshot = version.current;
    if (snapshot?.date !== today) return;
    setValues({ ...values, [field]: value });
    const [hours, minutes] = value.split(':').map(Number);
    const patch =
      field === 'pauses'
        ? { pausesMins: value ? hours * 60 + minutes : 0 }
        : { missedCalls: Number(value) };
    // Somente edições explícitas. Enfileirar para não inverter cliques rápidos.
    queue.current = queue.current
      .then(async () => {
        if (session.current !== sessionMarker()) throw new Error();
        const response = await apiRequest('/api/kpis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date, base: snapshot.base, ...patch }),
        });
        if (response.status === 409) refresh((n) => n + 1);
        if (!response.ok) throw new Error();
        snapshot.base = await response.json();
      })
      .catch(() => setError('Falha ao salvar indicadores. Confira os valores e recarregue a página.'));
  }

  return {
    limit,
    disabled: values?.date !== date,
    error,
    missedCalls: values?.missedCalls ?? '',
    pauses: values?.pauses ?? '',
    setMissedCalls: (value) => change('missedCalls', value),
    setPauses: (value) => change('pauses', value),
  };
}
