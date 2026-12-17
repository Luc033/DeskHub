import { WidgetType } from '@codemirror/view';
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { Image } from 'lucide-react';
import { iconRegistry } from './iconRegistry.js';

const roots = new WeakMap();
export class InlineImageWidget extends WidgetType {
  constructor(title, url) {
    super();
    this.title = title;
    this.url = url;
  }
  eq(other) {
    return this.title === other.title && this.url === other.url;
  }
  toDOM() {
    const entry = iconRegistry.get(this.url);
    const span = document.createElement('span');
    span.className = 'dh-inline-image dh-icon-' + (entry?.tone ?? 'neutral');
    span.title = this.title || entry?.label || 'Imagem';
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', span.title);
    function fallback() {
      const root = createRoot(span);
      roots.set(span, root);
      root.render(createElement(entry?.icon ?? Image, { size: 16, 'aria-hidden': true }));
    }
    if (entry?.src) {
      const img = document.createElement('img');
      img.alt = '';
      img.onerror = () => {
        img.remove();
        fallback();
      };
      img.src = entry.src;
      span.appendChild(img);
    } else fallback();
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
