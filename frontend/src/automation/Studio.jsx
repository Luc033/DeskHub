import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { useState, useEffect } from 'react';
import { Bot, Zap, MessageSquare, FileText, Smile, Route, Link, Braces } from 'lucide-react';
import Messages from '../Messages';
import Shortcuts from '../Shortcuts';
import Links from '../Links';
import Emojis from '../Emojis';
import { newDraftId } from '../lib/attendanceDraftStorage';
import Descriptions, {
  ShortcutForm,
} from '../features/attendances/description/DescriptionShortcutSettings';
import Builder from './Builder';
import Variables from './Variables';
import { studio } from './client';
import './studio.css';

function presetDraft(preset) {
  if (!preset || preset.id) return preset;
  return { ...preset, id: newDraftId(), pending: true };
}
const tabs = {
  Automações: [Builder, Zap],
  Mensagens: [Messages, MessageSquare],
  Descrições: [Descriptions, FileText],
  Emojis: [Emojis, Smile],
  Rotas: [Shortcuts, Route],
  Links: [Links, Link],
  Variáveis: [Variables, Braces],
};
export default function Studio({ navigate, onGuard, showToast, initial }) {
  const [tab, show] = useState('Automações'),
    [preset, bind] = useState(() => presetDraft(initial)),
    [editing, edit] = useState(false),
    [lib, set] = useState(null),
    [error, report] = useState(''),
    [busy, lock] = useState(false);
  const Component = tabs[tab][0];
  useEffect(() => {
    let current = true;
    if ([Builder, Variables].includes(Component))
      studio()
        .then((d) => {
          if (current) set(d);
        })
        .catch(() => {
          if (current) report('Não foi possível consultar as automações.');
        });
    return () => {
      current = false;
    };
  }, [Component]);
  function open(name, p) {
    if (tab === name) return;
    navigate(() => {
      set(null);
      report('');
      show(name);
      bind(presetDraft(p));
    });
  }
  async function save(changes) {
    if (busy) return;
    lock(true);
    report('');
    try {
      const { version, revision, vars, flows, bindings } = lib;
      const clean = Object.fromEntries(
        Object.entries(bindings).filter(
          ([key, v]) =>
            key.startsWith('tratativa-') || lib.hub.some((x) => x.id === key && x.text === v.text),
        ),
      );
      let newPreset;
      if (preset?.pending && changes.flows) {
        if (
          !changes.flows.some(
            ({ draft }) => draft.trigger === 'shortcut' && draft.shortcut === preset.id,
          )
        ) {
          throw Error('Vincule o atalho em rascunho no bloco Início para salvar os dois.');
        }
        newPreset = { ...preset };
        delete newPreset.pending;
      }
      const data = await studio({
        newPreset,
        version,
        revision,
        vars,
        flows: flows.map((x) => ({ draft: x.draft })),
        bindings: clean,
        ...changes,
      });
      if (newPreset) bind(newPreset);
      set(data);
      showToast('Configuração salva.');
      return data;
    } catch (e) {
      report(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div>
      <header className="dh-studio-heading">
        <Bot />
        <div>
          <h2>Automações e Hub</h2>
          <p>Configure fluxos e organize os conteúdos dos atendimentos.</p>
        </div>
      </header>
      <nav className="dh-tabs">
        {Object.entries(tabs).map(([name, pair]) => {
          const Icon = pair[1];
          return (
            <button key={name} aria-pressed={name === tab} onClick={() => open(name)}>
              <Icon size={17} />
              {name}
            </button>
          );
        })}
      </nav>
      {preset?.pending && (
        <div className="flex items-center gap-3 py-2 text-sm">
          <strong>Atalho em rascunho - {preset.name}</strong>
          <button className="dh-btn" disabled={busy || !lib} onClick={() => edit(true)}>
            Editar atalho
          </button>
          {editing && (
            <ShortcutForm
              initial={preset}
              rows={lib.presets}
              dismiss={() => edit(false)}
              save={async (next) => bind(next)}
            />
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-300">
          {error}
        </p>
      )}
      {[Builder, Variables].includes(Component) ? (
        lib ? (
          <div className="dh-studio" aria-busy={busy}>
            {busy && <LoadingIndicator label="Salvando automações" />}
            <Component
              {...{ preset, save, guard: onGuard, busy }}
              lib={preset?.pending ? { ...lib, presets: [...lib.presets, preset] } : lib}
            />
          </div>
        ) : (
          !error && <LoadingIndicator block size="lg" label="Carregando automações" />
        )
      ) : (
        <Component
          toast={showToast}
          showToast={showToast}
          searchQuery=""
          automate={(p) => open('Automações', p)}
        />
      )}
    </div>
  );
}
