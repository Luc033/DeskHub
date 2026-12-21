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
            consultas contabilizadas · {server.rows.reduce((a, b) => a + b.sqlMs, 0)} ms em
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
