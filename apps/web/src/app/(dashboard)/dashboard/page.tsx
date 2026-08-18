'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PRIMARY_NAV, filterNavByPermissions } from '@/components/shell/navConfig';
import { PageHeader } from '@/components/ui/PageHeader';

const DESCRIPTIONS: Record<string, string> = {
  '/dashboard': 'Overview and quick links',
  '/properties': 'Portfolio, occupancy, and maintenance',
  '/clients': 'Client directory and contact history',
  '/documents': 'Repository, versions, and downloads',
  '/workflows': 'Approvals and stage tracking',
  '/users': 'Team access and roles',
  '/analytics': 'Operational KPIs and trends',
  '/executive': 'Summary, flags, and decision notes',
};

export default function DashboardHomePage() {
  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
  });

  const user = meQuery.data;
  const modules = user
    ? filterNavByPermissions(
        PRIMARY_NAV.filter((n) => n.href !== '/dashboard'),
        user.permissions,
      )
    : [];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={
          user
            ? `Welcome back, ${user.displayName}. Choose a module to continue.`
            : 'Welcome to OpsFlow Management Suite.'
        }
      />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="opsflow-card block transition hover:border-opsflow-sidebar-accent"
          >
            <h2 className="font-display text-xl font-semibold text-opsflow-text-primary">
              {item.label}
            </h2>
            <p className="mt-2 text-sm text-opsflow-text-secondary">
              {DESCRIPTIONS[item.href] ?? 'Open module'}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
