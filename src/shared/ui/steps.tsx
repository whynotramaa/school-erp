import { cn } from 'cn';
import { Fragment, type CSSProperties } from 'react';

export function Steps({ items, current }: { items: readonly string[]; current: number }) {
  return (
    <ol className="steps">
      {items.map((item, index) => (
        <Fragment key={item}>
          {index > 0 && <li aria-hidden="true" className="bar" style={{ '--f': index <= current ? 1 : 0 } as CSSProperties} />}
          <li className={cn('s', index < current && 'done', index === current && 'on')} aria-current={index === current ? 'step' : undefined}>
            <i>{index + 1}</i>
            {item}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
