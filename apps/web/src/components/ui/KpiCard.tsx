type Props = {
  label: string;
  value: string | number;
  subtext?: string;
};

export function KpiCard({ label, value, subtext }: Props) {
  return (
    <div className="opsflow-card">
      <div className="text-xs font-semibold uppercase tracking-wide text-opsflow-text-muted">
        {label}
      </div>
      <div className="mt-2 font-display text-3xl font-semibold text-opsflow-text-primary">
        {value}
      </div>
      {subtext ? (
        <div className="mt-1 text-sm text-opsflow-text-secondary">{subtext}</div>
      ) : null}
    </div>
  );
}
