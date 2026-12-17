import { useRef, useEffect } from 'react';
import { editCNPJ } from './lib/cnpj';

const snapshot = (el) => ({ value: el.value, start: el.selectionStart, end: el.selectionEnd });

export default function CnpjInput({ value, onChange, ...props }) {
  const input = useRef(null);
  const undo = useRef([]);
  const redo = useRef([]);
  const previous = useRef({ value, start: 0, end: 0 });
  const composing = useRef(false);

  function apply(next) {
    const el = input.current;
    el.value = next.value;
    el.setSelectionRange(next.start, next.end);
    previous.current = next;
    onChange(next.value);
  }

  function travel(forward) {
    const next = (forward ? redo : undo).current.pop();
    if (!next) return;
    (forward ? undo : redo).current.push(snapshot(input.current));
    apply(next);
  }

  useEffect(() => {
    if (props.readOnly) return;
    const el = input.current;
    function before(event) {
      if (composing.current) return;
      if (['historyUndo', 'historyRedo'].includes(event.inputType)) {
        event.preventDefault();
        travel(event.inputType === 'historyRedo');
      } else previous.current = snapshot(el);
    }
    el.addEventListener('beforeinput', before);
    return () => el.removeEventListener('beforeinput', before);
  });

  function change(event) {
    if (composing.current) return;
    const el = event.currentTarget;
    const prev = previous.current;
    const next = editCNPJ(prev, el.value, el.selectionStart, event.nativeEvent.inputType);
    if (prev.value !== next.value) {
      undo.current.push(prev);
      redo.current = [];
    }
    apply(next);
  }

  if (props.readOnly) return <input {...props} aria-label="CNPJ" type="text" value={value} />;

  return (
    <input
      {...props}
      aria-label="CNPJ"
      autoFocus
      type="text"
      ref={input}
      defaultValue={value}
      onChange={change}
      onCompositionStart={(e) => {
        previous.current = snapshot(e.currentTarget);
        composing.current = true;
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        change(e);
      }}
      onKeyDown={(e) => {
        if (composing.current || !(e.ctrlKey || e.metaKey)) return;
        const key = e.key.toLowerCase();
        if (key === 'z' || key === 'y') {
          e.preventDefault();
          travel(key === 'y' || e.shiftKey);
        }
      }}
    />
  );
}
