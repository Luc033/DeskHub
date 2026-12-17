import { history, isolateHistory } from '@codemirror/commands';
import { StateField, Transaction } from '@codemirror/state';

function group(tr) {
  if (!tr.startState.selection.main.empty) return null;
  if (tr.isUserEvent('delete.backward')) return 'backspace';
  if (tr.isUserEvent('delete.forward')) return 'delete';
  if (!tr.isUserEvent('input.type')) return null;
  let kind = null;
  tr.changes.iterChanges((from, to, _start, _end, text) => {
    if (from !== to) return;
    if (/^[\p{L}\p{M}\p{N}_]+$/u.test(text.toString())) kind = 'word';
    else if (/^[ \t]+$/.test(text.toString())) kind = 'space';
  });
  return kind;
}

const lastGroup = StateField.define({
  create: () => null,
  update: (last, tr) =>
    tr.docChanged ? group(tr) : tr.selection || tr.annotation(isolateHistory) ? null : last,
});

export const wordHistory = [
  lastGroup,
  history({
    newGroupDelay: Infinity,
    joinToEvent(tr, adjacent) {
      const kind = group(tr);
      return adjacent && Boolean(kind) && kind === tr.startState.field(lastGroup);
    },
  }),
];

export function replace(
  view,
  text,
  from = view.state.selection.main.from,
  to = view.state.selection.main.to,
) {
  const insert = view.state.toText(text);
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    annotations: [isolateHistory.of('full'), Transaction.userEvent.of('input.insert')],
    scrollIntoView: true,
  });
  view.focus();
}
