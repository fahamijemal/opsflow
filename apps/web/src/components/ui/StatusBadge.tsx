import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  Available: 'bg-green-100 text-opsflow-success',
  Occupied: 'bg-blue-100 text-opsflow-info',
  'Under Maintenance': 'bg-amber-100 text-opsflow-warning',
  Decommissioned: 'bg-gray-100 text-opsflow-text-muted',
  Active: 'bg-green-100 text-opsflow-success',
  Inactive: 'bg-gray-100 text-opsflow-text-muted',
  Archived: 'bg-gray-100 text-opsflow-text-muted',
  Lead: 'bg-blue-100 text-opsflow-info',
  Deactivated: 'bg-gray-100 text-opsflow-text-muted',
  Invited: 'bg-amber-100 text-opsflow-warning',
  Pending: 'bg-amber-100 text-opsflow-warning',
  Completed: 'bg-green-100 text-opsflow-success',
  InProgress: 'bg-blue-100 text-opsflow-info',
  Approved: 'bg-green-100 text-opsflow-success',
  Rejected: 'bg-red-100 text-opsflow-danger',
  Attention: 'bg-amber-100 text-opsflow-warning',
  CURRENT: 'bg-opsflow-sidebar-accent text-white',
  // Module 9 — Service catalog & requests
  Draft: 'bg-gray-100 text-opsflow-text-secondary',
  Published: 'bg-green-100 text-opsflow-success',
  Retired: 'bg-gray-100 text-opsflow-text-muted',
  Submitted: 'bg-blue-100 text-opsflow-info',
  InReview: 'bg-amber-100 text-opsflow-warning',
  InDelivery: 'bg-blue-100 text-opsflow-info',
  Cancelled: 'bg-gray-100 text-opsflow-text-muted',
};

type Props = {
  status: string;
  className?: string;
};

export function StatusBadge({ status, className = '' }: Props) {
  const style = STATUS_STYLES[status] ?? 'bg-gray-100 text-opsflow-text-secondary';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style} ${className}`}
    >
      {status}
    </span>
  );
}
