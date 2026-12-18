import { useEffect, useEffectEvent } from 'react';
import { keyboard } from './keyboard';

export default function useAttendanceKeyboardShortcuts({ blocked, open, readOnly, run, close }) {
  const dispatch = useEffectEvent((e, handler) => {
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
    if (!e.repeat) run(command);
    return !!command.action;
  });
  const dismiss = useEffectEvent(() => close());
  useEffect(() => {
    const handler = keyboard();
    const pressed = new Set();
    function listener(e) {
      if (e.type === 'keyup') pressed.delete(e.code);
      if (e.repeat && pressed.has(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (dispatch(e, handler)) pressed.add(e.code);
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
      window.removeEventListener('keydown', listener, true);
      window.removeEventListener('keyup', listener, true);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, []);
}
