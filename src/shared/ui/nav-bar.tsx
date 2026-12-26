'use client';

import Link from 'next/link';
import { Fragment, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BrandMark } from './brand-mark';
import { Button } from './button';
import { Dialog, DialogContent, DialogTrigger } from './dialog';
import { Icon, type IconName } from './icon';
import { LinkPending } from './link-pending';
import { ThemeToggle } from './theme-toggle';

export type NavItem = { href: string; label: string; icon: IconName; group?: string; last?: boolean };

const watch = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ['data-nav'] });
  return () => observer.disconnect();
};
const isCollapsed = () => document.documentElement.dataset.nav === 'col';
const setCollapsed = (collapsed: boolean) => {
  document.documentElement.dataset.nav = collapsed ? 'col' : 'open';
  localStorage.setItem('nav', collapsed ? 'col' : 'open');
};

export function NavBar({ items, current, status }: { items: readonly NavItem[]; current: string; status?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const collapsed = useSyncExternalStore(watch, isCollapsed, () => false);
  const linkTo = (item: NavItem) => (
    <Fragment key={item.href}>
      {item.group && <p className="group">{item.group}</p>}
    <Link
      href={item.href}
      aria-current={item.href === current ? 'page' : undefined}
      data-tip={collapsed && !open ? item.label : undefined}
      onClick={() => setOpen(false)}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
      <LinkPending spin />
    </Link>
    </Fragment>
  );
  const links = items.filter((item) => !item.last).map(linkTo);
  const rest = <div className="rest">{items.filter((item) => item.last).map(linkTo)}</div>;
  return (
    <>
      <nav aria-label="Main" className="side app-side">
        <Link href="/" className="brand" aria-label="Kyambridge home">
          <BrandMark size={26} />
          <span>Kyambridge</span>
        </Link>
        {links}
        {rest}
        <div className="foot">
          <div className="status">{status}</div>
          <div className="tools">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              aria-label={collapsed ? 'Open sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              <Icon name="sidebar" />
            </Button>
          </div>
        </div>
      </nav>
      <header className="top app-top">
        <Link href="/" className="brand">
          <BrandMark size={26} />
          Kyambridge
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {status}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="Menu">
                <Icon name="menu" />
              </Button>
            </DialogTrigger>
            <DialogContent title="Menu" side="right">
              <nav aria-label="Main" className="app-nav">
                {links}
                {rest}
              </nav>
              <div className="mt-auto pt-4">
                <ThemeToggle />
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </header>
    </>
  );
}
