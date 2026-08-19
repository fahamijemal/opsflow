import type { PresenceViewerDto } from '@opsflow/shared';

type PresenceIndicatorProps = {
  viewers: PresenceViewerDto[];
  currentUserId?: string;
};

export function PresenceIndicator({
  viewers,
  currentUserId,
}: PresenceIndicatorProps) {
  const others = viewers.filter((v) => v.userId !== currentUserId);

  if (others.length === 0) {
    return null;
  }

  const label =
    others.length === 1
      ? `Also viewing: ${others[0]!.displayName}`
      : `Also viewing: ${others.map((v) => v.displayName).join(', ')}`;

  return (
    <p
      aria-live="polite"
      className="mb-3 w-fit rounded-card border border-opsflow-border bg-opsflow-page-bg px-3 py-2 text-sm text-opsflow-text-secondary"
    >
      {label}
    </p>
  );
}
