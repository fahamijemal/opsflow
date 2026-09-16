import type { PermissionCode } from '@opsflow/shared';

export type NavItem = {
  label: string;
  href: string;
  /** Short glyph shown in the sidebar (ui-001 polish). */
  icon: string;
  /** If set, user must have this permission to see the item. */
  permission?: PermissionCode;
  /** Match pathname prefix (e.g. /properties matches /properties/123). */
  match?: string;
};

/** Primary sidebar nav — design-system §4 / ui-001. */
export const PRIMARY_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: '⌂' },
  {
    label: 'Properties',
    href: '/properties',
    icon: '▦',
    permission: 'properties:read',
    match: '/properties',
  },
  {
    label: 'Clients',
    href: '/clients',
    icon: '☷',
    permission: 'clients:read',
    match: '/clients',
  },
  {
    label: 'Documents',
    href: '/documents',
    icon: '▤',
    permission: 'documents:read',
    match: '/documents',
  },
  {
    label: 'Services',
    href: '/services',
    icon: '◈',
    permission: 'services:read',
    match: '/services',
  },
  {
    label: 'Requests',
    href: '/service-requests',
    icon: '⇥',
    permission: 'service-requests:read',
    match: '/service-requests',
  },
  {
    label: 'Workflows',
    href: '/workflows',
    icon: '⇢',
    permission: 'workflows:read',
    match: '/workflows',
  },
  {
    label: 'Users',
    href: '/users',
    icon: '☺',
    permission: 'users:read',
    match: '/users',
  },
  {
    label: 'Analytics',
    href: '/analytics',
    icon: '▣',
    permission: 'analytics:read',
    match: '/analytics',
  },
  {
    label: 'Executive',
    href: '/executive',
    icon: '★',
    permission: 'executive:read',
    match: '/executive',
  },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: 'Settings', href: '/profile', icon: '⚙', match: '/profile' },
];

export function filterNavByPermissions(
  items: NavItem[],
  permissions: readonly string[],
): NavItem[] {
  return items.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
}

export function isNavActive(pathname: string, item: NavItem): boolean {
  const base = item.match ?? item.href;
  if (base === '/dashboard') {
    return pathname === '/dashboard' || pathname === '/';
  }
  return pathname === base || pathname.startsWith(`${base}/`);
}
