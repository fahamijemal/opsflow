'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  AnalyticsOverviewDto,
  AuthUserDto,
  PropertyOccupancyAnalyticsDto,
  PropertyStatus,
  WorkflowCompletionRateDto,
} from '@opsflow/shared';
import {
  API_PATHS,
  CONTACT_LOG_TYPES,
  PROPERTY_STATUSES,
} from '@opsflow/shared';
import { useState } from 'react';
import { apiDownload, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { KpiCard } from '@/components/ui/KpiCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { WorkflowCompletionChart } from './workflow-completion-chart';

function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
      {label}
      <input
        type="date"
        className="opsflow-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export default function AnalyticsPage() {
  const [chartDays, setChartDays] = useState<30 | 90>(30);
  const [chartFrom, setChartFrom] = useState('');
  const [chartTo, setChartTo] = useState('');
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const [exportPropertyStatus, setExportPropertyStatus] = useState<
    PropertyStatus | ''
  >('');
  const [exportLogType, setExportLogType] = useState<
    (typeof CONTACT_LOG_TYPES)[number] | ''
  >('');
  const [occupancyFrom, setOccupancyFrom] = useState('');
  const [occupancyTo, setOccupancyTo] = useState('');
  const [exporting, setExporting] = useState<
    'property-occupancy' | 'client-activity' | null
  >(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const chartUsesCustomRange = chartFrom !== '' && chartTo !== '';

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('analytics:read') ?? false;
  const canReports =
    meQuery.data?.permissions.includes('analytics:reports') ?? false;

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview'],
    enabled: canRead,
    queryFn: () => apiFetch<AnalyticsOverviewDto>(API_PATHS.analyticsOverview),
  });

  const completionQuery = useQuery({
    queryKey: [
      'analytics',
      'workflow-completion-rate',
      chartUsesCustomRange
        ? { from: chartFrom, to: chartTo }
        : { days: chartDays },
    ],
    enabled: canReports && (!chartUsesCustomRange || chartFrom <= chartTo),
    queryFn: () =>
      apiFetch<WorkflowCompletionRateDto>(
        API_PATHS.analyticsWorkflowCompletionRate(
          chartUsesCustomRange
            ? { from: chartFrom, to: chartTo }
            : { days: chartDays },
        ),
      ),
  });

  const occupancyRangeReady =
    (occupancyFrom === '' && occupancyTo === '') ||
    (occupancyFrom !== '' &&
      occupancyTo !== '' &&
      occupancyFrom <= occupancyTo);

  const occupancyQuery = useQuery({
    queryKey: [
      'analytics',
      'property-occupancy',
      { from: occupancyFrom, to: occupancyTo },
    ],
    enabled: canReports && occupancyRangeReady,
    queryFn: () =>
      apiFetch<PropertyOccupancyAnalyticsDto>(
        API_PATHS.analyticsPropertyOccupancy({
          from: occupancyFrom || undefined,
          to: occupancyTo || undefined,
        }),
      ),
  });

  async function handleExport(
    reportType: 'property-occupancy' | 'client-activity',
  ) {
    setExportError(null);
    setExporting(reportType);
    try {
      const path =
        reportType === 'property-occupancy'
          ? API_PATHS.analyticsExport(reportType, {
              from: exportFrom || undefined,
              to: exportTo || undefined,
              propertyStatus: exportPropertyStatus || undefined,
            })
          : API_PATHS.analyticsExport(reportType, {
              from: exportFrom || undefined,
              to: exportTo || undefined,
              logType: exportLogType || undefined,
            });
      await apiDownload(path, `${reportType}.csv`);
    } catch {
      setExportError('Failed to download report. Please try again.');
    } finally {
      setExporting(null);
    }
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Analytics" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view analytics.
        </p>
      </div>
    );
  }

  const overview = overviewQuery.data;
  const occupancy = occupancyQuery.data;

  return (
    <div>
      <PageHeader
        title="Analytics"
        actions={
          canReports ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={`rounded-card border px-3 py-2 text-sm ${
                  !chartUsesCustomRange && chartDays === 30
                    ? 'border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/10 font-semibold text-opsflow-sidebar-accent'
                    : 'border-opsflow-border text-opsflow-text-secondary'
                }`}
                onClick={() => {
                  setChartFrom('');
                  setChartTo('');
                  setChartDays(30);
                }}
              >
                Last 30 days
              </button>
              <button
                type="button"
                className={`rounded-card border px-3 py-2 text-sm ${
                  !chartUsesCustomRange && chartDays === 90
                    ? 'border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/10 font-semibold text-opsflow-sidebar-accent'
                    : 'border-opsflow-border text-opsflow-text-secondary'
                }`}
                onClick={() => {
                  setChartFrom('');
                  setChartTo('');
                  setChartDays(90);
                }}
              >
                Last 90 days
              </button>
            </div>
          ) : null
        }
      />

      {overviewQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading KPIs…</p>
      ) : null}
      {overviewQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load analytics overview.
        </p>
      ) : null}

      {overview ? (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Properties" value={overview.properties.total} />
            <KpiCard label="Active clients" value={overview.clients.active} />
            <KpiCard label="Open workflows" value={overview.workflows.open} />
            <KpiCard label="Documents" value={overview.documents.total} />
          </div>
          {overview.generatedAt ? (
            <p className="-mt-4 mb-8 text-xs text-opsflow-text-muted">
              As of {new Date(overview.generatedAt).toLocaleString()}
            </p>
          ) : null}

          <section className="mb-8">
            <h2 className="mb-3 text-section-title font-semibold">
              Properties by status
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {PROPERTY_STATUSES.map((status) => {
                const row = overview.properties.byStatus.find(
                  (s) => s.status === status,
                );
                return (
                  <KpiCard key={status} label={status} value={row?.count ?? 0} />
                );
              })}
            </div>
          </section>

          {canReports ? (
            <section className="opsflow-card mb-8">
              <h2 className="mb-4 text-base font-semibold">
                Workflow Completion Rate
              </h2>
              <div className="mb-4 flex flex-wrap gap-3">
                <DateInput label="From" value={chartFrom} onChange={setChartFrom} />
                <DateInput label="To" value={chartTo} onChange={setChartTo} />
              </div>
              {chartFrom !== '' && chartTo !== '' && chartFrom > chartTo ? (
                <p role="alert" className="mb-3 text-sm text-opsflow-danger">
                  From date must be on or before to date.
                </p>
              ) : null}
              {completionQuery.isLoading ? (
                <p className="text-opsflow-text-secondary">Loading chart…</p>
              ) : null}
              {completionQuery.isError ? (
                <p role="alert" className="text-opsflow-danger">
                  Failed to load completion-rate chart.
                </p>
              ) : null}
              {completionQuery.data ? (
                <WorkflowCompletionChart data={completionQuery.data} />
              ) : null}
            </section>
          ) : null}

          {canReports ? (
            <section className="mb-8">
              <h2 className="mb-3 text-base font-semibold">Occupancy breakdown</h2>
              <div className="mb-3 flex flex-wrap gap-3">
                <DateInput
                  label="From"
                  value={occupancyFrom}
                  onChange={setOccupancyFrom}
                />
                <DateInput
                  label="To"
                  value={occupancyTo}
                  onChange={setOccupancyTo}
                />
              </div>
              {occupancyQuery.isLoading ? (
                <p className="text-opsflow-text-secondary">Loading occupancy…</p>
              ) : null}
              {occupancyQuery.isError ? (
                <p role="alert" className="text-opsflow-danger">
                  Failed to load occupancy breakdown.
                </p>
              ) : null}
              {occupancy ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <KpiCard label="Records in range" value={occupancy.totalRecords} />
                  <KpiCard label="Leases started" value={occupancy.startedInRange} />
                  <KpiCard label="Leases ended" value={occupancy.endedInRange} />
                </div>
              ) : null}
            </section>
          ) : null}

          {canReports ? (
            <section className="opsflow-card">
              <h2 className="mb-4 text-base font-semibold">Export CSV</h2>
              <div className="mb-3 flex flex-wrap gap-3">
                <DateInput label="From" value={exportFrom} onChange={setExportFrom} />
                <DateInput label="To" value={exportTo} onChange={setExportTo} />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
                  Property status
                  <select
                    className="opsflow-input"
                    value={exportPropertyStatus}
                    onChange={(e) =>
                      setExportPropertyStatus(
                        e.target.value as PropertyStatus | '',
                      )
                    }
                  >
                    <option value="">All</option>
                    {PROPERTY_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={exporting !== null}
                  className="opsflow-btn-primary"
                  onClick={() => handleExport('property-occupancy')}
                >
                  {exporting === 'property-occupancy'
                    ? 'Downloading…'
                    : 'Property occupancy'}
                </button>
                <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
                  Log type
                  <select
                    className="opsflow-input"
                    value={exportLogType}
                    onChange={(e) =>
                      setExportLogType(
                        e.target.value as (typeof CONTACT_LOG_TYPES)[number] | '',
                      )
                    }
                  >
                    <option value="">All</option>
                    {CONTACT_LOG_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={exporting !== null}
                  className="opsflow-btn-primary"
                  onClick={() => handleExport('client-activity')}
                >
                  {exporting === 'client-activity'
                    ? 'Downloading…'
                    : 'Client activity'}
                </button>
              </div>
              {exportError ? (
                <p role="alert" className="mt-3 text-sm text-opsflow-danger">
                  {exportError}
                </p>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
