export function reveal(node) {
  if (!node) return;
  const container = node.closest('[data-scroll]');
  if (!container) return;
  const a = node.getBoundingClientRect(),
    b = container.getBoundingClientRect();
  if (a.top < b.top || a.bottom > b.bottom) container.scrollTop += a.top - b.top - 12;
  if (a.left < b.left || a.right > b.right) container.scrollLeft += a.left - b.left - 10;
}
