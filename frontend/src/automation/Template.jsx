import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { useEffect, useRef, useState } from 'react';
import { studio, empty } from './client';
import { link, binding, catalog, tokenFor, shiftSpans, resolve, valuesFor } from './engine';
import { contextFor } from './run';
export default function Template({ id, value, on, register }) {
  const [lib, set] = useState(empty),
    [state, bind] = useState(null);
  const input = useRef(null);
  useEffect(() => {
    let active = true;
    studio()
      .then((data) => {
        if (active) set(data);
      })
      .catch(() => {
        if (active) set({ ...empty, error: true });
      });
    return () => {
      active = false;
    };
  }, []);
  const spans = state?.text === value ? state.spans : binding(lib, id, value);
  function suggested() {
    if (
      value &&
      !confirm(
        'Substituir o texto deste modelo? As alterações só serão gravadas ao salvar as preferências.',
      )
    )
      return;
    const vars = catalog([]);
    const at = (name, from) =>
      link(
        vars.find((v) => v.id === name),
        from,
      );
    const text =
      'Olá, {{cliente}}!\n\nConforme conversamos em {{data}}, referente ao ticket {{ticket}}.\n\n{{usuario}}';
    edit(
      text,
      0,
      value.length,
      ['cliente', 'data', 'ticket', 'usuario'].map((k) => at(k, text.indexOf('{{' + k + '}}'))),
    );
  }
  function edit(text, from, to, extra = []) {
    const next = shiftSpans(spans, from, to, text.length - value.length + to - from, extra);
    const data = { text, spans: next };
    bind(data);
    on(text);
    register(id, data);
  }
  function change(e) {
    const el = e.target;
    if (e.nativeEvent.inputType === 'insertFromPaste') {
      const end = el.selectionEnd,
        start = end - (e.nativeEvent.data?.length || 0);
      if (e.nativeEvent.data != null) return edit(el.value, start, value.length - el.value.length + end);
    }
    const text = e.target.value;
    let a = 0,
      b = 0;
    while (a < text.length && value[a] === text[a]) a++;
    while (b < Math.min(text.length, value.length) - a && value.at(-1 - b) === text.at(-1 - b)) b++;
    edit(text, a, value.length - b);
  }
  function add(v) {
    const el = input.current,
      a = el.selectionStart,
      b = el.selectionEnd;
    const token = v ? tokenFor(v) : value.slice(a, b);
    edit(value.slice(0, a) + token + value.slice(b), a, b, v ? [link(v)] : []);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + token.length, a + token.length);
    });
  }
  let preview;
  try {
    preview = resolve(
      value,
      spans,
      valuesFor({ clientName: 'Mariana', ticket: '#001' }, contextFor('Alex'), lib.vars),
    );
  } catch {
    preview = 'Revise os limites das variáveis.';
  }
  return (
    <div className="space-y-2 text-sm">
      <textarea
        aria-label={'Modelo ' + id}
        rows={id.startsWith('tratativa-') ? 7 : 4}
        ref={input}
        value={value}
        onChange={change}
        required={!id.startsWith('tratativa-')}
        className="w-full rounded-xl p-3 bg-slate-50 border dark:border-slate-700 dark:bg-slate-900"
      />
      <details className="dh-template">
        <summary className="cursor-pointer font-semibold">
          Variáveis e prévia {lib === empty ? <LoadingIndicator size="xs" label="Consultando variáveis" /> :
            !lib.error && `- ${spans.length} vínculos`}
        </summary>
        {lib.error
          ? 'Biblioteca indisponível'
          : catalog(lib.vars).map((v) => (
              <button type="button" key={v.id} onClick={() => add(v)} className="dh-trigger">
                {tokenFor(v)}
              </button>
            ))}
        {id.startsWith('tratativa-') && (
          <button type="button" className="dh-trigger" onClick={suggested}>
            Usar modelo sugerido
          </button>
        )}
        <button type="button" onClick={() => add(null)}>
          Tornar seleção literal
        </button>
        <p className="whitespace-pre-wrap break-words mt-2">{preview}</p>
      </details>
    </div>
  );
}
