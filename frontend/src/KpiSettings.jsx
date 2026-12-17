import { useState, useEffect } from 'react';

export default function KpiSettings() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    fetch('/api/settings/kpi')
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setData)
      .catch(() => setMessage('Erro ao carregar as metas.'));
  }, []);
  if (!data) return <p role="status">{message || 'Carregando metas…'}</p>;

  async function save(values) {
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/settings/kpi', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error();
      setData({ ...data, ...(await response.json()) });
      setRevision((n) => n + 1);
      setMessage('Configurações salvas.');
    } catch {
      setMessage('Não foi possível salvar. Confira os valores e tente novamente.');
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
