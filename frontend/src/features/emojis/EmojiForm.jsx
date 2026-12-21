import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import { useState, useRef, useLayoutEffect } from 'react';
import { Smile, X, Search, Save } from 'lucide-react';
import PanelDialog from '../../shared/components/PanelDialog';
import { useCatalog, fold } from './catalog';
import { destination } from './destination';
import groups from './groups.json';
import Symbol, { Notice } from './Symbol';
const colors = [
  'neutral',
  '#64748B',
  '#16A34A',
  '#175676',
  '#1FA697',
  '#D97706',
  '#DC2626',
  '#6A2C70',
  '#DB2777',
  '#2563EB',
  '#EA580C',
];
function lowContrast(color) {
  if (!/^#[\da-f]{6}$/i.test(color)) return false;
  const l = color
    .slice(1)
    .match(/../g)
    .reduce(
      (s, v, i) =>
        s +
        [0.2126, 0.7152, 0.0722][i] *
          ((parseInt(v, 16) / 255 + 0.055) / 1.055) ** 2.4,
      0,
    );
  return l > 0.3 || l < 0.14;
}
export default function EmojiForm({ item, onClose }) {
  const { visuals, version, save, items } = useCatalog();
  const [opened] = useState(version);
  const [name, setName] = useState(item?.name ?? ''),
    [value, setValue] = useState(item?.value ?? ''),
    [command, setCommand] = useState(item?.command ?? '');
  const [appearance, setAppearance] = useState({}),
    [query, setQuery] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [discard, setDiscard] = useState(false);
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current,
      prev = document.activeElement;
    el.showModal();
    el.querySelector('input').focus();
    return () => {
      el.close();
      prev?.focus({ preventScroll: true });
    };
  }, []);
  const url = destination(value),
    suggested = visuals.get(url) ?? item;
  const previewIcon =
      appearance.previewIcon ?? suggested?.previewIcon ?? 'Image',
    previewColor =
      appearance.previewColor ?? suggested?.previewColor ?? 'neutral';
  const visual = { previewIcon, previewColor, destination: url, value };
  const dirty =
    name !== (item?.name ?? '') ||
    value !== (item?.value ?? '') ||
    command !== (item?.command ?? '') ||
    Object.keys(appearance).length;
  function cancel() {
    if (!busy) {
      if (dirty) setDiscard(true);
      else onClose(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await save(
        item,
        {
          name,
          command: command || (item?.command === '' ? '' : null),
          value,
          ...(url ? { previewIcon, previewColor } : {}),
        },
        '',
        opened ?? version,
      );
      onClose(true);
    } catch (err) {
      setError(err.message);
      const field = /comando|command/i.test(err.message)
        ? 'command'
        : /name/.test(err.message)
          ? 'name'
          : /value/.test(err.message)
            ? 'value'
            : null;
      if (field)
        requestAnimationFrame(() =>
          ref.current?.querySelector('[name=' + field + ']')?.focus(),
        );
      setBusy(false);
    }
  }
  const shared =
    url &&
    (visuals.has(url) ||
      items.some((i) => i.id !== item?.id && i.destination === url));
  return (
    <dialog
      className="em-dialog"
      aria-label={item ? 'Editar emoji' : 'Novo emoji'}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form onSubmit={submit}>
        <header>
          <span className="em-tile">
            <Smile />
          </span>
          <div className="flex-1">
            <h2>{item ? 'Editar emoji' : 'Novo emoji'}</h2>
            <p>O código original será inserido na tratativa.</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={cancel}>
            <X />
          </button>
        </header>
        <div className="em-content">
          <Notice />
          <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
            <label>
              Nome ou descrição
              <input
                required
                name="name"
                value={name}
                placeholder="Ex. Preferências"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Comando de atalho
              <span className="relative block">
                <span className="absolute left-3 top-2.5">:</span>
                <input
                  style={{ paddingLeft: 22 }}
                  placeholder="preferencias"
                  name="command"
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                />
              </span>
            </label>
          </div>
          <label>
            Código Markdown original
            <textarea
              required
              className="font-mono"
              rows={2}
              placeholder="![preferencias](images/cog.png)"
              name="value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          {value && !url && (
            <p>
              Texto literal ou Unicode. A aparência personalizada se aplica a
              uma imagem Markdown.
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <b>Ícone visual</b>
            {url && (
              <button
                type="button"
                className="text-xs underline"
                onClick={() => setAppearance({})}
              >
                Desfazer escolha
              </button>
            )}
            <div className="relative w-3/5">
              <Search className="absolute top-3 left-3" size={15} />
              <input
                style={{ paddingLeft: 34 }}
                type="search"
                aria-label="Buscar símbolos"
                placeholder="Buscar ícone ou categoria"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div
            className="em-grid"
            onKeyDown={(e) => {
              const col = getComputedStyle(
                  e.currentTarget,
                ).gridTemplateColumns.split(' ').length,
                step = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowDown: col,
                  ArrowUp: -col,
                }[e.key];
              if (step) {
                e.preventDefault();
                const nodes = [...e.currentTarget.children];
                nodes[nodes.indexOf(e.target) + step]?.focus();
              }
            }}
          >
            {Object.entries(groups).flatMap(([group, entries]) =>
              Object.entries(entries)
                .filter(([k, title]) =>
                  fold(group + ' ' + k + ' ' + title).includes(fold(query)),
                )
                .map(([k, title]) => (
                  <button
                    type="button"
                    key={k}
                    data-symbol={k}
                    aria-pressed={previewIcon === k}
                    title={group + ' - ' + title}
                    aria-label={title}
                    onClick={() =>
                      setAppearance({ ...appearance, previewIcon: k })
                    }
                  >
                    <Symbol item={{ previewIcon: k, previewColor }} />
                  </button>
                )),
            )}
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <b className="mr-2">Cor</b>
            {colors.map((c) => (
              <button
                key={c}
                className="em-swatch"
                type="button"
                title={c === 'neutral' ? 'Neutra' : c}
                aria-pressed={c === previewColor}
                style={{ background: c === 'neutral' ? 'currentColor' : c }}
                onClick={() =>
                  setAppearance({ ...appearance, previewColor: c })
                }
              />
            ))}
            <input
              aria-label="Cor personalizada"
              type="color"
              value={previewColor.startsWith('#') ? previewColor : '#64748B'}
              onChange={(e) =>
                setAppearance({ ...appearance, previewColor: e.target.value })
              }
            />
          </div>
          {lowContrast(previewColor) && (
            <p>
              Contraste baixo em um dos temas. Confira a prévia ou escolha outra
              cor.
            </p>
          )}
          <div className="em-preview">
            <div className="flex items-center justify-between">
              <b>Prévia</b>
              <span className="flex gap-1">
                {url && (
                  <>
                    <span
                      title="Tema claro"
                      className="em-light rounded bg-white p-2"
                    >
                      <Symbol item={visual} size={16} />
                    </span>
                    <span
                      title="Tema escuro"
                      className="dark rounded bg-slate-900 p-2"
                    >
                      <Symbol item={visual} size={16} />
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="my-1 flex items-center gap-2">
              Acesse o menu <Symbol item={visual} size={16} /> para continuar.
            </div>
            <code>{value || 'Seu código aparecerá aqui'}</code>
          </div>
          {shared && (
            <p>
              Este destino já possui uma referência. A aparência vale para todas
              as ocorrências, inclusive antigas.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="px-5 py-2 text-red-600">
            {error}
          </p>
        )}
        <footer>
          <button type="button" onClick={cancel}>
            Cancelar
          </button>
          <button className="em-primary" disabled={busy || !version}>
            {busy ? <LoadingIndicator tone="inherit" label="" /> : <Save size={16} />}
            {busy ? 'Salvando…' : item ? 'Atualizar' : 'Salvar'}
          </button>
        </footer>
      </form>
      {discard && (
        <PanelDialog
          title="Descartar alterações?"
          description="Você perderá as alterações deste emoji."
          icon={Smile}
          onDismiss={() => setDiscard(false)}
        >
          {(close) => (
            <div className="dh-actions">
              <button className="dh-btn" type="button" onClick={close}>
                Continuar editando
              </button>
              <button
                className="dh-btn dh-delete"
                type="button"
                onClick={() => onClose(false)}
              >
                Descartar
              </button>
            </div>
          )}
        </PanelDialog>
      )}
    </dialog>
  );
}
