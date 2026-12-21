import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import Symbol from '../features/emojis/Symbol';
import {followAnchor} from '../shared/followAnchor'
import { useRef, useState, useEffect } from 'react';
import { ArrowLeft, MessageSquare, PlusCircle, Link, Smile, Route, Braces, Bot } from 'lucide-react';
import HubIcon from '../HubIcon';
import { catalog, tokenFor, link } from './engine';
import { insert } from './bindings';
function Menu({ title, icon, children, disabled, change }) {
  const anchor = useRef(null),
    menu = useRef(null);
  const stop=useRef(null)
  useEffect(()=>()=>stop.current?.(),[])
  function close() {
    document.querySelector('.dh-menu:popover-open')?.hidePopover();
    change?.(false);
  }
  function show(e) {
    e.stopPropagation();
    const node = menu.current;
    if (node.matches(':popover-open')) return close();
    const rect = anchor.current.getBoundingClientRect();
    node.showPopover();
    if(title==='Automações'){
      stop.current?.()
      stop.current=followAnchor(anchor.current,node)
      requestAnimationFrame(()=>{if(node.matches(':popover-open'))node.querySelector('button,input')?.focus()})
      return
    }
    if (title.startsWith('Hub')) {
      const parent = anchor.current.closest('.dh-editor-tools')?.parentElement;
      const bounds = parent?.getBoundingClientRect();
      const width = Math.min(420, innerWidth - 16, bounds?.width || 420);
      node.style.width = width + 'px';
      node.style.left =
        Math.max(6, Math.min(rect.left, (bounds?.right || innerWidth) - width, innerWidth - width - 8)) +
        'px';
      const above = innerHeight - rect.bottom < 320 && rect.top > innerHeight - rect.bottom;
      node.style.maxHeight = Math.min(360, (above ? rect.top : innerHeight - rect.bottom) - 10) + 'px';
      node.style.top = above ? 'auto' : rect.bottom + 4 + 'px';
      node.style.bottom = above ? innerHeight - rect.top + 4 + 'px' : 'auto';
      node.querySelector('button,input')?.focus();
      return;
    }
    node.style.left = Math.max(6, Math.min(rect.left, innerWidth - node.offsetWidth - 8)) + 'px';
    node.style.top = Math.max(6, Math.min(rect.bottom + 4, innerHeight - 340)) + 'px';
    node.querySelector('button,input')?.focus();
  }
  return (
    <>
      <button
        ref={anchor}
        type="button"
        disabled={disabled}
        aria-label={title}
        title={title}
        aria-haspopup="dialog"
        onMouseDown={(e) => e.preventDefault()}
        onClick={show}
        className="dh-trigger"
      >
        {icon}
      </button>
      <div
        role="dialog"
        aria-label={title}
        ref={menu}
        popover="auto"
        className="dh-menu"
        onClick={(e) => e.stopPropagation()}
        onBeforeToggle={(e) => {if(e.newState==='closed')stop.current?.();change?.(e.newState === 'open')}}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
            anchor.current.focus();
          }
        }}
      >
        {children(close)}
      </div>
    </>
  );
}
export function Manual({ status, lib, type, execute, change }) {
  const list = lib.flows
    .map((x) => x.live)
    .filter((f) => f?.trigger === 'manual' && ['both', type].includes(f.type));
  return (
    <Menu
      title="Automações"
      icon={
        <>
          {status === 'loading' ? <LoadingIndicator label="Carregando automações" /> : <Bot size={17} />} Automações
        </>
      }
      change={change}
    >
      {(close) =>
        !list.length && status === 'loading' ? <LoadingIndicator label="Consultando automações" /> :
        !list.length && status === 'failed' ? <p role="alert">Automações indisponíveis.</p> : list.length ? (
          list.map((f) => (
            <button
              type="button"
              key={f.id}
              onClick={() => {
                close();
                execute('manual', f.id);
              }}
            >
              <span>
                {f.name}
                <br />
                {f.description}
              </span>
            </button>
          ))
        ) : (
          <p>Sem automações manuais ativas. Configure em Automações e Hub.</p>
        )
      }
    </Menu>
  );
}
const items = [
  ['new', 'Novo', PlusCircle],
  ['msg', 'Mensagens', MessageSquare],
  ['emoji', 'Emojis', Smile],
  ['route', 'Rotas', Route],
  ['link', 'Links', Link],
];
export function EditorMenus({
  states,
  label,
  editor,
  lib,
  open,
  query,
  search,
  results,
  choose,
  change,
  notify,
}) {
  const [section, set] = useState('');
  const vars = catalog(lib.vars);
  function variable(v) {
    try {
      const view = editor.current;
      const { from, to } = view.state.selection.main;
      const selected = view.state.sliceDoc(from, to);
      if (v === 'unlink') return insert(view, selected);
      if (!v) v = vars.find((x) => tokenFor(x) === selected);
      if (!v) return notify('Selecione uma variável conhecida inteira.', 'warning');
      insert(view, tokenFor(v), [link(v)]);
    } catch (e) {
      notify(e.message, 'warning');
    }
  }
  return (
    <div className="flex gap-1">
      <Menu
        title={'Hub — ' + label}
        icon={<HubIcon />}
        change={(on) => {
          if (!on) set('');
          change(on);
        }}
      >
        {(close) => {
          const pick = (item) => {
            close();
            choose(item,editor.current);
          };
          const rows = section ? results(section) : [];
          return !section ? (
            items.map(([key, name, icon]) => {
              const Icon = icon;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === 'new') close();
                    else set(key);
                    open(key);
                  }}
                >
                  <Icon size={16} />
                  {name}
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  set('');
                  search('');
                  open('back');
                }}
              >
                <ArrowLeft size={15} aria-hidden="true" /> Hub
              </button>
              {section === 'emoji' && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    open('newEmoji');
                  }}
                >
                  Cadastrar novo emoji
                </button>
              )}
              <input
                autoFocus
                aria-label="Buscar no Hub"
                placeholder="Buscar..."
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (rows[0]) pick(rows[0]);
                  }
                }}
              />
              {rows.map((i) => (
                <button type="button" key={i.id} onClick={() => pick(i)}>
                  {section === 'emoji' ? (
                    <>
                      <Symbol item={i} />
                      <b>{i.name}</b>
                      {i.command && <small>:{i.command}</small>}
                    </>
                  ) : (
                    <span className="dh-preview">
                      <b>{i.title}</b> {i.command && <small>{i.command}</small>}
                      <br />
                      {i.content || i.url}
                    </span>
                  )}
                </button>
              ))}
              {states[section] === 'loading' ? <LoadingIndicator label="Consultando Hub" /> :
                states[section] === 'failed' ? <p role="alert">Falha ao atualizar o catálogo.</p> :
                !rows.length && <p>Nenhum resultado.</p>}
            </>
          );
        }}
      </Menu>
      <Menu title={'Variáveis — ' + label} icon={<Braces size={16} />} change={change}>
        {(close) => (
          <>
            {vars.map((v) => (
              <button
                type="button"
                key={v.id}
                onClick={() => {
                  close();
                  variable(v);
                }}
              >
                {tokenFor(v)} - {v.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                close();
                variable();
              }}
            >
              Usar como variável
            </button>
            <button
              type="button"
              onClick={() => {
                close();
                variable('unlink');
              }}
            >
              Converter em texto literal
            </button>
          </>
        )}
      </Menu>
    </div>
  );
}
