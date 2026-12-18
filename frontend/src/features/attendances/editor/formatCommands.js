import { isolateHistory } from '@codemirror/commands';
import { parseFormatting } from './formattingParser.js';
const marks = { bold: '**', italic: '*', code: '`' };
const cache = new WeakMap();
function analysis(doc) {
  if (!cache.has(doc)) {
    const text = doc.toString();
    const fences = [];
    let open;
    for (const m of text.matchAll(/^[ \t]*```.*$/gm)) {
      if (open === undefined) open = m.index;
      else {
        fences.push([open, m.index + m[0].length]);
        open = undefined;
      }
    }
    if (open !== undefined) fences.push([open, text.length]);
    cache.set(doc, { text, tokens: parseFormatting(text), fences });
  }
  return cache.get(doc);
}
export function shortcut(e) {
  if (e.isComposing || e.keyCode === 229 || e.altKey || e.getModifierState?.('AltGraph')) return;
  if (!e.ctrlKey && !e.metaKey) return e.key === 'Enter' && !e.shiftKey ? 'enter' : undefined;
  if (e.shiftKey)
    return (
      { Digit3: 'heading', Digit7: 'ordered', Digit8: 'bullet' }[e.code] ??
      { '#': 'heading', '&': 'ordered', '*': 'bullet', 3: 'heading', 7: 'ordered', 8: 'bullet' }[e.key]
    );
  return { b: 'bold', i: 'italic', k: 'link' }[e.key.toLowerCase()];
}
function dispatch(view, changes, from, to = from) {
  const reverse = view.state.selection.main.anchor > view.state.selection.main.head;
  const selection =
    from === undefined ? undefined : reverse ? { anchor: to, head: from } : { anchor: from, head: to };
  view.dispatch({ changes, selection, scrollIntoView: true, annotations: isolateHistory.of('full') });
  return true;
}
function protectedRange(state, kind) {
  const { from, to } = state.selection.main;
  const { tokens, fences, text } = analysis(state.doc);
  // Não repartir URLs avulsas. O destino de um link já é protegido pelo token.
  const line = state.doc.lineAt(from);
  const last = state.doc.lineAt(to);
  for (const url of text.slice(line.from, last.to).matchAll(/https?:\/\/[^\s]+/gi)) {
    const a = line.from + url.index,
      b = a + url[0].length;
    if (
      ((from > a && from < b) || (to > a && to < b)) &&
      !tokens.some((t) => ['link', 'image'].includes(t.kind) && t.from < a && a < t.to)
    )
      return true;
  }
  if (fences.some(([a, b]) => a <= to && from <= b)) return true;
  return tokens.some((t) => {
    if (
      !['link', 'image', 'code', 'bold', 'italic'].includes(t.kind) ||
      from >= t.to ||
      to <= t.from ||
      (from <= t.from && to >= t.to)
    )
      return false;
    if (['link', 'image'].includes(t.kind)) return true;
    if (kind === t.kind && ((from === t.start && to >= t.to) || (to === t.end && from <= t.from)))
      return false;
    return (t.kind === 'code' && kind !== 'code') || from < t.start || to > t.end;
  });
}
export function pressed(state, kind) {
  const s = state.selection.main;
  if (['heading', 'ordered', 'bullet'].includes(kind)) {
    const items = lines(state).map((l) => l.kind === kind);
    return items.some(Boolean) ? items.every(Boolean) || 'mixed' : false;
  }
  let mixed = false;
  for (const t of analysis(state.doc).tokens) {
    if (t.kind !== kind) continue;
    if ((s.from >= t.start && s.to <= t.end) || (s.from === t.from && s.to === t.to)) return true;
    if (s.from < t.to && s.to > t.from) mixed = true;
  }
  return mixed ? 'mixed' : false;
}
function style(view, kind, warn) {
  const {
    doc,
    selection: { main: s },
  } = view.state;
  const { text, tokens } = analysis(doc);
  const mark = marks[kind],
    n = mark.length;
  const a = s.from,
    b = s.to;
  const refuse = () => {
    warn('Seleção ambígua. Selecione o texto completo sem cortar a sintaxe.');
    return true;
  };
  if (protectedRange(view.state, kind)) return refuse();
  if (s.empty) {
    const t = tokens.find((t) => t.kind === kind && t.start <= a && a <= t.end);
    if (t && a === t.end) return dispatch(view, [], t.to);
    const combined =
      t && tokens.find((other) => other.from === t.start && other.to === t.end && other.end === a);
    if (combined) return dispatch(view, [], t.to);
    if (t) {
      // Dividir apenas quando o parser reconhece os dois lados.
      const split = mark + mark;
      const next = view.state.changes({ from: a, insert: split }).apply(doc);
      const parts = analysis(next).tokens.filter((part) => part.kind === kind);
      if (parts.some((p) => p.end === a) && parts.some((p) => p.start === a + split.length))
        return dispatch(view, { from: a, insert: split }, a + n);
      return refuse();
    }
    if (
      a >= n &&
      text.slice(a - n, a + n) === mark + mark &&
      !tokens.some((t) => t.from < a + n && t.to > a - n && t.kind === kind)
    )
      return dispatch(view, { from: a - n, to: a + n, insert: '' }, a - n);
    return dispatch(view, { from: a, insert: mark + mark }, a + n);
  }
  const changes = [];
  let start,
    finish,
    delta = 0;
  const pattern = kind === 'code' ? /[^\n]+/g : /[^\n]+(?:\n(?![ \t]*\n)[^\n]+)*/g;
  for (const m of text.slice(a, b).matchAll(pattern)) {
    let x = a + m.index,
      y = x + m[0].length;
    if (!m[0].trim()) continue;
    // Ao repetir uma ação com vários parágrafos, os delimitadores intermediários estão na seleção.
    const first = tokens.find((t) => t.kind === kind && t.start === x && t.to === y);
    const last = tokens.find((t) => t.kind === kind && t.from === x && t.end === y);
    if (first) x = first.from;
    if (last) y = last.to;
    const containing = tokens.find(
      (t) => t.kind === kind && ((t.start <= x && y <= t.end) || (t.from === x && t.to === y)),
    );
    const whole = tokens.filter((t) => t.kind === kind && x <= t.from && y >= t.to);
    let before = '',
      after = '',
      content = text.slice(x, y);
    if (containing) {
      const t = containing;
      if (
        tokens.some(
          (other) =>
            other.from === t.start && other.to === t.end && other.start === x && other.end === y,
        )
      ) {
        x = t.start;
        y = t.end;
      }
      x = Math.max(x, t.start);
      y = Math.min(y, t.end);
      content = text.slice(x, y);
      if (x === t.start) x = t.from;
      else before = mark;
      if (y === t.end) y = t.to;
      else after = mark;
    } else {
      if (kind === 'code' && content.includes('`') && !whole.length) return refuse();
      for (const t of whole.reverse())
        content = content.slice(0, t.from - x) + text.slice(t.start, t.end) + content.slice(t.to - x);
      const lead = content.match(/^\s*/)[0],
        trail = content.match(/\s*$/)[0];
      before = lead + mark;
      after = mark + trail;
      content = content.trim();
    }
    const insert = before + content + after;
    start ??= x + delta + before.length;
    finish = x + delta + insert.length - after.length;
    delta += insert.length - (y - x);
    changes.push({ from: x, to: y, insert });
  }
  if (!changes.length) return refuse();
  const next = view.state.changes(changes).apply(doc);
  const nextTokens = analysis(next).tokens;
  for (const type of ['link', 'image', 'code', 'bold', 'italic']) {
    const count = (list) => list.filter((t) => t.kind === type).length;
    if (type !== kind && count(nextTokens) < count(tokens)) return refuse();
  }
  if (
    !tokens.some((t) => t.kind === kind && t.from < b && t.to > a) &&
    !nextTokens.some((t) => t.kind === kind && t.start <= start && t.end >= start)
  )
    return refuse();
  return dispatch(view, changes, start, finish);
}
export function run(view, kind, { warn = () => {}, open = () => {} } = {}) {
  if (view.state.readOnly) return false;
  const {
    doc,
    selection: { main: s },
  } = view.state;
  if (marks[kind]) return style(view, kind, warn);
  if (kind === 'link' || kind === 'image') {
    const existing =
      kind === 'link' &&
      analysis(doc).tokens.find((t) => t.kind === 'link' && t.from <= s.from && s.to <= t.to);
    if (
      !existing &&
      (protectedRange(view.state, kind) ||
        (kind === 'link' &&
          analysis(doc).tokens.some(
            (t) => ['link', 'image'].includes(t.kind) && s.from < t.to && t.from < s.to,
          )))
    ) {
      warn('Selecione fora do código, imagem ou link.');
      return true;
    }
    const box = view.coordsAtPos(s.head) ?? view.dom.getBoundingClientRect();
    open({
      kind,
      view,
      doc,
      left: box.left,
      top: box.top,
      head: s.head,
      selection: view.state.selection,
      bottom: box.bottom,
      from: s.from,
      to: s.to,
      title: view.state.sliceDoc(s.from, s.to),
      url: '',
      ...existing,
    });
    return true;
  }
  return lineCommand(view, kind);
}
function lines(state) {
  const {
    doc,
    selection: { main: s },
  } = state;
  const first = doc.lineAt(s.from).number,
    last = doc.lineAt(s.empty ? s.to : s.to - 1).number;
  const { fences } = analysis(doc);
  const result = [];
  for (let i = first; i <= last; i++) {
    const l = doc.line(i);
    if (fences.some(([a, b]) => l.from >= a && l.from <= b)) continue;
    const [prefix, indent, marker = ''] = l.text.match(/^([ \t]*)(?:(###|[-*•]|\d+\.)[ \t]+)?/);
    const kind =
      marker === '###' ? 'heading' : marker.endsWith('.') ? 'ordered' : marker ? 'bullet' : null;
    result.push({ ...l, kind, marker, prefix, indent });
  }
  return result;
}
function lineCommand(view, kind) {
  const state = view.state,
    s = state.selection.main;
  const items = lines(state);
  if (kind === 'enter') {
    const l = items[0];
    if (!s.empty || !l || !['ordered', 'bullet'].includes(l.kind) || s.from < l.from + l.prefix.length)
      return false;
    if (l.prefix === l.text) return dispatch(view, { from: l.from, to: l.to, insert: '' }, l.from);
    const insert =
      '\n' + l.indent + (l.kind === 'ordered' ? Number.parseInt(l.marker) + 1 + '.' : l.marker) + ' ';
    return dispatch(view, { from: s.from, insert }, s.from + insert.length);
  }
  const rows = items.filter((l) => l.text.trim());
  if (!rows.length) return true;
  const remove = rows.every((l) => l.kind === kind);
  const prev = rows[0].number > 1 ? state.doc.line(rows[0].number - 1).text : '';
  let num = Number(prev.match(/^\s*(\d+)\.\s/)?.[1] ?? 0);
  const changes = state.changes(
    rows.map((l) => ({
      from: l.from + l.indent.length,
      to: l.from + l.prefix.length,
      insert: remove ? '' : kind === 'heading' ? '### ' : kind === 'ordered' ? ++num + '. ' : '- ',
    })),
  );
  return dispatch(view, changes, changes.mapPos(s.from, 1), changes.mapPos(s.to, 1));
}
