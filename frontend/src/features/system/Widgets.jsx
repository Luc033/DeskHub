import { useState } from 'react';
import { Save } from 'lucide-react';
import { LoadingIndicator, SkeletonList } from '../../shared/components/LoadingIndicator';
import { InlineAlert } from '../../FormFeedback';
import { Choice } from '../../shared/components/Choice';

export function Field({ label, options, value, on, disabled }) {
  const [container, set] = useState(null);
  return (
    <div className="sys-field" ref={set}>
      <Choice
        {...{ label, options, value, on, disabled }}
        container={container?.closest('dialog') || undefined}
      />
    </div>
  );
}
export function Toggle({ label, value, on, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      className="sys-toggle"
      aria-checked={value}
      disabled={disabled}
      onClick={() => on(!value)}
    >
      {label}
      <span />
    </button>
  );
}
export function Card({ icon, title, children }) {
  const Icon = icon;
  return (
    <section className="sys-card">
      <h3>
        <Icon size={19} />
        {title}
      </h3>
      {children}
    </section>
  );
}
export function Load({ source, children }) {
  return source.error ? (
    <>
      <InlineAlert>{source.error.message}</InlineAlert>
      <button className="dh-btn" onClick={source.reload}>
        Tentar novamente
      </button>
    </>
  ) : source.data ? (
    children(source.data)
  ) : (
    <SkeletonList variant="panel" count={2} label="Carregando configurações" />
  );
}
export function SaveBar({ busy, dirty, error, onSave }) {
  return (
    <>
      <InlineAlert>{error}</InlineAlert>
      <div className="sys-row justify-end">
        {dirty && <span role="status">Alterações pendentes</span>}
        <button className="dh-btn dh-primary" onClick={onSave} disabled={!dirty || busy}>
          {busy ? <LoadingIndicator label="Salvando" tone="inherit" /> : <Save size={16} />}Salvar
          alterações
        </button>
      </div>
    </>
  );
}
export function Pages({ page, total, size, on }) {
  if (total <= size) return null;
  return (
    <div className="sys-row justify-end">
      <button className="dh-btn" disabled={page <= 1} onClick={() => on(page - 1)}>
        Anterior
      </button>
      {page} de {Math.ceil(total / size)}
      <button className="dh-btn" disabled={page * size >= total} onClick={() => on(page + 1)}>
        Próxima
      </button>
    </div>
  );
}
