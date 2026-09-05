'use client';

import type { AuthUserDto } from '@opsflow/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut as nextAuthSignOut } from 'next-auth/react';
import { useState, type ReactNode } from 'react';
import { NotificationBell } from '@/components/notification-bell';
import { AvatarInitials } from '@/components/ui/AvatarInitials';
import { clearAccessToken } from '@/lib/auth-token';
import {
  PRIMARY_NAV,
  SECONDARY_NAV,
  filterNavByPermissions,
  isNavActive,
} from './navConfig';

type Props = {
  user: AuthUserDto;
  children: ReactNode;
};

export function AppShell({ user, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const primary = filterNavByPermissions(PRIMARY_NAV, user.permissions);
  const secondary = filterNavByPermissions(SECONDARY_NAV, user.permissions);
  const canNotify = user.permissions.includes('notifications:read');

  async function signOut() {
    clearAccessToken();
    await nextAuthSignOut({ redirect: false });
    router.replace('/login');
  }

  const renderNavItems = () => (
    <>
      <div className="border-b border-white/10 px-5 py-6">
        <div className="flex items-center justify-between">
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
          <button
            type="button"
            className="md:hidden text-white hover:text-opsflow-sidebar-accent p-1"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label="Main">
        {primary.map((item) => {
          const active = isNavActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={
                active
                  ? 'flex items-center gap-2.5 rounded-md border-l-[3px] border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/20 px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-accent'
                  : 'flex items-center gap-2.5 rounded-md border-l-[3px] border-transparent px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-text hover:bg-white/5 hover:text-white'
              }
            >
              <span className="w-4 shrink-0 text-center text-xs opacity-80" aria-hidden>
                {item.icon}
              </span>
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
              onClick={() => setMobileOpen(false)}
              className={
                active
                  ? 'mb-1 flex items-center gap-2.5 rounded-md border-l-[3px] border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/20 px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-accent'
                  : 'mb-1 flex items-center gap-2.5 rounded-md border-l-[3px] border-transparent px-3 py-2.5 text-sm font-medium text-opsflow-sidebar-text hover:bg-white/5 hover:text-white'
              }
            >
              <span className="w-4 shrink-0 text-center text-xs opacity-80" aria-hidden>
                {item.icon}
              </span>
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
    </>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-opsflow-page-bg">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-sidebar shrink-0 flex-col bg-opsflow-sidebar-bg text-opsflow-sidebar-text min-h-screen">
        {renderNavItems()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-opsflow-sidebar-bg text-opsflow-sidebar-text transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderNavItems()}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-opsflow-border bg-opsflow-surface px-4 md:justify-end md:px-6">
          <button
            type="button"
            className="flex items-center justify-center p-2 text-opsflow-text-primary md:hidden rounded-md border border-opsflow-border"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <div className="flex items-center gap-3">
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
              <AvatarInitials
                name={user.displayName || user.name || user.email}
                className="h-8 w-8 bg-opsflow-page-bg text-opsflow-text-secondary"
              />
              <span className="hidden sm:inline">Profile</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-x-auto p-4 md:p-page-pad">{children}</main>
      </div>
    </div>
  );
}
