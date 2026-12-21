import { followAnchor } from '../followAnchor';
import { useLayoutEffect, useRef, useEffectEvent } from 'react';

export function AnchoredPopover({ anchor, placement, onDismiss, focus, children, ...props }) {
  const ref = useRef(null);
  const dismiss = useEffectEvent(onDismiss);
  useLayoutEffect(() => {
    const node = ref.current,
      target = anchor.current;
    if (!target) return;
    const trigger = target.contextElement || target;
    const outside = (e) => {
      if (!node.contains(e.target) && !trigger.contains(e.target)) dismiss();
    };
    const escape = (e) => {
      if (e.key !== 'Escape' || node.querySelector(':popover-open')) return;
      e.preventDefault();
      e.stopPropagation();
      trigger.focus({ preventScroll: true });
      dismiss();
    };
    node.showPopover();
    const stop = followAnchor(target, node, placement);
    const frame = requestAnimationFrame(() => {
      if (focus) node.querySelector('input,button')?.focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      stop();
      if (node.matches(':popover-open')) node.hidePopover();
    };
  }, [anchor, placement, focus]);
  return (
    <div {...props} ref={ref} popover="manual">
      {children}
    </div>
  );
}
