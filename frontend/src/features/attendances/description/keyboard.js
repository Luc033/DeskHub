// One instance per attendance. Never combine the numeric stage with Alt (Windows Alt codes).
export function keyboard(now = () => performance.now()) {
  let left = false, right = false, until = 0;
  function cancel() { until = 0; }
  function reset() {
    left = right = false;
    cancel();
  }
  function key(e, state) {
    const { code, altKey, ctrlKey, shiftKey } = e;
    const up = e.type === 'keyup';
    if (state.readOnly || state.blocked || state.open || now() >= until) cancel();
    if (code === 'AltRight') {
      right = !up;
      cancel();
      return;
    }
    if (code === 'AltLeft') {
      left = !up;
      if (!up && !e.repeat) cancel();
      return;
    }
    if (right || e.getModifierState?.('AltGraph') || e.isComposing || e.keyCode === 229 ||
        e.metaKey || state.blocked) {
      cancel();
      return;
    }
    const group = shiftKey ? (ctrlKey ? 'ctrl_shift' : 'shift') : 'none';
    if (/^(Shift|Control)(Left|Right)$/.test(code)) return state.open ? { group } : undefined;
    if (up) return;
    if (code === 'Escape') {
      const capture = until > 0;
      cancel();
      if (state.open) return { action: 'close' };
      if (capture) return { action: 'cancel' };
      return;
    }
    const digit = /^Numpad([0-9])$/.exec(code);
    if (!state.readOnly && digit && !left && !altKey && (state.open || until > 0) &&
        (!ctrlKey || shiftKey)) {
      cancel();
      return { action: 'pick', group, digit: Number(digit[1]) };
    }
    if (state.open) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) return { action: code };
      if (e.key === 'Enter' && !ctrlKey && !altKey && !shiftKey) return { action: 'choose' };
      return;
    }
    const prefix = (left && altKey && code === 'KeyD') || (!left && !altKey && code === 'F2');
    if (prefix && !ctrlKey && !shiftKey && !state.readOnly) {
      if (!e.repeat) until = now() + 2000;
      return { action: 'focus' };
    }
    cancel();
    if (left && altKey && ctrlKey && !shiftKey && /^Key[CVFGDB]$/.test(code)) return { action: code };
    if (ctrlKey && shiftKey && !altKey && e.key === 'Enter' && !state.readOnly)
      return { action: 'finish' };
  }
  return { key, reset, cancel };
}

export function ticketText(value) {
  const n = (value || '').replace(/^[#\s]+/, '').trim();
  return n ? '#' + n : '';
}
