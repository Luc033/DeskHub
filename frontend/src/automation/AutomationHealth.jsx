import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { useState } from 'react';
import { apiCall } from '../lib/api';
import { browserMetrics } from './runtime';

function Summary({ title, rows }) {
  if (!rows.length) return <p>{title} · Sem amostras</p>;
  const times = rows.map((r) => r.ms ?? r.elapsed).sort((a, b) => a - b);
  const count = (s) => rows.filter((r) => r.state === s).length;
  return (
    <p>
      <strong>{title}</strong> · {rows.length} execuções · média{' '}
      {Math.round(times.reduce((a, b) => a + b, 0) / times.length)} ms · p95{' '}
      {Math.round(times[Math.ceil(times.length * 0.95) - 1])} ms · máximo {Math.round(times.at(-1))}{' '}
      ms · {count('timeout')} por tempo · {count('limit')} por limite · {count('cancelled')}{' '}
      canceladas · {count('failed')} falhas
    </p>
  );
}
export default function AutomationHealth() {
  const [data, set] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, inform] = useState('');
  async function toggle() {
    if (saving || !data?.server) return;
    setSaving(true);
    inform('');
    try {
      const {enabled, generation} = data.server;
      const response = await apiCall('/api/studio/runtime/control', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({enabled: !enabled, generation}),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      if (enabled) window.dispatchEvent(new Event('deskhub:pause'));
      inform(enabled ? 'Automações suspensas para todos. Salvamento manual e automático preservados.' : 'Motor reativado. Eventos anteriores não serão repetidos.');
    } catch {
      inform('Não foi possível confirmar a alteração. Confira o estado antes de tentar novamente.');
    } finally {
      await read();
      setSaving(false);
    }
  }
  async function read() {
    set(null);
    try {
      const response = await apiCall('/api/studio/runtime/metrics');
      if (!response.ok) throw Error();
      const local = browserMetrics();
      const costs = new Map();
      for (const row of local)
        for (const [id, ms] of row.costs) costs.set(id, (costs.get(id) || 0) + ms);
      const costly = [...costs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      set({ server: await response.json(), local, costly });
    } catch {
      set({ error: true });
    }
  }
  const server = data?.server;
  return (
    <details
      className="mt-3 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) read();
      }}
    >
      <summary>Motor de automações · atividade recente</summary>
      {server ? (
        <div className="grid gap-2 py-2">
          {typeof server.enabled === 'boolean' && (
            <div className="flex flex-wrap items-center gap-3 py-2">
              <button type="button" role="switch" aria-label="Motor de automações"
                aria-checked={server.enabled} disabled={saving}
                title="Suspender ou reativar automações para todas as contas deste servidor"
                className="group inline-flex items-center gap-2 font-semibold rounded-lg focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-60"
                onClick={toggle}>
                <span className="p-1 rounded-full w-11 bg-amber-600 group-aria-checked:bg-teal-600">
                  <span className="block size-4 rounded-full bg-white group-aria-checked:translate-x-5 motion-safe:transition-transform"/>
                </span>
                Motor de automações
              </button>
              <strong className={server.enabled ? 'text-teal-700 dark:text-teal-300':'text-amber-800 dark:text-amber-300'}>
                {server.enabled ? 'Ativo' : 'Suspenso'}
              </strong>
              <span className="text-xs">Todas as contas até reativar ou reiniciar o servidor</span>
              <p role="status">{message}</p>
            </div>
          )}
          {server.counters && <p>Servidor desde o início · {server.counters.frequency} recusas por frequência · {server.counters.saturation} por saturação · {server.counters.suspended} suspensões manuais</p>}
          <Summary title="Navegador nesta sessão" rows={data.local} />
          {!!data.costly.length && (
            <p>
              Maior tempo ativo acumulado por fluxo ·{' '}
              {data.costly.map(([id, ms]) => id + ' (' + Math.round(ms) + ' ms)').join(', ')}
            </p>
          )}
          <Summary title="Servidor · concessões desta conta" rows={server.rows} />
          <p>
            {server.running} em execução · {server.rows.reduce((a, b) => a + b.queries, 0)}{' '}
            consultas lógicas contabilizadas · {server.rows.reduce((a, b) => a + b.sqlMs, 0)} ms em
            operações de banco, incluindo aquisição
          </p>
          <p>
            Leituras globais · {server.busy}/{server.capacity} · pico {server.peak}
          </p>
        </div>
      ) : data?.error ? (
        'Diagnóstico indisponível.'
      ) : (
        <LoadingIndicator label="Consultando motor de automações" />
      )}
    </details>
  );
}
