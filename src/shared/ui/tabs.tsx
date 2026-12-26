'use client';

import { Tabs as TabsPrimitive } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { useIndicator } from './use-indicator';

export function Tabs({ label, tabs }: { label: string; tabs: readonly [Tab, ...Tab[]] }) {
  const [value, setValue] = useState(tabs[0].value);
  const { box, bar } = useIndicator<HTMLDivElement>(value);
  return (
    <TabsPrimitive.Root value={value} onValueChange={setValue}>
      <TabsPrimitive.List ref={box} aria-label={label} className="utabs">
        <span ref={bar} aria-hidden="true" className="ind" />
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger key={tab.value} value={tab.value}>
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {tabs.map((tab) => (
        <TabsPrimitive.Content key={tab.value} value={tab.value} className="tpanel">
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

export type Tab = { value: string; label: string; content: ReactNode };
