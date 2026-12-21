import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
// Native popovers escape the modal's clipping and stacking contexts.
export function followAnchor(reference, node, placement = 'bottom-start') {
  let generation = 0;
  node.style.visibility = 'hidden';
  const update = async () => {
    const current = ++generation;
    const { x, y } = await computePosition(reference, node, {
      placement,
      strategy: 'fixed',
      middleware: [
        offset(7),
        flip({ padding: 8 }),
        shift({ padding: 8 }),
        size({
          padding: 8,
          apply({ availableHeight, availableWidth }) {
            if (current !== generation) return;
            node.style.setProperty('--available-height', Math.max(0, availableHeight) + 'px');
            node.style.setProperty('--available-width', Math.max(0, availableWidth) + 'px');
          },
        }),
      ],
    });
    if (current === generation)
      Object.assign(node.style, { left: x + 'px', top: y + 'px', visibility: 'visible' });
  };
  const stop = autoUpdate(reference, node, update, { animationFrame: true });
  return () => {
    generation++;
    stop();
  };
}
