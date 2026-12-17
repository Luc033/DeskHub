import { useEffect, useRef, useState } from 'react';
import { operationalDate } from './kpi';

const pad = (n) => String(n).padStart(2, '0');

export function useDailyKpi() {
  const [date, setDate] = useState(operationalDate);
  const [values, setValues] = useState(null);
  const [limit, setLimit] = useState(null);
  const [error, setError] = useState('');
  const queue = useRef(Promise.resolve());
  const session = useRef(localStorage.getItem('deskhub_token'));

  useEffect(() => {
    const controller = new AbortController();
    const timer = setInterval(() => setDate(operationalDate()), 30000);
    async function load() {
      try {
        const response = await fetch('/api/kpis', { signal: controller.signal });
        if (!response.ok) throw new Error();
        const row = (await response.json()).find((item) => item.date.slice(0, 10) === date);
        const minutes = row?.pausesMins ?? 0;
        if (!controller.signal.aborted) {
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
    fetch('/api/settings/kpi', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setLimit(data?.dailyPauseLimitMins))
      .catch(() => setLimit(null));
    load();
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [date]);

  function change(field, value) {
    const today = operationalDate();
    if (values?.date !== today) return setDate(today);
    setValues({ ...values, [field]: value });
    const [hours, minutes] = value.split(':').map(Number);
    const patch =
      field === 'pauses'
        ? { pausesMins: value ? hours * 60 + minutes : 0 }
        : { missedCalls: Number(value) };
    // Somente edições explícitas. Enfileirar para não inverter cliques rápidos.
    queue.current = queue.current
      .then(async () => {
        if (session.current !== localStorage.getItem('deskhub_token')) throw new Error();
        const response = await fetch('/api/kpis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date, ...patch }),
        });
        if (!response.ok) throw new Error();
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
