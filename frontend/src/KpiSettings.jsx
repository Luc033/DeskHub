import { useState, useEffect } from 'react';

async function requestSettings(options) {
  const response = await fetch('/api/settings/kpi', options);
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

export default function KpiSettings() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    requestSettings({ signal: controller.signal })
      .then(setData)
      .catch((error) => {
        if (!controller.signal.aborted)
          setMessage(failureMessage(error, 'Erro ao carregar as metas. Verifique a conexão com o servidor.'));
      });
    return () => controller.abort();
  }, [attempt]);

  if (!data) return (
    <div className="space-y-4 dark:text-slate-100">
      <h2 className="text-xl font-bold">Metas de KPI</h2>
      <p role="status">{message || 'Carregando metas…'}</p>
      {message && (
        <button
          type="button"
          className="rounded-xl bg-[#175676] px-4 py-3 font-semibold text-white"
          onClick={() => {
            setMessage('');
            setAttempt((n) => n + 1);
          }}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );

  async function save(values) {
    setSaving(true);
    setMessage('');
    try {
      const saved = await requestSettings({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      setData({ ...data, ...saved });
      setRevision((n) => n + 1);
      setMessage('Configurações salvas.');
    } catch (error) {
      setMessage(failureMessage(error, 'Não foi possível salvar. Confira os valores e tente novamente.'));
    } finally {
      setSaving(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minutes = Number(form.get('hours')) * 60 + Number(form.get('minutes'));
    if (minutes > 1440) return setMessage('O limite máximo é 24h00.');
    save({
      dailyCallTarget: Number(form.get('calls')),
      dailyTicketTarget: Number(form.get('tickets')),
      attendanceRateTarget: Number(form.get('rate')),
      dailyPauseLimitMins: minutes,
    });
  }

  function field(name, label, value, max, step = 1) {
    return (
      <label className="grid gap-2 text-sm font-medium">
        {label}
        <input
          className="w-full rounded-xl border border-slate-300 p-3 dark:bg-slate-900 dark:border-slate-600"
          type="number"
          required
          name={name}
          min="0"
          max={max}
          step={step}
          defaultValue={value}
        />
      </label>
    );
  }
  return (
    <form
      key={revision}
      onSubmit={submit}
      className="space-y-6 rounded-2xl bg-white p-6 dark:bg-slate-800 dark:text-slate-100"
    >
      <h2 className="text-xl font-bold">Metas de KPI</h2>
      <p className="text-sm text-slate-500 dark:text-slate-300">
        Suas metas atuais também se aplicam aos períodos anteriores. Os resultados registrados permanecem
        iguais.
      </p>
      <fieldset disabled={saving} className="grid gap-5 sm:grid-cols-2">
        {field('calls', 'Meta diária de ligações', data.dailyCallTarget, 10000)}
        {field('tickets', 'Meta diária de tickets', data.dailyTicketTarget, 10000)}
        {field('rate', 'Meta de atendimento (%)', data.attendanceRateTarget, 100, 0.01)}
        <div className="grid grid-cols-2 gap-3">
          {field('hours', 'Pausa diária (h)', Math.floor(data.dailyPauseLimitMins / 60), 24)}
          {field('minutes', 'Minutos', data.dailyPauseLimitMins % 60, 59)}
        </div>
        <button className="rounded-xl bg-[#175676] text-white px-4 py-3 font-semibold">
          Salvar configurações
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Restaurar as metas padrão?')) save(data.defaults);
          }}
        >
          Restaurar padrões
        </button>
      </fieldset>
      <p role="status">{message}</p>
    </form>
  );
}
