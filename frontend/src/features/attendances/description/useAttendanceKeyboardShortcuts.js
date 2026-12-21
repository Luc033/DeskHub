import { useEffect, useEffectEvent, useState, useLayoutEffect } from 'react';
import { keyboard } from './keyboard';

export default function useAttendanceKeyboardShortcuts({ input, blocked, open, readOnly, run, close }) {
  const [handler]=useState(keyboard);
  useLayoutEffect(()=>{handler.cancel()},[handler,blocked,open,readOnly])
  const dispatch = useEffectEvent((e) => {
    const command = handler.key(e, {
      open,
      readOnly,
      blocked: blocked || !!document.querySelector('dialog[open]'),
    });
    if (!command) return false;
    if (command.action) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!e.repeat && command.action !== 'cancel') run(command);
    return !!command.action;
  });
  const dismiss = useEffectEvent(() => close());
  useEffect(() => {
    const field = input.current;
    field?.addEventListener('blur',handler.cancel);
    field?.addEventListener('input',handler.cancel);
    field?.addEventListener('compositionstart',handler.cancel);
    const pressed = new Set();
    function listener(e) {
      if (e.type === 'keyup') pressed.delete(e.code);
      if (e.repeat && pressed.has(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (dispatch(e)) pressed.add(e.code);
    }
    function reset() {
      pressed.clear();
      handler.reset();
      dismiss();
    }
    window.addEventListener('keydown', listener, true);
    window.addEventListener('keyup', listener, true);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      field?.removeEventListener('blur',handler.cancel);
      field?.removeEventListener('input',handler.cancel);
      field?.removeEventListener('compositionstart',handler.cancel);
      window.removeEventListener('keydown', listener, true);
      window.removeEventListener('keyup', listener, true);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [input, handler]);
}
