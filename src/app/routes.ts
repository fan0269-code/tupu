import type { Tab } from '../state/store';

export const TAB_HASH: Record<Tab, string> = {
  today: '#today',
  route: '#route',
  review: '#review',
};

export function parseTab(hash: string): Tab | null {
  const value = hash.replace(/^#/, '').toLowerCase();
  if (value === 'today' || value === 'route' || value === 'review') return value;
  return null;
}

export function writeTab(tab: Tab): void {
  if (typeof location === 'undefined') return;
  const target = TAB_HASH[tab];
  if (location.hash !== target) history.replaceState(null, '', target);
}

export function clearTabHash(): void {
  if (typeof location === 'undefined') return;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}
