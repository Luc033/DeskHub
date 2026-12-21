import { matches, fold } from './features/emojis/catalog';
import { useState, useEffect, useRef, useCallback } from 'react';
import { triggers, findTrigger } from './lib/attendanceTriggers';
import { insert } from './automation/bindings';
import { binding } from './automation/engine';

function emojiResults(state, emojis) {
  const q = fold(state.query);
  const items = emojis
    .filter((i) => matches(i, q))
    .sort((a, b) => Number(fold(b.command) === q) - Number(fold(a.command) === q))
    .slice(0, 25);
  return {
    ...state,
    items,
    selectedIndex: Math.min(state.selectedIndex, Math.max(items.length - 1, 0)),
  };
}
export function useAutocomplete(hubData) {
  const [state, setPopup] = useState(null);
  const popup = state?.trigger === ':' ? emojiResults(state, hubData.emojis) : state;
  const listRef = useRef(null);
  const close = useCallback(() => setPopup(null), []);

  function candidates(hit) {
    const { dataKey } = triggers[hit.trigger];
    const term = fold(hit.query);
    const matches = (hubData[dataKey] ?? []).filter((item) =>
      [item.title, item.name, item.command].some((label) => fold(label).includes(term)),
    );
    const exact = (item) => term && fold(item.command) === term;
    const priority = matches.filter(exact);
    return priority.concat(
      matches.filter((x) => !exact(x)).slice(0, Math.max(0, 25 - priority.length)),
    );
  }

  function handleChange(view) {
    const { empty, head } = view.state.selection.main;
    const hit = empty && findTrigger(view.state.doc.toString(), head);
    const coords = hit && view.coordsAtPos(head);
    if (!coords) return close();
    const items = candidates(hit);
    setPopup({
      ...hit,
      doc: view.state.doc,
      view,
      items,
      selectedIndex: 0,
      position: { top: coords.bottom, left: coords.left },
    });
  }

  function confirmItem(item, current = popup) {
    if (!current || !item) return;
    const { view, head, start, trigger, query } = current;
    close();
    if (
      !view.hasFocus ||
      view.state.readOnly ||
      view.state.doc !== current.doc ||
      view.state.selection.main.head !== head ||
      view.state.sliceDoc(start, head) !== trigger + query
    )
      return;
    const text = item[triggers[trigger].insertField];
    insert(view, text, binding(hubData.lib, item.id, text), { from: start, to: head });
  }

  function handleKeyDown(e) {
    if (!popup || !popup.view.hasFocus) return false;
    if (e.key === 'Escape') close();
    else if (!popup.items.length) return false;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const delta = e.key === 'ArrowUp' ? -1 : 1;
      setPopup({
        ...popup,
        selectedIndex: (popup.selectedIndex + delta + popup.items.length) % popup.items.length,
      });
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      const { view } = popup;
      if (view.state.doc === popup.doc) {
        confirmItem(popup.items[popup.selectedIndex]);
      } else {
        // The next animation frame may still be pending after the last keystroke.
        const { empty, head } = view.state.selection.main;
        const hit = empty && findTrigger(view.state.doc.toString(), head);
        if (!hit || hit.start !== popup.start || hit.trigger !== popup.trigger ||
            !hit.query.startsWith(popup.query) || head <= popup.head) return false;
        const fresh = { ...hit, view, doc: view.state.doc, selectedIndex: 0 };
        const items = hit.trigger === ':' ? emojiResults(fresh, hubData.emojis).items : candidates(hit);
        if (!items.length) return false;
        confirmItem(items[0], fresh);
      }
    } else return false;
    e.preventDefault();
    return true;
  }

  const view = popup?.view;
  useEffect(() => {
    if (!view) return;
    function reposition(event) {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      const pos = view.coordsAtPos(view.state.selection.main.head);
      const rect = view.scrollDOM.getBoundingClientRect();
      if (!pos || pos.bottom < rect.top || pos.top > rect.bottom) return close();
      setPopup((p) => (p?.view === view ? { ...p, position: { top: pos.bottom, left: pos.left } } : p));
    }
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [view, close]);
  useEffect(() => {
    listRef.current?.children[popup?.selectedIndex]?.scrollIntoView({
      block: 'nearest',
    });
  }, [popup?.selectedIndex]);
  return { popup, listRef, handleChange, handleKeyDown, confirmItem, close };
}
