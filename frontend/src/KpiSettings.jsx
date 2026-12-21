import { Skeleton, LoadingIndicator } from './shared/components/LoadingIndicator';
import {request as apiRequest} from './lib/api.js';
import { createElement } from "react";
import { useState, useEffect } from 'react';

async function requestSettings(options) {
  const response = await apiRequest('/api/settings/kpi', options);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw Object.assign(new Error(), { code: error?.code });
  }
  return response.json();
}

function failureMessage(error, fallback) {
  if (error.code === 'KPI_SCHEMA_OUTDATED')
    return 'O banco de dados das metas precisa de atualização. Solicite ao administrador a aplicação das migrations do DeskHub.';
  if (error.code === 'KPI_CLIENT_OUTDATED')
    return 'O servidor precisa atualizar o cliente Prisma. Solicite ao administrador que reinicie o backend atualizado.';
  return fallback;
}

import {
  ChartNoAxesColumn,
  PhoneCall,
  Ticket,
  Target,
  Coffee,
  Info,
  RotateCcw,
  Check,
  CheckCircle2,
  AlertCircle,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import PanelDialog from './shared/components/PanelDialog';

const limits = { calls: 10000, tickets: 10000, rate: 100, hours: 24, minutes: 59 };
const goals = [
  [PhoneCall, 'Meta diária de ligações', 'Quantidade de ligações atendidas por dia.', ['calls']],
  [Ticket, 'Meta diária de tickets', 'Quantidade de tickets respondidos por dia.', ['tickets']],
  [Target, 'Meta de atendimento', 'Percentual mínimo de ligações atendidas.', ['rate']],
  [Coffee, 'Limite diário de pausas', 'Tempo máximo de pausas por dia.', ['hours', 'minutes']],
];
const units = { rate: '%', hours: 'h', minutes: 'min' };
function toFields(data) {
  return {
    calls: String(data.dailyCallTarget),
    tickets: String(data.dailyTicketTarget),
    rate: String(data.attendanceRateTarget).replace('.', ','),
    hours: String(Math.floor(data.dailyPauseLimitMins / 60)),
    minutes: String(data.dailyPauseLimitMins % 60),
  };
}
function parse(name, value) {
  if (!(name === 'rate' ? /^\d+(?:[.,]\d{1,2})?$/ : /^\d+$/).test(value)) return NaN;
  const n = Number(value.replace(',', '.'));
  return n <= limits[name] ? n : NaN;
}

import KpiHistory from './KpiHistory';
export default function KpiSettings({ onGuard, showToast }) {
  const [data, setData] = useState(null);
  const [fields, setFields] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [restore, setRestore] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    requestSettings({ signal: ctl.signal })
      .then((row) => {
        if (!ctl.signal.aborted) {
          setFields(toFields(row));
          setData(row);
        }
      })
      .catch((e) => {
        if (!ctl.signal.aborted)
          setError(failureMessage(e, 'Erro ao carregar as metas. Verifique a conexão com o servidor.'));
      });
    return () => ctl.abort();
  }, [attempt]);
  const values = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, parse(k, v)]));
  const valid = Object.values(values).every(Number.isFinite);
  const dirty = !!data && Object.entries(toFields(data)).some(([k, v]) => parse(k, v) !== values[k]);
  useEffect(() => {
    onGuard(saving ? 'saving' : dirty ? 'dirty' : '');
    function prevent(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    if (dirty || saving) window.addEventListener('beforeunload', prevent);
    return () => {
      onGuard('');
      window.removeEventListener('beforeunload', prevent);
    };
  }, [dirty, saving, onGuard]);
  function update(name, value) {
    setError('');
    setSuccess(false);
    const next = { ...fields, [name]: value };
    if (parse('hours', next.hours) === 24) next.minutes = '0';
    setFields(next);
  }
  async function save(body) {
    if (saving) return;
    setError('');
    setSaving(true);
    setSuccess(false);
    try {
      const row = await requestSettings({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setData({ ...data, ...row });
      setFields(toFields(row));
      setSuccess(true);
    } catch (e) {
      setError(failureMessage(e, 'Não foi possível salvar. Tente novamente.'));
    } finally {
      setSaving(false);
    }
  }
  const Feedback = error || dirty ? AlertCircle : CheckCircle2;
  return (
    <section className="dh dh-goals space-y-6">
      <div className="flex gap-5 items-center">
        <div className="shrink-0 bg-gradient-to-br from-teal-600 to-sky-900 rounded-2xl p-3.5 text-white">
          <ChartNoAxesColumn size={32} strokeWidth={3} />
        </div>
        <div>
          <h2 className="text-2xl sm:text-3xl tracking-tight font-bold">Metas de KPI</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Configure suas metas pessoais de atendimento e indicadores.
          </p>
        </div>
      </div>
      {!data ? (
        error ? (
          <div role="alert">
            {error}
            <button
              className="dh-btn ml-3"
              onClick={() => {
                setError('');
                setAttempt(attempt + 1);
              }}
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <div role="status" className="dh-grid grid grid-cols-2 gap-4">
            <span className="sr-only">Carregando metas…</span>
            {goals.map(([, title]) => (
              <Skeleton key={title} />
            ))}
          </div>
        )
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty && valid)
              save({
                dailyCallTarget: values.calls,
                dailyTicketTarget: values.tickets,
                attendanceRateTarget: values.rate,
                dailyPauseLimitMins: values.hours * 60 + values.minutes,
              });
          }}
        >
          <div className="flex gap-4 items-center rounded-xl border border-blue-100 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:border-blue-900 dark:text-blue-100 px-5 py-4 text-sm">
            <Info className="shrink-0" size={26} />
            <p className="border-l border-blue-300 pl-4">
              <strong>Suas metas atuais também se aplicam aos períodos anteriores.</strong> Os resultados
              registrados permanecem iguais.
            </p>
          </div>
          <fieldset disabled={saving} className="dh-grid grid grid-cols-2 gap-4 min-w-0">
            {goals.map(([Icon, title, hint, names]) => (
              <div className="dh-card dh-goal" key={title}>
                <Icon className="dh-watermark" size={125} aria-hidden="true" />
                <div className="dh-symbol">
                  {createElement(Icon, {size:38})}
                </div>
                <div className="relative flex-1 min-w-0">
                  <h3>{title}</h3>
                  <p>{hint}</p>
                  <div className="flex gap-2">
                    {names.map((name) => {
                      const label = name === 'hours' ? 'Horas' : name === 'minutes' ? 'Minutos' : title;
                      const disabled = name === 'minutes' && values.hours === 24;
                      const invalid = !Number.isFinite(values[name]);
                      return (
                        <div key={name} className="min-w-0 flex-1">
                          <div className="dh-value">
                            <input
                              aria-label={label}
                              inputMode={name === 'rate' ? 'decimal' : 'numeric'}
                              name={name}
                              disabled={disabled}
                              value={fields[name]}
                              aria-invalid={invalid}
                              aria-describedby={invalid ? name + '-error' : undefined}
                              onChange={(e) => update(name, e.target.value)}
                            />
                            {units[name]}
                            <span>
                              {[1, -1].map((step) => {
                                const Arrow = step > 0 ? ChevronUp : ChevronDown;
                                return (
                                  <button
                                    type="button"
                                    key={step}
                                    aria-label={(step > 0 ? 'Aumentar ' : 'Diminuir ') + label}
                                    disabled={
                                      disabled ||
                                      (step === 1 ? values[name] >= limits[name] : values[name] <= 0)
                                    }
                                    onClick={() =>
                                      update(
                                        name,
                                        String(
                                          Math.max(
                                            0,
                                            Math.min(
                                              limits[name],
                                              Math.round(((values[name] || 0) + step) * 100) / 100,
                                            ),
                                          ),
                                        ).replace('.', ','),
                                      )
                                    }
                                  >
                                    <Arrow size={19} />
                                  </button>
                                );
                              })}
                            </span>
                          </div>
                          {invalid && (
                            <small
                              role="alert"
                              id={name + '-error'}
                              className="text-red-600 dark:text-red-300"
                            >
                              Use {name === 'rate' ? 'até duas casas decimais' : 'um inteiro'} entre 0 e{' '}
                              {limits[name]}.
                            </small>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </fieldset>
          <div className="dh-card flex flex-wrap items-center gap-3 p-4">
            <div
              role="status"
              className={
                'flex items-center gap-2 mr-auto text-sm font-semibold ' +
                (saving
                  ? ''
                  : error
                    ? 'text-red-600 dark:text-red-300'
                    : dirty
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300')
              }
            >
              {saving ? <LoadingIndicator tone="inherit" label="" /> : <Feedback className={success ? 'dh-success' : ''} size={20} />}
              {saving
                ? 'Salvando configurações...'
                : error ||
                  (dirty
                    ? 'Alterações não salvas'
                    : success
                      ? 'Configurações salvas com sucesso'
                      : 'Todas as alterações salvas')}
            </div>
            <button className="dh-btn" disabled={saving} type="button" onClick={() => setRestore(true)}>
              <RotateCcw size={18} />
              Restaurar padrões
            </button>
            <button className="dh-btn dh-primary" disabled={saving || !valid || !dirty}>
              <Check size={19} />
              Salvar configurações
            </button>
          </div>
        </form>
      )}
      {restore && (
        <PanelDialog
          icon={RotateCcw}
          title="Restaurar metas padrão?"
          description="Suas metas pessoais serão substituídas pelos valores abaixo."
          onDismiss={() => setRestore(false)}
        >
          {(close) => (
            <>
              <div className="dh-card p-5 mt-5 text-center">
                {data.defaults.dailyCallTarget} ligações · {data.defaults.dailyTicketTarget} tickets ·{' '}
                {data.defaults.attendanceRateTarget.toLocaleString('pt-BR')}% de atendimento ·{' '}
                {data.defaults.dailyPauseLimitMins} minutos de pausa
              </div>
              <div className="dh-actions">
                <button className="dh-btn" data-initial onClick={close}>
                  Cancelar
                </button>
                <button
                  className="dh-btn dh-primary"
                  onClick={() => {
                    setRestore(false);
                    save(data.defaults);
                  }}
                >
                  Restaurar padrões
                </button>
              </div>
            </>
          )}
        </PanelDialog>
      )}
      <KpiHistory showToast={showToast}/>
    </section>
  );
}
