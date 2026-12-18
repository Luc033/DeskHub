// One instance per attendance. Keep physical Alt separate from synthetic Ctrl+Alt (AltGr).
export function keyboard() {
  let left = false,
    right = false,
    armed = false;
  const reset = () => {
    left = right = armed = false;
  };
  function key(e, state) {
    const { code, altKey, ctrlKey, shiftKey } = e;
    const up = e.type === 'keyup';
    if (code === 'AltRight') {
      right = !up;
      armed = false;
      return;
    }
    if (code === 'AltLeft') {
      left = !up;
      if (up) armed = false;
      return;
    }
    if (
      right ||
      e.getModifierState?.('AltGraph') ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.metaKey ||
      state.blocked
    ) {
      armed = false;
      return;
    }
    const group = shiftKey ? (ctrlKey ? 'ctrl_shift' : 'shift') : 'none';
    if (state.open && /^(Shift|Control)(Left|Right)$/.test(code)) return { group };
    if (up) return;
    if (code === 'Escape') {
      armed = false;
      if (state.open) return { action: 'close' };
      return;
    }
    const digit = /^Numpad([0-9])$/.exec(code);
    if (
      !state.readOnly &&
      digit &&
      (state.open || (left && altKey && armed)) &&
      (!ctrlKey || shiftKey)
    ) {
      armed = false;
      return { action: 'pick', group, digit: Number(digit[1]) };
    }
    if (state.open) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) return { action: code };
      if (e.key === 'Enter' && !ctrlKey && !altKey && !shiftKey) return { action: 'choose' };
      return;
    }
    if (left && altKey && !ctrlKey && !shiftKey && code === 'KeyD' && !state.readOnly) {
      if (!e.repeat) armed = true;
      return { action: 'focus' };
    }
    if (!/^(Shift|Control)/.test(code)) armed = false;
    if (left && altKey && ctrlKey && !shiftKey && /^Key[CVFGDB]$/.test(code)) return { action: code };
    if (ctrlKey && shiftKey && !altKey && e.key === 'Enter' && !state.readOnly)
      return { action: 'finish' };
  }
  return { key, reset };
}

export function ticketText(value) {
  const n = (value || '').replace(/^[#\s]+/, '').trim();
  return n ? '#' + n : '';
}
