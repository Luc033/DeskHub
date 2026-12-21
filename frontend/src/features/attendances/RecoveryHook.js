import { useEffect, useState } from 'react';
import { drafts, recordId } from '../../lib/attendanceDraftStorage';
import { reconcile } from '../../lib/reconcile';
function openHere(userId,draft){
 try{
 const manifest=JSON.parse(sessionStorage.getItem('dh:workspace:1:'+userId))
 return !draft.copyId&&manifest?.tabs?.some(t=>t.id===recordId(draft))
 }catch{return false}
}
export function useRecovery(userId) {
  const [items, set] = useState([]);
  const [open, show] = useState(true);
  const [hidden, hide] = useState(false);
  const [revision, refresh] = useState(0);
  const [target, select] = useState(null);
  function reload(id) {
    select(id || null);
    show(!!id);
    if (id) hide(false);
    refresh((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    let timer,
      run = 0;
    async function scan(initial = false) {
      const stamp = ++run;
      const found = [];
      for (const draft of drafts(userId)) {
        if (controller.signal.aborted || stamp !== run) return;
        if(openHere(userId,draft))continue;
        const item = await reconcile(draft, controller.signal);
        if (item) found.push(item);
      }
      if (!controller.signal.aborted && stamp === run) {
        set(found);
        if (initial && !found.length) show(false);
      }
    }
    function changed(e) {
      if (!e.key?.startsWith('deskhub:attendance-draft:')) return;
      ++run;
      clearTimeout(timer);
      timer = setTimeout(scan, 600);
    }
    scan(true);
    window.addEventListener('storage', changed);
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener('storage', changed);
    };
  }, [userId, revision]);
  const visible = target ? items.filter((x) => recordId(x.draft) === target) : items;
  function remove(item) {
    set((prev) => prev.filter((x) => x !== item));
    select(null);
    show(false);
  }
  return { items, visible, open, show, hidden, hide, reload, remove, select };
}
