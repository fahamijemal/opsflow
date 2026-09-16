import type { SlaState } from '@opsflow/shared';

const SLA_LABELS: Record<SlaState, string> = {
  onTrack: 'On track',
  dueSoon: 'Due soon',
  breached: 'Breached',
};

const SLA_STYLES: Record<SlaState, string> = {
  onTrack: 'bg-green-100 text-opsflow-success',
  dueSoon: 'bg-amber-100 text-opsflow-warning',
  breached: 'bg-red-100 text-opsflow-danger',
};

type Props = {
  slaState: SlaState;
  className?: string;
};

/** workflow-009 — read-side SLA state indicator. */
export function SlaBadge({ slaState, className = '' }: Props) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${SLA_STYLES[slaState]} ${className}`}
    >
      {SLA_LABELS[slaState]}
    </span>
  );
}
