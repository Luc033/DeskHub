import { lazy, Suspense, useState } from 'react';
import {
  SlidersHorizontal,
  Bot,
  SquareTerminal,
  Users,
  KeyRound,
  ArrowRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { PasswordInput, InlineAlert } from '../../FormFeedback';
import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import PanelDialog from '../../shared/components/PanelDialog';
import { useRemoteList } from '../../shared/useRemoteList';
import { json, useGuard, useData } from './api';
import { Card, Load, Pages, Field, SaveBar } from './Widgets';
import './system.css';

const ConsoleSettings = lazy(() => import('../console/ConsoleSettings'));
const tabs = [
  ['geral', 'Geral', SlidersHorizontal, General],
  ['ia', 'IA Multi-Provider', Bot, AI],
  ['console', 'Console inferior', SquareTerminal, ConsoleSettings],
  ['usuarios', 'Usuários', Users, Accounts],
];

export default function SystemSettings({ system, selectSystem, navigate, user, ...props }) {
  const admin = user.role === 'admin';
  const visible = admin ? tabs : [tabs[2]];
  const [active, , , Content] = visible.find(([key]) => key === system) || visible[0];
  return (
    <div className="dh sys">
      <nav className="sys-tabs" aria-label="Sistema">
        {visible.map(([key, label, icon]) => {
          const Icon = icon;
          return (
            <button
              key={key}
              aria-current={active === key ? 'page' : undefined}
              onClick={() => active !== key && navigate(() => selectSystem(key))}
            >
              <Icon size={17} />
              {label}
            </button>
          );
        })}
      </nav>
      <Suspense fallback={<LoadingIndicator block label="Abrindo configuração" />}>
        <Content {...{ user, admin, ...props }} />
      </Suspense>
    </div>
  );
}

function General() {
  return (
    <div className="sys-empty">
      <SlidersHorizontal size={32} />
      <h3>Configurações gerais</h3>
      <p>Nenhum parâmetro global disponível no momento.</p>
    </div>
  );
}

const keys = { geminiKey: 'Gemini', openaiKey: 'ChatGPT', groqKey: 'Llama (Groq)' };
function AI({ onGuard, showToast }) {
  const source = useData('settings/ai');
  const [changes, set] = useState({}),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const dirty = !!Object.keys(changes).length;
  useGuard(onGuard, dirty, busy);
  function change(k, v) {
    const next = { ...changes, [k]: v };
    if (v === (k === 'systemPrompt' ? source.data.systemPrompt || '' : '')) delete next[k];
    set(next);
  }
  async function save() {
    wait(true);
    fail('');
    try {
      source.replace(await json('settings/ai', 'PUT', changes));
      set({});
      showToast('Configurações de IA salvas.');
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <Load source={source}>
      {(data) => (
        <fieldset className="sys-stack" disabled={busy}>
          <div className="sys-row justify-between">
            <h3>Ordem de prioridade</h3>
            <div className="sys-row">
              Gemini <ArrowRight size={15} /> OpenAI <ArrowRight size={15} /> Groq
            </div>
          </div>
          <p>
            Se uma consulta falhar, o próximo provedor configurado assume. O estado reflete
            classificações recentes.
          </p>
          <div className="sys-grid">
            {Object.entries(keys).map(([k, name], i) => {
              const saved = !!data[k],
                remove = changes[k] === null;
              const check = data.status?.[name];
              return (
                <Card
                  key={k}
                  icon={KeyRound}
                  title={i + 1 + ' · ' + ['Gemini', 'OpenAI', 'Groq'][i]}
                >
                  <span className="sys-chip" data-ok={check?.state === 'Disponível'}>
                    {remove
                      ? 'Remoção pendente'
                      : !saved
                        ? 'Não configurado'
                        : check?.state || 'Configurado'}
                  </span>
                  <label>
                    {saved ? 'Alterar credencial' : 'Credencial'}
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={changes[k] || ''}
                      maxLength={1024}
                      placeholder={saved ? '••••••••' : 'Chave de API'}
                      disabled={remove}
                      onChange={(e) => change(k, e.target.value)}
                    />
                  </label>
                  {saved && (
                    <button className="dh-btn" onClick={() => change(k, remove ? '' : null)}>
                      {remove ? 'Desfazer remoção' : 'Remover ao salvar'}
                    </button>
                  )}
                </Card>
              );
            })}
          </div>
          <Card icon={Bot} title="Prompt de classificação">
            <textarea
              aria-label="Prompt de classificação"
              rows={7}
              maxLength={2000}
              placeholder="Usar o prompt padrão do sistema"
              value={changes.systemPrompt ?? data.systemPrompt ?? ''}
              onChange={(e) => change('systemPrompt', e.target.value)}
            />
          </Card>
          <SaveBar {...{ busy, dirty, error, onSave: save }} />
        </fieldset>
      )}
    </Load>
  );
}

function Accounts({ user, showToast, onGuard }) {
  const { items, state, reload } = useRemoteList('/api/users');
  const [query, search] = useState(''),
    [page, go] = useState(1),
    [action, open] = useState(null);
  const rows = items.filter((u) =>
    (u.name + ' ' + u.email).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const current = Math.min(page, Math.ceil(rows.length / 10) || 1);
  return (
    <div className="sys-stack">
      <div className="sys-row justify-between">
        <h3>Usuários cadastrados</h3>
        <input
          type="search"
          aria-label="Pesquisar usuários"
          placeholder="Pesquisar nome ou e-mail"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            go(1);
          }}
        />
        <button className="dh-btn dh-primary" onClick={() => open({ kind: 'create' })}>
          <Plus size={17} />
          Novo usuário
        </button>
      </div>
      <Load
        source={{
          data: state === 'ready' && rows,
          error: state === 'failed' && { message: 'Falha ao consultar usuários.' },
          reload,
        }}
      >
        {() =>
          rows.length ? (
            <div className="sys-table">
              <table>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>Nível de acesso</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice((current - 1) * 10, current * 10).map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className="sys-chip">
                          {u.role === 'admin' ? 'Administrador' : 'Usuário'}
                        </span>
                      </td>
                      <td>
                        <div className="sys-row">
                          <button
                            aria-label={'Redefinir senha de ' + u.name}
                            className="dh-btn"
                            onClick={() => open({ kind: 'reset', u })}
                          >
                            <KeyRound size={16} />
                          </button>
                          {u.id !== user.id && (
                            <button
                              aria-label={'Excluir ' + u.name}
                              className="dh-btn dh-soft-delete"
                              onClick={() => open({ kind: 'delete', u })}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Nenhum usuário encontrado.</p>
          )
        }
      </Load>
      <Pages page={current} total={rows.length} size={10} on={go} />
      {action && (
        <AccountDialog
          {...action}
          onGuard={onGuard}
          close={() => open(null)}
          saved={(msg) => {
            open(null);
            reload();
            showToast(msg);
          }}
        />
      )}
    </div>
  );
}
function AccountDialog({ kind, u, close, saved, onGuard }) {
  const [form, set] = useState({ name: '', email: '', role: 'user', password: '' });
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  const create = kind === 'create',
    remove = kind === 'delete';
  const password = form.password;
  const valid =
    password.length >= 8 &&
    new TextEncoder().encode(password).length <= 72 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    /[^a-zA-Z0-9\s]/.test(password);
  useGuard(onGuard, Boolean(form.name || form.email || password || form.role !== 'user'), busy);
  function input(k) {
    return { value: form[k], onChange: (e) => set({ ...form, [k]: e.target.value }) };
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || (!remove && !valid)) return;
    wait(true);
    fail('');
    try {
      if (create) await json('users', 'POST', form);
      else if (remove) await json('users/' + u.id, 'DELETE');
      else await json('users/' + u.id + '/reset-password', 'PUT', { newPassword: password });
      saved(create ? 'Usuário cadastrado.' : remove ? 'Usuário excluído.' : 'Senha redefinida.');
    } catch (err) {
      fail(err.message);
      wait(false);
    }
  }
  return (
    <PanelDialog
      icon={remove ? Trash2 : create ? Users : KeyRound}
      busy={busy}
      danger={remove}
      onDismiss={close}
      title={create ? 'Novo usuário' : remove ? 'Excluir usuário?' : 'Redefinir senha'}
      description={
        create
          ? 'Defina os dados de acesso à instalação.'
          : remove
            ? 'A conta de ' + u.name + ' e seus dados serão excluídos permanentemente.'
            : 'Crie uma senha provisória para ' + u.name + '.'
      }
    >
      {(dismiss) => (
        <form className="sys sys-stack" onSubmit={submit} autoComplete="off">
          {create && (
            <>
              <label>
                Nome
                <input required minLength={3} maxLength={50} data-initial {...input('name')} />
              </label>
              <label>
                E-mail
                <input
                  type="email"
                  autoComplete="off"
                  required
                  maxLength={254}
                  {...input('email')}
                />
              </label>
              <Field
                label="Nível de acesso"
                value={form.role}
                options={{ user: 'Usuário', admin: 'Administrador' }}
                on={(role) => set({ ...form, role })}
              />
            </>
          )}
          {!remove && (
            <>
              <label>
                Senha
                <PasswordInput required autoComplete="new-password" {...input('password')} />
              </label>
              <p aria-live="polite">
                {valid
                  ? 'Senha válida.'
                  : 'Use ao menos 8 caracteres, maiúscula, minúscula, número e símbolo. Máximo de 72 bytes.'}
              </p>
            </>
          )}
          <InlineAlert>{error}</InlineAlert>
          <div className="sys-row justify-end">
            <button type="button" disabled={busy} onClick={dismiss} className="dh-btn">
              Cancelar
            </button>
            <button
              className={'dh-btn ' + (remove ? 'dh-delete' : 'dh-primary')}
              disabled={busy || (!remove && !valid)}
            >
              {busy ? (
                <LoadingIndicator tone="inherit" label="Salvando" />
              ) : create ? (
                'Cadastrar usuário'
              ) : remove ? (
                'Excluir usuário'
              ) : (
                'Redefinir senha'
              )}
            </button>
          </div>
        </form>
      )}
    </PanelDialog>
  );
}
