import { LoadingIndicator } from '../../../shared/components/LoadingIndicator';
import {sessionMarker} from '../../../lib/api.js';
import { useState, useRef, useEffect, useEffectEvent } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import SolidIcon from '../editor/images/SolidIcon';
import CompanyDetailsDialog from './CompanyDetailsDialog';
import { apiCall } from '../../../lib/api';
import { isValidCNPJ, normalizeCNPJ } from '../../../lib/cnpj';
const absent = 'Dados cadastrais não encontrados';
const paused = 'Consulta temporariamente pausada';
const failed = 'Consulta temporariamente indisponível';
async function call(path, body, signal) {
  const response = await apiCall('/api/' + path, {
    signal,
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw { ...data, status: response.status };
  return data;
}
export default function CompanyIdentity({ form, context, auto, blocked, finalized, save, notify }) {
  const [state, set] = useState({});
  const [detail, show] = useState(null);
  const active = useRef(null);
  const requested = useRef(false);
  const cnpj = normalizeCNPJ(form.cnpj);
  const valid = cnpj && isValidCNPJ(cnpj);
  const id = form.cnpjSnapshotId;
  const cooldown = Boolean(state.retryAt);
  useEffect(() => {
    if (!state.retryAt) return;
    let timer;
    function check() {
      const remaining = state.retryAt - Date.now();
      if (remaining <= 0) set((prev) => ({ ...prev, retryAt: 0 }));
      else timer = setTimeout(check, Math.min(remaining, 2147483647));
    }
    timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [state.retryAt]);
  async function load(read = false) {
    if (!valid || blocked || active.current || cooldown) return;
    requested.current = true;
    const controller = new AbortController();
    active.current = controller;
    const signal = controller.signal;
    const token = sessionMarker();
    const stale = () => signal.aborted || token !== sessionMarker();
    set({ loading: true });
    try {
      if (read) {
        const data = await call('cnpj/snapshots/' + encodeURIComponent(id), undefined, signal);
        if (stale()) return;
        if (data.cnpj !== cnpj) throw { status: 404 };
        show(data);
        set({});
        return;
      }
      const data = await call('cnpj/lookup', { cnpj }, signal);
      if (stale() || data.cnpj !== cnpj) return;
      const association = finalized
        ? await call(
            'attendances/' + encodeURIComponent(context.id) + '/complement',
            { snapshotId: data.snapshotId },
            signal,
          )
        : null;
      if (stale()) return;
      save(data, association);
      set({});
      notify(
        data.companyName
          ? 'Cadastro consultado com sucesso!'
          : 'Cadastro parcial. Razão social não informada.',
        data.companyName ? 'success' : 'warn',
      );
    } catch (e) {
      if (stale()) return;
      if (read && e.status === 404 && !finalized) save(null);
      const retryAt = Date.parse(e.retryAt) || 0;
      const message = read
        ? 'Cadastro salvo indisponível'
        : e.status === 404
          ? absent
          : e.status === 400
            ? 'CNPJ recusado pela BrasilAPI'
            : retryAt || e.status === 429
              ? paused
              : failed;
      const reason =
        message +
        (retryAt ? ' · Tente novamente após ' + new Date(retryAt).toLocaleString('pt-BR') : '');
      set({ message, reason, retryAt });
      notify(reason, e.status === 404 || retryAt ? 'warn' : 'error');
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  const initial = useEffectEvent(() => {
    if (!requested.current) load();
  });
  useEffect(() => {
    const timer = auto && valid && !id && !blocked && !finalized ? setTimeout(initial, 800) : null;
    return () => {
      clearTimeout(timer);
      active.current?.abort();
      active.current = null;
    };
  }, [auto, valid, id, blocked, finalized]);
  const warning = !valid || state.message || !form.companyName;
  const text = !cnpj
    ? 'Sem CNPJ'
    : !valid
      ? 'CNPJ inválido'
      : state.loading
        ? 'Consultando dados cadastrais…'
        : form.companyName ||
          state.message ||
          (id ? 'Razão social não informada' : 'Razão social indisponível');
  const action = id
    ? 'Consultar informações cadastrais'
    : state.message
      ? 'Tentar novamente'
      : 'Consultar cadastro';
  return (
    <div className="flex items-center gap-1 min-w-0 max-sm:order-last max-sm:basis-full">
      <span
        aria-live="polite"
        title={text}
        className={
          'truncate text-sm font-bold ' +
          (!cnpj ? 'text-slate-500 dark:text-slate-400' : warning ? 'italic text-amber-800 dark:text-amber-300' : 'text-slate-700 dark:text-slate-100')
        }
      >
        {state.loading ? form.companyName : text}
      </span>
      {valid && (
        <span className="shrink-0" title={state.reason || action}>
          <button
            type="button"
            aria-label={action}
            disabled={!!(state.loading || cooldown || blocked)}
            onClick={() => load(Boolean(id))}
            className="p-2 rounded-lg hover:bg-teal-100 dark:hover:bg-slate-700 text-teal-700 dark:text-teal-300 disabled:opacity-60"
          >
            {state.loading ? (
              <LoadingIndicator size="xs" tone="inherit" label="Consultando dados cadastrais" />
            ) : id ? (
              <SolidIcon icon={Info} />
            ) : (
              <RefreshCw size={16} />
            )}
          </button>
        </span>
      )}
      {detail && (
        <CompanyDetailsDialog
          snapshot={detail}
          attached={context.complement ? context.attached : null}
          onClose={() => show(null)}
        />
      )}
    </div>
  );
}
