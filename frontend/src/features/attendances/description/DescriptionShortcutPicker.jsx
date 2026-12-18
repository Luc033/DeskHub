import { useLayoutEffect, useRef, useState } from 'react';
import { Zap, ChevronDown, Keyboard } from 'lucide-react';
import { maskCNPJ } from '../../../lib/cnpj';
import { groups, digits, available, ordered, keyLabel } from './descriptionShortcuts';
import { ticketText } from './keyboard';
import useAttendanceKeyboardShortcuts from './useAttendanceKeyboardShortcuts';
import useDescriptionShortcuts from './useDescriptionShortcuts';
import './description.css';

const help =
  'Alt esquerdo + D: focar descrição. Mantenha Alt e use Num 0–9, com Shift ou Ctrl + Shift para os outros grupos. Ctrl + Alt esquerdo + C: tratativa, V: anotações, F: CNPJ, G: ticket. Ctrl + Shift + Enter: finalizar.';

export default function DescriptionShortcutPicker({
  input,
  type,
  form,
  change,
  readOnly,
  blocked,
  finish,
  copy,
  notify,
}) {
  const { rows, error, loading, reload } = useDescriptionShortcuts(!readOnly);
  const [group, setGroup] = useState('none');
  const [index, select] = useState(0);
  const [open, toggle] = useState(false);
  const [undo, remember] = useState(null);
  const button = useRef(null),
    menu = useRef(null);
  const items = available(rows, type);
  const visible = ordered(items, group);

  function switchGroup(next) {
    setGroup(next);
    select(0);
  }
  function close() {
    if (menu.current?.matches(':popover-open')) menu.current.hidePopover();
    switchGroup('none');
    toggle(false);
  }
  function focus() {
    const field = input.current;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }
  function insert(item) {
    if (!item) {
      notify(
        error || (loading ? 'Carregando atalhos…' : 'Não há descrição disponível para esta combinação.'),
        'warning',
      );
      return;
    }
    remember(form.descricao ? { before: form.descricao, after: item.description } : null);
    change(item.description);
    close();
    requestAnimationFrame(() => {
      if (input.current && !document.querySelector('dialog[open]')) focus();
    });
  }
  function run({ action, group: physical, digit }) {
    if (!action) return switchGroup(physical);
    if (action === 'ArrowLeft' || action === 'ArrowRight') {
      const ids = Object.keys(groups);
      const step = action === 'ArrowRight' ? 1 : -1;
      const next = ids[(ids.indexOf(group) + step + ids.length) % ids.length];
      switchGroup(next);
      return;
    }
    if (action === 'focus') return focus();
    if (action === 'close') {
      close();
      button.current.focus();
      return;
    }
    if (action === 'pick')
      return insert(items.find((r) => r.modifier === physical && r.digit === digit));
    if (action === 'choose') return insert(visible[index]);
    if (action.startsWith('Arrow')) {
      if (visible.length)
        select((index + (action === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length);
      return;
    }
    if (action === 'finish') return finish();
    const [text, message, label] = {
      KeyC: [form.tratativa, 'Tratativa final copiada!', 'Tratativa final'],
      KeyV: [form.notes, 'Anotações internas copiadas!', 'Anotações internas'],
      KeyF: [maskCNPJ(form.cnpj || ''), 'CNPJ copiado!', 'CNPJ'],
      KeyG: [ticketText(form.ticket), 'Ticket copiado!', 'Ticket'],
    }[action];
    if (!text?.trim()) return notify(label + ' sem conteúdo para copiar.', 'warning');
    copy(text, message);
  }
  useAttendanceKeyboardShortcuts({ blocked, open, readOnly, run, close });
  useLayoutEffect(() => {
    const field = input.current;
    const clear = () => remember(null);
    field?.addEventListener('input', clear);
    return () => field?.removeEventListener('input', clear);
  }, [input, undo]);
  useLayoutEffect(() => {
    if (!open) return;
    const node = menu.current;
    function place() {
      const rect = button.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const flip = below < 570 && above > below;
      node.style.maxHeight = Math.min(600, Math.max(140, flip ? above : below)) + 'px';
      node.style.left =
        Math.max(8, Math.min(innerWidth - 8 - node.offsetWidth, rect.right - node.offsetWidth / 2)) +
        'px';
      node.style.top =
        Math.max(
          8,
          Math.min(
            innerHeight - node.offsetHeight - 8,
            flip ? rect.top - node.offsetHeight - 4 : rect.bottom + 4,
          ),
        ) + 'px';
    }
    const observer = new ResizeObserver(place);
    observer.observe(node);
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const column = menu.current.querySelector('[data-active=true]');
    const target = column?.querySelector('[aria-selected=true]') ?? column?.querySelector('button');
    target?.scrollIntoView({ block: 'nearest' });
  }, [open, index, group]);

  return (
    <div className="flex items-center gap-2 text-xs">
      {undo && undo.after === form.descricao && !readOnly && (
        <button
          type="button"
          className="underline"
          onClick={() => {
            change(undo.before);
            remember(null);
            focus();
          }}
        >
          Desfazer
        </button>
      )}
      <button
        type="button"
        aria-label="Atalhos de teclado"
        title={help}
        onClick={() => notify(help, 'info')}
      >
        <Keyboard size={16} />
      </button>
      {!readOnly && (
        <>
          <button
            type="button"
            ref={button}
            title="Atalhos de descrição"
            aria-expanded={open}
            aria-controls="ds-menu"
            className="flex gap-1 items-center font-semibold text-[#175676] dark:text-teal-300"
            onClick={(e) => {
              if (open) return close();
              switchGroup(e.shiftKey ? (e.ctrlKey ? 'ctrl_shift' : 'shift') : 'none');
              menu.current.showPopover({ source: button.current });
              toggle(true);
            }}
          >
            <Zap size={14} />
            Atalhos
            <ChevronDown size={14} />
          </button>
          <div
            popover="auto"
            id="ds-menu"
            ref={menu}
            className="ds-picker"
            data-group={group}
            onToggle={(e) => toggle(e.newState === 'open')}
          >
            {error ? (
              <button type="button" onClick={reload}>
                {error} Atualizar
              </button>
            ) : loading ? (
              <p>Carregando…</p>
            ) : (
              <div className="ds-columns" role="listbox" aria-label="Atalhos de descrição">
                {Object.entries(groups).map(([id, label]) => {
                  const title = id === 'none' ? label : label + ' + Numérico';
                  const options = ordered(items, id);
                  return (
                    <section
                      key={id}
                      role="group"
                      aria-label={title}
                      className="ds-column"
                      data-group={id}
                      data-active={group === id}
                    >
                      <button
                        type="button"
                        className="ds-heading"
                        aria-pressed={group === id}
                        onClick={() => switchGroup(id)}
                      >
                        {title}
                        <span>{options.length}/10</span>
                      </button>
                      {digits.map((n) => {
                        const row = rows.find((r) => r.modifier === id && r.digit === n);
                        const item = options.find((r) => r.digit === n);
                        const hint = !row
                          ? 'Livre'
                          : !row.active
                            ? 'Inativo'
                            : row.type === 'phone'
                              ? 'Só ligações'
                              : 'Só tickets';
                        return (
                          <button
                            key={n}
                            type="button"
                            role="option"
                            disabled={!item}
                            aria-selected={!!item && group === id && visible[index]?.id === item.id}
                            aria-label={
                              keyLabel(id, n) +
                              ' · ' +
                              (item ? item.name + ' · ' + item.description : hint)
                            }
                            title={item ? item.name + ' — ' + item.description : hint}
                            onFocus={() => {
                              setGroup(id);
                              select(options.indexOf(item));
                            }}
                            onClick={() => insert(item)}
                          >
                            <kbd>{n}</kbd>
                            {item ? (
                              <span>
                                <strong>{item.name}</strong>
                                <span>{item.description}</span>
                              </span>
                            ) : (
                              <span>{hint}</span>
                            )}
                          </button>
                        );
                      })}
                    </section>
                  );
                })}
              </div>
            )}
            <small>← → Grupo · ↑ ↓ Navegar · Enter selecionar · Esc sair</small>
          </div>
        </>
      )}
    </div>
  );
}
