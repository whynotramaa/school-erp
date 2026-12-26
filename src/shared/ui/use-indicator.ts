import { useLayoutEffect, useRef } from 'react';

export function useIndicator<Box extends HTMLElement>(value: string) {
  const box = useRef<Box>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const parent = box.current;
    const thumb = bar.current;
    if (!parent || !thumb) return;
    const place = () => {
      const active = parent.querySelector<HTMLElement>('[role][data-state=checked], [role][data-state=active]');
      if (!active) return;
      const first = thumb.style.width === '';
      if (first) thumb.style.transition = 'none';
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translateX(${active.offsetLeft}px)`;
      if (!first) return;
      void thumb.offsetWidth;
      thumb.style.transition = '';
    };
    place();
    const watcher = new ResizeObserver(place);
    watcher.observe(parent);
    for (const child of parent.children) if (child !== thumb) watcher.observe(child);
    return () => watcher.disconnect();
  }, [value]);
  return { box, bar };
}
