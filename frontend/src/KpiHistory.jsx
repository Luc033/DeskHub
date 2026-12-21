import { LoadingIndicator } from './shared/components/LoadingIndicator';
import {request as apiRequest} from './lib/api.js';
import { useState } from 'react';
import { History, ChevronDown, ChevronUp, CalendarCheck } from 'lucide-react';
import ConfirmDialog from './shared/components/ConfirmDialog';
import { operationalDate } from './lib/kpi';

const br = (d) => d.split('-').reverse().join('/');
const describe = ({ missedCalls, pausesMins }) =>
  [
    missedCalls != null && missedCalls + ' perdidas',
    pausesMins != null &&
      Math.floor(pausesMins / 60) + 'h ' + String(pausesMins % 60).padStart(2, '0') + 'min',
  ]
    .filter(Boolean)
    .join(' · ');
const counts = (s) =>
  s.created + ' novos · ' + s.updated + ' atualizados · ' + s.preserved + ' preservados';
function NumberField({ label, max, value, set }) {
  return (
    <div className="min-w-0">
      <small>{label}</small>
      <div className="dh-value">
        <input
          aria-label={label}
          inputMode="numeric"
          value={value}
          required
          onChange={(e) => {
            const v = e.target.value;
            if (/^\d{0,10}$/.test(v) && Number(v) <= max) set(v);
          }}
        />
        <span>
          {[1, -1].map((n) => {
            const Icon = n > 0 ? ChevronUp : ChevronDown;
            return (
              <button
                type="button"
                key={n}
                aria-label={(n > 0 ? 'Aumentar ' : 'Diminuir ') + label}
                disabled={n > 0 ? +value >= max : +value <= 0}
                onClick={() => set(String(+value + n))}
              >
                <Icon size={16} />
              </button>
            );
          })}
        </span>
      </div>
    </div>
  );
}
async function request(action, data) {
  const r = await apiRequest('/api/settings/kpi/history/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(json.error || 'Revise os indicadores.');
  return json;
}
export default function KpiHistory({ showToast }) {
  const today = operationalDate();
  const [range, setRange] = useState(false),
    [from, start] = useState(today),
    [end, finish] = useState(today),
    [skipWeekends, skip] = useState(false),
    [mode, setMode] = useState('fill');
  const [calls, includeCalls] = useState(false),
    [pause, includePause] = useState(false),
    [missed, setMissed] = useState(''),
    [hours, setHours] = useState('0'),
    [minutes, setMinutes] = useState('0');
  const [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [review, setReview] = useState(null);
  const to = range ? end : from;
  async function preview(e) {
    e.preventDefault();
    if (!calls && !pause) return warn('Selecione ao menos um indicador.');
    const values = {};
    if (calls) values.missedCalls = Number(missed);
    if (pause) values.pausesMins = Number(hours) * 60 + Number(minutes);
    if (values.pausesMins > 1440) return warn('Para 24 horas, informe zero minutos.');
    const data = { from, to, skipWeekends, values, mode };
    wait(true);
    warn('');
    try {
      setReview({ ...(await request('preview', data)), data });
    } catch (err) {
      warn(err.message);
    } finally {
      wait(false);
    }
  }
  async function apply() {
    try {
      const result = await request('apply', { ...review.data, token: review.token });
      setReview(null);
      showToast('Ajuste concluído · ' + counts(result));
      localStorage.setItem('dh:kpis', String(Date.now()));
    } catch (err) {
      setReview(null);
      warn(err.message + ' Confira os dados e faça uma nova revisão.');
    }
  }
  return (
    <details className="dh-card p-5 dh-history">
      <summary className="cursor-pointer font-bold">
        <History className="inline mx-2 text-[var(--teal)]" size={20} />
        Ajuste de indicadores históricos
        <span className="block mt-2 text-sm font-normal text-[var(--muted)]">
          Registre ou corrija ligações perdidas e tempos de pausa de datas anteriores.
        </span>
      </summary>
      <form onSubmit={preview} className="mt-5 space-y-4 text-sm">
        <p>Os valores se repetem em cada dia elegível. As metas permanecem iguais.</p>
        <div className="flex flex-wrap gap-3 items-end">
          <select
            className="dh-btn"
            aria-label="Período do ajuste"
            value={+range}
            onChange={(e) => setRange(e.target.value === '1')}
          >
            <option value="0">Data específica</option>
            <option value="1">Intervalo de datas</option>
          </select>
          <label className="grid gap-1">
            {range ? 'Data inicial' : 'Data'}
            <input
              className="dh-btn"
              type="date"
              required
              max={today}
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          {range && (
            <label className="grid gap-1">
              Data final
              <input
                className="dh-btn"
                type="date"
                required
                max={today}
                value={end}
                onChange={(e) => finish(e.target.value)}
              />
            </label>
          )}
        </div>
        <label className="block">
          <input type="checkbox" checked={skipWeekends} onChange={(e) => skip(e.target.checked)} />{' '}
          Ignorar sábados e domingos
        </label>
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="dh-card p-4 space-y-2">
            <label className="font-semibold">
              <input type="checkbox" checked={calls} onChange={(e) => includeCalls(e.target.checked)} />{' '}
              Ligações perdidas
            </label>
            {calls && (
              <NumberField label="Perdidas por dia" max={2147483647} value={missed} set={setMissed} />
            )}
          </div>
          <div className="dh-card p-4 space-y-2">
            <label className="font-semibold">
              <input type="checkbox" checked={pause} onChange={(e) => includePause(e.target.checked)} />{' '}
              Tempo de pausas
            </label>
            {pause && (
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="Horas" max={24} value={hours} set={setHours} />
                <NumberField label="Minutos" max={59} value={minutes} set={setMinutes} />
              </div>
            )}
          </div>
        </div>
        {['fill', 'replace'].map((m) => (
          <label className="block" key={m}>
            <input type="radio" name="history-mode" checked={mode === m} onChange={() => setMode(m)} />{' '}
            {m === 'fill' ? 'Preencher dias sem registro' : 'Substituir valores existentes'}
          </label>
        ))}
        {error && (
          <p role="alert" className="text-[var(--danger)]">
            {error}
          </p>
        )}
        <button disabled={busy} className="dh-btn dh-primary">
          {busy ? <LoadingIndicator tone="inherit" label="Salvando histórico" /> : <CalendarCheck size={18} />}
          Revisar e salvar
        </button>
      </form>
      {review && (
        <ConfirmDialog
          title="Revisar indicadores históricos"
          description={br(review.data.from) + ' a ' + br(review.data.to)}
          confirmText="Confirmar ajuste"
          disabled={!review.created && !review.updated}
          onDismiss={() => setReview(null)}
          onConfirm={apply}
        >
          <div className="space-y-3 mt-4 text-sm">
            <b>{review.eligible} dias elegíveis</b>
            <p>{counts(review)}</p>
            <p>Por dia · {describe(review.data.values)}</p>
            {!!review.updated && (
              <details open>
                <summary>Substituições</summary>
                <div className="max-h-36 overflow-auto">
                  {review.changes.map((c) => (
                    <p key={c.date}>
                      {br(c.date)} · {describe(c.before)} → {describe(review.data.values)}
                    </p>
                  ))}
                </div>
              </details>
            )}
            <p className="dh-card p-4 font-bold">Total a gravar · {describe(review.totals)}</p>
          </div>
        </ConfirmDialog>
      )}
    </details>
  );
}
