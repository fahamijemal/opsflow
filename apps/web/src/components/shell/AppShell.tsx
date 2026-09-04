'use client';

import type { AuthUserDto } from '@opsflow/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut as nextAuthSignOut } from 'next-auth/react';
import type { ReactNode } from 'react';
import { NotificationBell } from '@/components/notification-bell';
import { clearAccessToken } from '@/lib/auth-token';
import {
  PRIMARY_NAV,
  SECONDARY_NAV,
  filterNavByPermissions,
  isNavActive,
} from './navConfig';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

type Props = {
  user: AuthUserDto;
  children: ReactNode;
};

export function AppShell({ user, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const primary = filterNavByPermissions(PRIMARY_NAV, user.permissions);
  const secondary = filterNavByPermissions(SECONDARY_NAV, user.permissions);
  const canNotify = user.permissions.includes('notifications:read');

  async function signOut() {
    clearAccessToken();
    await nextAuthSignOut({ redirect: false });
    router.replace('/login');
  }

  return (
    <div className="flex min-h-screen bg-opsflow-page-bg">
      <aside className="flex w-sidebar shrink-0 flex-col bg-opsflow-sidebar-bg text-opsflow-sidebar-text">
        <div className="border-b border-white/10 px-5 py-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-opsflow-sidebar-accent text-sm font-bold text-white"
              aria-hidden
            >
              ∞
            </span>
            <div>
              <div className="text-base font-bold text-white">OpsFlow</div>
              <div className="text-[11px] font-medium tracking-wide text-opsflow-sidebar-text">
                Management Suite
              </div>
            </div>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label="Main">
          {primary.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? 'rounded-md border-l-[3px] border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/20 px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-accent'
                    : 'rounded-md border-l-[3px] border-transparent px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-text hover:bg-white/5 hover:text-white'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/10 px-3 py-4">
          {secondary.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? 'mb-1 block rounded-md border-l-[3px] border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/20 px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-accent'
                    : 'mb-1 block rounded-md border-l-[3px] border-transparent px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-text hover:bg-white/5 hover:text-white'
                }
              >
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={signOut}
            className="w-full rounded-md px-3 py-2.5 text-left text-sm font-medium text-opsflow-sidebar-text hover:bg-white/5 hover:text-white"
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-end gap-4 border-b border-opsflow-border bg-opsflow-surface px-6">
          <a
            href="mailto:support@opsflow.local"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-opsflow-border text-opsflow-text-secondary hover:bg-opsflow-page-bg"
            aria-label="Help"
            title="Support"
          >
            ?
          </a>
          {canNotify ? <NotificationBell enabled /> : null}
          <Link
            href="/profile"
            className="flex items-center gap-2 text-sm text-opsflow-text-primary hover:opacity-80"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-opsflow-page-bg text-xs font-semibold text-opsflow-text-secondary">
              {initials(user.displayName || user.name || user.email)}
            </span>
            <span>Profile</span>
          </Link>
        </header>

        <main className="flex-1 overflow-auto p-page-pad">{children}</main>
      </div>
    </div>
  );
}
