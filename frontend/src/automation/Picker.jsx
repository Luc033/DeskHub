import { useId, useRef, useState } from 'react';
import { ChevronDown, X, MessageSquare, Smile, Route, Link } from 'lucide-react';
import { searchHub } from './searchHub';
const icons = { Mensagem: MessageSquare, Emoji: Smile, Rota: Route, Link };

export default function Picker({ label, items, value, on, hub = false, required = false }) {
  const id = useId(),
    input = useRef(null);
  const [query, search] = useState(null),
    [index, point] = useState(-1),
    [above, flip] = useState(false);
  const selected = items.find((x) => x.id === value);
  const list = query === null ? [] : searchHub(items, query);
  function close() {
    search(null);
    point(-1);
  }
  function open() {
    const box = input.current.getBoundingClientRect();
    const container = input.current.closest('.dh-scroll,.dh-quick')?.getBoundingClientRect();
    const top=box.top-Math.max(0,container?.top??0),bottom=Math.min(innerHeight,container?.bottom??innerHeight)-box.bottom;
    flip(bottom<210 && top>bottom);
    input.current.parentElement.style.setProperty('--option-limit',Math.max(60,Math.max(top,bottom)-6)+'px');
    search('');
    point(-1);
  }
  function choose(item) {
    if (item) {
      on(item.id);
      close();
    }
  }
  function key(e) {
    if (e.key === 'Escape' && query !== null) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    if (e.key === 'Enter' && query !== null) {
      e.preventDefault();
      choose(list[index]);
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (query === null) open();
      const count = query === null ? items.length : list.length;
      const i = Math.max(0, Math.min(count - 1, index + (e.key === 'ArrowDown' ? 1 : -1)));
      point(i);
      requestAnimationFrame(() => document.getElementById(id + i)?.scrollIntoView({ block: 'nearest' }));
    }
  }
  return (
    <div className="dh-picker">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          ref={input}
          id={id}
          role="combobox"
          type={hub ? "text" : "search"}
          autoComplete="off"
          required={required}
          placeholder="Selecione…"
          value={query ?? selected?.title ?? ''}
          aria-expanded={query !== null}
          aria-controls={id + 'list'}
          aria-autocomplete="list"
          aria-activedescendant={query !== null && list[index] ? id + index : undefined}
          onFocus={open}
          onClick={() => {
            if (query === null) open();
          }}
          onBlur={close}
          onChange={(e) => {
            search(e.target.value);
            point(-1);
          }}
          onKeyDown={key}
        />
        {hub && value && (
          <button
            type="button"
            className="dh-clear-hub"
            aria-label="Limpar seleção do Hub"
            title="Limpar seleção do Hub"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              on('');
              input.current.focus();
              open();
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
        <ChevronDown
          size={15}
          className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        {query !== null && (
          <div
            id={id + 'list'}
            role="listbox"
            aria-label={label}
            className={'dh-options ' + (above ? 'bottom-full' : 'top-full')}
          >
            {list.map((x, i) => {
              const Icon = icons[x.kind ?? x.title];
              return (
                <div
                  key={x.id}
                  role="option"
                  id={id + i}
                  aria-selected={value === x.id}
                  data-highlight={i === index}
                  title={x.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(x)}
                >
                  {Icon && <Icon size={15} />}
                  <span className="truncate">{x.title}</span>
                </div>
              );
            })}
            {!list.length && <p role="status">Nenhum resultado.</p>}
          </div>
        )}
      </div>
      {hub && selected && (
        <details>
          <summary>Prévia</summary>
          <pre>{selected.text}</pre>
        </details>
      )}
    </div>
  );
}
