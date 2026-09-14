import type { NavItem } from './navConfig';

/** Portal sidebar — no staff admin modules (customer-006 / DS-PORTAL-HOME). */
export const PORTAL_PRIMARY_NAV: NavItem[] = [
  { label: 'Home', href: '/portal', icon: '⌂' },
  {
    label: 'My Services',
    href: '/portal/my-services',
    icon: '⇢',
    match: '/portal/my-services',
  },
  {
    label: 'Browse services',
    href: '/portal/services',
    icon: '▦',
    match: '/portal/services',
  },
];

export const PORTAL_SECONDARY_NAV: NavItem[] = [
  {
    label: 'Profile',
    href: '/portal/profile',
    icon: '☺',
    match: '/portal/profile',
  },
];

export function isPortalNavActive(pathname: string, item: NavItem): boolean {
  const base = item.match ?? item.href;
  if (base === '/portal') {
    return pathname === '/portal' || pathname === '/portal/';
  }
  return pathname === base || pathname.startsWith(`${base}/`);
}
