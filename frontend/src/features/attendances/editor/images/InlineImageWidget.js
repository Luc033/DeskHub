import { WidgetType } from '@codemirror/view';
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import SolidIcon from './SolidIcon';
import { iconRegistry, symbols } from './iconRegistry.js';

const roots = new WeakMap();
export class InlineImageWidget extends WidgetType {
  constructor(title, url, visual) {
    super();
    this.title = title;
    this.url = url;
    this.icon = symbols[visual?.previewIcon] ?? iconRegistry.get(url)?.icon;
    this.color =
      visual?.previewColor ?? iconRegistry.get(url)?.tone ?? 'neutral';
  }
  eq(other) {
    return (
      this.title === other.title &&
      this.url === other.url &&
      this.icon === other.icon &&
      this.color === other.color
    );
  }
  toDOM() {
    const entry = iconRegistry.get(this.url);
    const span = document.createElement('span');
    span.className =
      'dh-inline-image dh-icon-' +
      (this.color.startsWith('#') ? 'custom' : this.color);
    if (this.color.startsWith('#'))
      span.style.setProperty('--em-color', this.color);
    span.title = this.title || entry?.label || 'Imagem';
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', span.title);
    const root = createRoot(span);
    roots.set(span, root);
    root.render(createElement(SolidIcon, { icon: this.icon }));
    return span;
  }
  destroy(span) {
    const root = roots.get(span);
    if (root) queueMicrotask(() => root.unmount());
  }
  ignoreEvent() {
    return false;
  }
}
