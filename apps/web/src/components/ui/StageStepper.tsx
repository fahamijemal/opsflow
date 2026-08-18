type Stage = {
  key: string;
  name: string;
};

type Props = {
  stages: Stage[];
  currentStageKey: string;
  status?: string;
};

export function StageStepper({ stages, currentStageKey, status }: Props) {
  const currentIdx = stages.findIndex((s) => s.key === currentStageKey);
  const allDone = status === 'Approved' || status === 'Completed';

  return (
    <div className="opsflow-card mb-6 overflow-x-auto">
      <ol className="m-0 flex min-w-max list-none items-center gap-0 p-0">
        {stages.map((stage, index) => {
          const done = allDone || (currentIdx >= 0 && index < currentIdx);
          const current = !allDone && index === currentIdx;
          const future = !done && !current;

          return (
            <li key={stage.key} className="flex items-center">
              {index > 0 ? (
                <div
                  className={`mx-2 h-0.5 w-10 sm:w-16 ${
                    done || current
                      ? 'bg-opsflow-sidebar-accent'
                      : 'bg-opsflow-border'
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
                  className={`max-w-[7rem] text-xs font-medium leading-snug ${
                    future
                      ? 'text-opsflow-text-muted'
                      : 'text-opsflow-text-primary'
                  }`}
                >
                  {stage.name}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
