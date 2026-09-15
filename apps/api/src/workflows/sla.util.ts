import type { SlaState, WorkflowInstanceStatus, WorkflowStageDef } from '@opsflow/shared';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Stage SLA window as a fraction of the due window (workflow-009). */
const DUE_SOON_FRACTION = 0.25;

/**
 * workflow-009 — due timestamp for a stage given its entry time and `dueInDays`.
 * Returns null when the stage has no SLA window.
 */
export function computeDueAt(
  stageEnteredAt: Date | null | undefined,
  dueInDays: number | null | undefined,
): Date | null {
  if (!stageEnteredAt || !dueInDays || dueInDays <= 0) return null;
  return new Date(stageEnteredAt.getTime() + dueInDays * MS_PER_DAY);
}

/**
 * workflow-009 — read-side SLA state. `dueInDays` null/absent → `onTrack`.
 *
 * - `breached` when now > dueAt
 * - `dueSoon` when now > dueAt - 25% of the window (or dueAt - 1 day when `dueInDays >= 4`)
 * - otherwise `onTrack`
 */
export function computeSlaState(
  stageEnteredAt: Date | null | undefined,
  dueInDays: number | null | undefined,
  now: Date = new Date(),
): SlaState {
  const dueAt = computeDueAt(stageEnteredAt, dueInDays);
  if (!dueAt) return 'onTrack';
  if (now.getTime() > dueAt.getTime()) return 'breached';

  const window = (dueInDays as number) * MS_PER_DAY;
  const buffer =
    (dueInDays as number) >= 4 ? MS_PER_DAY : window * DUE_SOON_FRACTION;
  if (now.getTime() > dueAt.getTime() - buffer) return 'dueSoon';
  return 'onTrack';
}

/**
 * workflow-007 — `floor(currentStageIndex / totalStages * 100)`.
 * Completed workflows report 100.
 */
export function computeProgressPercent(
  stages: readonly WorkflowStageDef[],
  currentStage: string,
  status: WorkflowInstanceStatus,
): number {
  if (status === 'Approved') return 100;
  if (stages.length === 0) return 0;
  const idx = stages.findIndex((s) => s.key === currentStage);
  if (idx < 0) return 0;
  return Math.floor((idx / stages.length) * 100);
}
