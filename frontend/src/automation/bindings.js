import { StateField, StateEffect, Annotation } from '@codemirror/state';
import { EditorView, Decoration } from '@codemirror/view';
import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { resolve, shiftSpans, checkSpans } from './engine';

export const silent = Annotation.define();
const set = StateEffect.define();
export const spans = StateField.define({
  create: () => [],
  update(old, tr) {
    const effect = tr.effects.find((e) => e.is(set));
    if (effect) return effect.value;
    if (!tr.docChanged) return old;
    return old.flatMap((s) => {
      const from = tr.changes.mapPos(s.from, 1),
        to = tr.changes.mapPos(s.to, -1);
      return from < to && tr.newDoc.sliceString(from, to) === s.token ? [{ ...s, from, to }] : [];
    });
  },
  provide: (field) =>
    EditorView.decorations.compute([field], (state) =>
      Decoration.set(
        state.field(field).map((s) =>
          Decoration.mark({
            class: 'dh-variable',
            attributes: { 'data-variable': s.id, tabindex: '0' },
          }).range(s.from, s.to),
        ),
      ),
    ),
});
export function variables(initial, handlers, tip) {
  function preview(e) {
    const target = e.target.closest?.('[data-variable]');
    if (!target) return tip(null);
    const { left, bottom } = target.getBoundingClientRect();
    tip({
      id: target.dataset.variable,
      left: Math.max(4, Math.min(left, innerWidth - 244)),
      top: Math.min(bottom + 5, innerHeight - 72),
    });
  }
  return [
    spans.init(() => initial || []),
    invertedEffects.of((tr) =>
      tr.docChanged || tr.effects.some((e) => e.is(set)) ? [set.of(tr.startState.field(spans))] : [],
    ),
    EditorView.domEventHandlers({
      mouseover: preview,
      focusin: preview,
      click: preview,
      mouseleave: () => tip(null),
      focusout: () => tip(null),
      keydown: () => tip(null),
      copy(e, view) {
        const state = view.state,
          refs = state.field(spans);
        if (!refs.length || state.selection.main.empty) return false;
        e.preventDefault();
        const text = state.doc.toString();
        let values;
        try {
          values = handlers.current.currentValues();
        } catch (e) {
          handlers.current.notify?.(e.message, 'warning');
          return true;
        }
        e.clipboardData.setData(
          'text/plain',
          state.selection.ranges.map((r) => resolve(text, refs, values, r.from, r.to)).join('\n'),
        );
        return true;
      },
    }),
    EditorView.scrollHandler.of(() => {
      tip(null);
      return false;
    }),
  ];
}
export function insert(view, text, refs = [], { from, to } = view.state.selection.main) {
  const doc = view.state.doc.toString();
  const next = shiftSpans(view.state.field(spans), from, to, text.length, refs);
  checkSpans(doc.slice(0, from) + text + doc.slice(to), next);
  view.dispatch({
    changes: { from, to, insert: text },
    effects: set.of(next),
    annotations: isolateHistory.of('full'),
    selection: { anchor: from + text.length },
    scrollIntoView: true,
  });
  view.focus();
}
export function writeEditor(view, text, refs) {
  const a = view.state.doc.toString();
  if (text === a && JSON.stringify(refs) === JSON.stringify(view.state.field(spans))) return;
  view.dispatch({
    changes: { from: 0, to: a.length, insert: text },
    effects: set.of(refs),
    annotations: [silent.of(true), isolateHistory.of('full')],
  });
}
