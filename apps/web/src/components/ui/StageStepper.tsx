import type { SlaState } from '@opsflow/shared';

type Stage = {
  key: string;
  name: string;
  dueInDays?: number | null;
  commentRequired?: boolean;
};

type Props = {
  stages: Stage[];
  currentStageKey: string;
  status?: string;
  /** workflow-009 — SLA state for the current stage. */
  slaState?: SlaState;
  /** workflow-009 — ISO due timestamp for the current stage. */
  currentStageDueAt?: string | null;
};

const SLA_LABEL: Record<SlaState, string> = {
  onTrack: 'On track',
  dueSoon: 'Due soon',
  breached: 'Breached',
};

const SLA_CLASS: Record<SlaState, string> = {
  onTrack: 'text-opsflow-success',
  dueSoon: 'text-opsflow-warning',
  breached: 'text-opsflow-danger',
};

function formatDue(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** workflow-008 — delivery stepper with SLA + due dates. */
export function StageStepper({
  stages,
  currentStageKey,
  status,
  slaState,
  currentStageDueAt,
}: Props) {
  const currentIdx = stages.findIndex((s) => s.key === currentStageKey);
  const allDone = status === 'Approved' || status === 'Completed';

  return (
    <div className="opsflow-card mb-6 overflow-x-auto">
      <ol className="m-0 flex min-w-max list-none items-start gap-0 p-0">
        {stages.map((stage, index) => {
          const done = allDone || (currentIdx >= 0 && index < currentIdx);
          const current = !allDone && index === currentIdx;
          const future = !done && !current;

          return (
            <li key={stage.key} className="flex items-start">
              {index > 0 ? (
                <div
                  className={`mx-2 mt-4 h-0.5 w-10 sm:w-16 ${
                    done || current ? 'bg-opsflow-sidebar-accent' : 'bg-opsflow-border'
                  }`}
                  aria-hidden
                />
              ) : null}
              <div className="flex flex-col items-center gap-2 px-1 text-center">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${
                    done
                      ? 'bg-opsflow-sidebar-accent text-white'
                      : current
                        ? 'border-2 border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/15 text-opsflow-sidebar-accent'
                        : 'border border-opsflow-border bg-opsflow-page-bg text-opsflow-text-muted'
                  }`}
                  aria-current={current ? 'step' : undefined}
                >
                  {done ? '✓' : current ? '◉' : index + 1}
                </span>
                <span
                  className={`max-w-[8rem] text-xs font-medium leading-snug ${
                    future ? 'text-opsflow-text-muted' : 'text-opsflow-text-primary'
                  }`}
                >
                  {stage.name}
                </span>
                {current && currentStageDueAt ? (
                  <span className="text-[11px] text-opsflow-text-muted">
                    Due {formatDue(currentStageDueAt)}
                  </span>
                ) : current && stage.dueInDays ? (
                  <span className="text-[11px] text-opsflow-text-muted">
                    SLA {stage.dueInDays}d
                  </span>
                ) : null}
                {current && slaState ? (
                  <span className={`text-[11px] font-semibold ${SLA_CLASS[slaState]}`}>
                    {SLA_LABEL[slaState]}
                  </span>
                ) : null}
                {current && stage.commentRequired ? (
                  <span className="text-[11px] text-opsflow-text-muted">
                    Comment required
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
