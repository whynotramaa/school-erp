'use client';

import { useEffect, useRef } from 'react';

const selector = '[data-tip], .ibtn[aria-label]';
const find = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(selector) : null);

export function TooltipLayer() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = layer.current;
    if (!tip) return;
    let timer: ReturnType<typeof setTimeout>;
    let warm = 0;
    const show = (target: HTMLElement) => {
      if (!target.isConnected) return;
      tip.textContent = target.dataset.tip ?? target.getAttribute('aria-label');
      const box = target.getBoundingClientRect();
      const above = box.top - tip.offsetHeight - 8;
      tip.dataset.instant = Date.now() - warm < 400 ? '1' : '0';
      tip.style.left = `${Math.max(8, Math.min(box.left + box.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`;
      tip.style.top = `${above < 8 ? box.bottom + 8 : above}px`;
      tip.dataset.open = '1';
    };
    const hide = () => {
      clearTimeout(timer);
      if (tip.dataset.open === '1') warm = Date.now();
      tip.dataset.open = '0';
    };
    const over = (event: PointerEvent) => {
      const target = find(event.target);
      if (!target || event.pointerType === 'touch') return;
      clearTimeout(timer);
      if (tip.dataset.open === '1' || Date.now() - warm < 400) show(target);
      else timer = setTimeout(() => show(target), 450);
    };
    const out = (event: PointerEvent) => {
      const target = find(event.target);
      if (target && !target.contains(event.relatedTarget as Node | null)) hide();
    };
    const focus = (event: FocusEvent) => {
      const target = find(event.target);
      if (target?.matches(':focus-visible')) show(target);
    };
    const key = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', key);
    addEventListener('scroll', hide, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', hide);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('keydown', key);
      removeEventListener('scroll', hide, true);
    };
  }, []);
  return <div ref={layer} className="tip fixed" aria-hidden="true" />;
}
