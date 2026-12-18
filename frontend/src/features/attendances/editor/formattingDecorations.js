import { InlineImageWidget } from './images/InlineImageWidget';
import { StateField, StateEffect } from '@codemirror/state';
import {
  Decoration,
  ViewPlugin,
  WidgetType,
  EditorView,
} from '@codemirror/view';
import { parseFormatting } from './formattingParser';

export const setVisuals = StateEffect.define();
export const visualsField = StateField.define({
  create: () => new Map(),
  update: (old, tr) => tr.effects.find((e) => e.is(setVisuals))?.value ?? old,
});

class Marker extends WidgetType {
  constructor(label) {
    super();
    this.label = label;
  }
  eq(other) {
    return this.label === other.label;
  }
  toDOM() {
    const span = document.createElement('span');
    span.textContent = this.label;
    return span;
  }
  ignoreEvent() {
    return false;
  }
}

// A decoração direta de linha participa da medição de altura do CodeMirror.
function analyze(state) {
  const tokens = parseFormatting(state.doc.toString());
  const lines = Decoration.set(
    tokens
      .filter((t) => t.kind === 'heading')
      .map((t) =>
        Decoration.line({ class: 'dh-editor-heading' }).range(t.from),
      ),
  );
  return { tokens, lines };
}
const syntax = StateField.define({
  create: analyze,
  update: (old, tr) => (tr.docChanged ? analyze(tr.state) : old),
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.lines),
});

function decorate(view, tokens) {
  const ranges = [];
  const selection = view.state.selection.main;
  const { from: visibleStart, to: visibleEnd } = view.viewport;
  for (const { kind, from, to, start, end, title, url } of tokens) {
    if (from > visibleEnd) break;
    if (to < visibleStart) continue;
    const editing =
      view.hasFocus &&
      (selection.empty
        ? selection.head >= from && selection.head <= to
        : selection.from < to && selection.to > from);
    if (kind === 'heading') {
      if (!editing) ranges.push(Decoration.replace({}).range(from, start));
      continue;
    }
    if (kind === 'bullet' || kind === 'image') {
      if (!editing) {
        const widget =
          kind === 'bullet'
            ? new Marker('•')
            : new InlineImageWidget(
                title,
                url,
                view.state.field(visualsField).get(url),
              );
        ranges.push(Decoration.replace({ widget }).range(from, to));
      }
      continue;
    }
    if (!editing && start > from) {
      ranges.push(
        Decoration.replace({}).range(from, start),
        Decoration.replace({}).range(end, to),
      );
    }
    const attributes =
      kind === 'link' ? { 'data-link-start': String(from) } : {};
    ranges.push(
      Decoration.mark({ class: 'dh-' + kind, attributes }).range(start, end),
    );
  }
  return Decoration.set(ranges, true);
}

export function formatting(openLink) {
  const plugin = ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.tokens = view.state.field(syntax).tokens;
        this.decorations = decorate(view, this.tokens);
      }
      update(update) {
        if (update.docChanged) this.tokens = update.state.field(syntax).tokens;
        if (
          update.startState.field(visualsField) !==
            update.state.field(visualsField) ||
          update.docChanged ||
          update.selectionSet ||
          update.focusChanged ||
          update.viewportChanged
        )
          this.decorations = decorate(update.view, this.tokens);
      }
    },
    { decorations: (v) => v.decorations },
  );
  return [
    syntax,
    plugin,
    EditorView.domEventHandlers({
      mousedown(event, view) {
        const link = event.target.closest('[data-link-start]');
        if (
          view.state.readOnly ||
          !link ||
          event.button !== 0 ||
          event.shiftKey
        )
          return false;
        const token = view
          .plugin(plugin)
          .tokens.find(
            (t) =>
              t.kind === 'link' && t.from === Number(link.dataset.linkStart),
          );
        if (!token) return false;
        const { left, bottom, top } = link.getBoundingClientRect();
        const { doc, selection } = view.state;
        const { clientX, clientY } = event;
        // Permitir seleção por arrasto sem abrir o formulário.
        window.addEventListener(
          'mouseup',
          (up) => {
            if (
              Math.hypot(up.clientX - clientX, up.clientY - clientY) < 5 &&
              view.dom.isConnected
            )
              openLink({ ...token, view, left, bottom, top, doc, selection, anchor:link });
          },
          { once: true },
        );
        return false;
      },
    }),
  ];
}
