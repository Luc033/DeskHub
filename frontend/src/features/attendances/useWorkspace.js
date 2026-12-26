import { useCallback, useEffect, useState, useRef, useLayoutEffect, useEffectEvent } from 'react';
import { drafts, newDraftId, recordId } from '../../lib/attendanceDraftStorage';
import { reconcile, resumed } from '../../lib/reconcile';
import { apiCall } from '../../lib/api';

async function detail(id, signal) {
  const r = await apiCall('/api/attendances/' + encodeURIComponent(id), { signal });
  if (!r.ok) throw Error('Não foi possível abrir o atendimento.');
  const row = await r.json();
  if (row.id !== id) throw Error('Registro divergente.');
  return row;
}
function read(key) {
  try {
    const x = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(x?.tabs)) return x;
  } catch {
    /* storage unavailable */
  }
  return { tabs: [] };
}
export function useWorkspace(user, onDefer, notify) {
  const key = 'dh:workspace:1:' + user;
  const [initial] = useState(() => read(key));
  const [tabs, set] = useState([]),
    [active, select] = useState(null),
    [phase, setPhase] = useState(initial.mini ? 'minimized' : 'opening');
  const mini = phase === 'minimized';
  const [ready, mark] = useState(!initial.tabs.length);
  const controls = useRef(new Map());
  const [info, report] = useState({});
  const [menu, show] = useState(null);
  const owner = useRef(null);
  const stamp = useRef(0);
  const announce = useEffectEvent(notify);
  useEffect(() => {
    if (!initial.tabs.length) return;
    const ctl = new AbortController();
    async function restore() {
      const seen = new Set(),
        list = [];
      const local = drafts(user);
      for (const item of initial.tabs) {
        const id = item?.id;
        if (typeof id !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(id) || seen.has(id)) continue;
        seen.add(id);
        if (ctl.signal.aborted) return;
        try {
          const d = local.find((x) => recordId(x) === id && !x.copyId);
          const result = d && (await reconcile(d, ctl.signal));
          if (
            result &&
            (result.blocked || result.conflict || result.status === 'Sem confirmação do servidor')
          )
            throw Error();
          const draft = result ? resumed(result) : null;
          const row = draft ? null : await detail(id, ctl.signal);
          list.push({
            id,
            pin: !!item.pin,
            draft,
            row,
            type: draft?.attendanceType || row.type,
            restored: true,
          });
        } catch {
          if (!ctl.signal.aborted)
            announce(
              'Confira a conexão e a central de rascunhos. Uma aba não pôde ser restaurada.',
              'warning',
            );
        }
      }
      if (ctl.signal.aborted) return;
      set(list);
      select(list.find((t) => t.id === initial.active)?.id || list[0]?.id);
      mark(true);
    }
    restore();
    return () => ctl.abort();
  }, [initial, user]);
  useLayoutEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ tabs: tabs.map(({ id, pin }) => ({ id, pin })), active, mini }),
      );
    } catch {
      announceStorage();
    }
    function announceStorage() {
      console.warn('Persistência das abas indisponível.');
    }
  }, [tabs, key, active, mini, ready]);
  useEffect(() => {
    if (!tabs.length) return;
    owner.current ??= newDraftId();
    const keys = tabs
      .filter((t) => t.row?.status !== 'finalized' && !info[t.id]?.locked)
      .map((t) => 'dh:editing:' + user + ':' + t.id + ':' + owner.current);
    function renew() {
      for (const k of keys) localStorage.setItem(k, String(Date.now() + 120000));
    }
    renew();
    const timer = setInterval(renew, 30000);
    return () => {
      clearInterval(timer);
      for (const k of keys) localStorage.removeItem(k);
    };
  }, [tabs, user, info]);
  function choose(id) {
    select(id);
    setPhase(mini || !active ? 'opening' : 'open');
    show(null);
  }
  function open(row, type, draft) {
    if (!ready) return;
    const id = row?.id || (draft && recordId(draft)) || newDraftId();
    if (tabs.some((t) => t.id === id)) return choose(id);
    if (row && row.status !== 'finalized' && drafts(user).some((d) => recordId(d) === id)) {
      setPhase('minimized');
      show(null);
      return onDefer(id);
    }
    if (!row && !draft) {
      if (Date.now() - stamp.current < 300) return;
      stamp.current = Date.now();
    }
    set((old) =>
      old.some((t) => t.id === id)
        ? old
        : [...old, { id, row, type: row?.type || draft?.attendanceType || type, draft }],
    );
    choose(id);
  }
  const update = useCallback((id, data) => report((old) => ({ ...old, [id]: data })), []);
  function remove(ids, defer, returnToList = false) {
    const keys = new Set(ids);
    set((old) => old.filter((t) => !keys.has(t.id)));
    select((current) => (keys.has(current) ? tabs.find((t) => !keys.has(t.id))?.id : current));
    report((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !keys.has(k))));
    show(null);
    if (defer || (returnToList && keys.has(active))) setPhase('minimized');
    onDefer(defer || null);
  }
  function close(ids) {
    if (ids.length === 1 && ids[0] === active && !mini)
      return controls.current.get(active)?.close();
    const safe = ids.filter((id) => controls.current.get(id)?.safe());
    if (safe.length !== ids.length)
      notify('Aba mantida aberta até confirmar a cópia das alterações.', 'warning');
    if (safe.length) remove(safe);
  }
  function pin(id) {
    set((old) =>
      old
        .map((t) => (t.id === id ? { ...t, pin: !t.pin } : t))
        .sort((a, b) => Number(!!b.pin) - Number(!!a.pin)),
    );
    show(null);
  }
  function move(from, to) {
    set((old) => {
      const a = old.findIndex((t) => t.id === from),
        b = old.findIndex((t) => t.id === to);
      if (a < 0 || b < 0 || !!old[a].pin !== !!old[b].pin) return old;
      const copy = old.slice();
      copy.splice(b, 0, ...copy.splice(a, 1));
      return copy;
    });
  }
  return {
    tabs,
    active,
    mini,
    phase,
    setPhase,
    choose,
    open,
    close,
    remove,
    move,
    pin,
    info,
    update,
    menu,
    show,
    ready,
    controls,
    detail,
  };
}
