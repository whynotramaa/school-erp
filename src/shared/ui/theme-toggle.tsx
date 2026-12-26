'use client';

import { useSyncExternalStore } from 'react';
import { Button } from './button';
import { Icon } from './icon';

const watch = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isDark = () => document.documentElement.dataset.theme === 'dark';

const setTheme = (theme: 'light' | 'dark') => {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  root.dataset.theme = theme;
  void root.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  localStorage.setItem('theme', theme);
};

export function ThemeToggle() {
  const dark = useSyncExternalStore(watch, isDark, () => false);
  return (
    <Button variant="ghost" size="icon" aria-label={dark ? 'Use light mode' : 'Use dark mode'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      <span className="theme-icon">
        <Icon name="darkMode" />
        <Icon name="lightMode" />
      </span>
    </Button>
  );
}
