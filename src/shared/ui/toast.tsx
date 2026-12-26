'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { Icon } from './icon';

const looks = { success: 'synced', error: 'failed', warning: 'attention', info: 'info', default: 'notice' } as const;

type ToastType = keyof typeof looks | 'loading';
type ToastOptions = { type?: ToastType; description?: string; action?: { label: string; onClick: () => void }; duration?: number };
type Entry = ToastOptions & { id: number; title: string; leaving?: boolean; exitX?: number };

let entries: readonly Entry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const none: readonly Entry[] = [];

const publish = (next: readonly Entry[]) => {
  entries = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const change = (id: number, patch: Partial<Entry>) => publish(entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));

const dismiss = (id: number, exitX = 0) => {
  if (!entries.some((entry) => entry.id === id && !entry.leaving)) return;
  change(id, { leaving: true, exitX });
  setTimeout(() => publish(entries.filter((entry) => entry.id !== id)), 320);
};

export function toast(title: string, options: ToastOptions = {}): number {
  const id = nextId++;
  publish([{ ...options, id, title }, ...entries]);
  entries.filter((entry) => !entry.leaving).slice(4).forEach((entry) => dismiss(entry.id));
  return id;
}

toast.dismiss = dismiss;
toast.promise = async <Result,>(work: Promise<Result>, titles: { loading: string; success: string; error: string }): Promise<Result> => {
  const id = toast(titles.loading, { type: 'loading' });
  try {
    const result = await work;
    change(id, { title: titles.success, type: 'success' });
    return result;
  } catch (cause) {
    change(id, { title: titles.error, type: 'error' });
    throw cause;
  }
};

function Item({ entry, position, offset, expanded, onHeight }: { entry: Entry; position: number; offset: number; expanded: boolean; onHeight: (id: number, height: number) => void }) {
  const { id, title, description, action, type = 'default', duration = 4000, leaving = false, exitX = 0 } = entry;
  const element = useRef<HTMLLIElement>(null);
  const start = useRef<{ x: number; at: number } | null>(null);
  const [entered, setEntered] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (element.current) onHeight(id, element.current.offsetHeight);
  }, [id, title, description, onHeight]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (type === 'loading' || expanded || leaving || drag !== null) return;
    const timer = setTimeout(() => dismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, type, duration, expanded, leaving, drag]);

  const transform = leaving
    ? `translateX(${exitX}px) scale(.96)`
    : !entered
      ? 'translateY(100%) scale(.98)'
      : drag !== null
        ? `translateX(${drag}px)`
        : `translateY(${-(expanded ? offset : position * 10)}px) scale(${expanded ? 1 : 1 - position * 0.05})`;

  const release = (event: PointerEvent) => {
    if (!start.current) return;
    const by = event.clientX - start.current.x;
    const speed = Math.abs(by) / (event.timeStamp - start.current.at);
    start.current = null;
    setDrag(null);
    if (event.type === 'pointerup' && (Math.abs(by) > 90 || (Math.abs(by) > 10 && speed > 0.11))) dismiss(id, by > 0 ? 400 : -400);
  };

  return (
    <li
      ref={element}
      className="toast"
      data-type={type}
      data-front={position === 0 ? '1' : '0'}
      data-hidden={position > 2 ? '1' : '0'}
      style={{
        zIndex: 100 - position,
        transform,
        opacity: leaving || !entered ? 0 : drag === null ? undefined : 1 - Math.min(Math.abs(drag) / 260, 0.8),
        transition: drag === null ? undefined : 'none',
      }}
      onPointerDown={(event) => {
        if ((event.target as Element).closest('button')) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, at: event.timeStamp };
      }}
      onPointerMove={(event) => start.current && setDrag(event.clientX - start.current.x)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className="t-ic">{type === 'loading' ? <span className="spin" /> : <Icon key={type} name={looks[type]} />}</span>
      <span className="t-body">
        <b>{title}</b>
        {description && <span>{description}</span>}
      </span>
      {action && (
        <button
          type="button"
          className="t-act"
          onClick={() => {
            action.onClick();
            dismiss(id);
          }}
        >
          {action.label}
        </button>
      )}
      <button type="button" className="t-x" aria-label="Dismiss" onClick={() => dismiss(id)}>
        <Icon name="close" />
      </button>
    </li>
  );
}

export function Toaster() {
  const shown = useSyncExternalStore(
    subscribe,
    () => entries,
    () => none,
  );
  const [expanded, setExpanded] = useState(false);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const [onHeight] = useState(() => (id: number, height: number) => setHeights((known) => (known[id] === height ? known : { ...known, [id]: height })));
  const staying = shown.filter((entry) => !entry.leaving);
  const heightOf = (entry: Entry | undefined) => (entry ? (heights[entry.id] ?? 0) : 0);
  const offsetOf = (position: number) => staying.slice(0, position).reduce((sum, entry) => sum + heightOf(entry) + 10, 0);
  const open = expanded && staying.length > 0;
  return (
    <ol
      data-toaster=""
      aria-live="polite"
      aria-label="Notifications"
      style={{ height: open ? offsetOf(staying.length) : staying.length ? heightOf(staying[0]) + 24 : 0 }}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={() => setExpanded(true)}
      onBlur={() => setExpanded(false)}
    >
      {shown.map((entry) => {
        const position = Math.max(0, staying.indexOf(entry));
        return <Item key={entry.id} entry={entry} position={position} offset={offsetOf(position)} expanded={open} onHeight={onHeight} />;
      })}
    </ol>
  );
}
