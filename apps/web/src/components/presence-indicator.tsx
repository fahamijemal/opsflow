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
      style={{
        opacity: 0.85,
        fontSize: '0.9rem',
        margin: '0 0 0.75rem',
        padding: '0.5rem 0.75rem',
        background: '#f4f6f8',
        borderRadius: 4,
        width: 'fit-content',
      }}
    >
      {label}
    </p>
  );
}
