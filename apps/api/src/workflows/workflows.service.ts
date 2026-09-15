import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  PaginatedMeta,
  RoleCode,
  SlaState,
  WorkflowInstanceDto,
  WorkflowInstanceStatus,
  WorkflowLinkEntityType,
  WorkflowStageDef,
  WorkflowTemplateDto,
  WorkflowTransitionDto,
} from '@opsflow/shared';
import {
  isRoleCode,
  isWorkflowInstanceStatus,
  isWorkflowLinkEntityType,
  WORKFLOW_STAGE_ASSIGNEE_TYPES,
} from '@opsflow/shared';
import { Prisma } from '@prisma/client';
import type {
  User,
  WorkflowInstance,
  WorkflowTemplate,
  WorkflowTransition,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { computeDueAt, computeProgressPercent, computeSlaState } from './sla.util';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** workflow-006 — roles allowed to reassign / cancel instances in v1. */
const CANCEL_REASSIGN_ROLES: readonly RoleCode[] = ['admin', 'manager'];

/** Actor shape passed by controllers into workflow actions. */
export type WorkflowActor = {
  userId: string;
  roleCode: RoleCode | null;
  clientId?: string | null;
};

function validationError(message: string): never {
  throw new BadRequestException({
    error: { code: 'VALIDATION_ERROR', message },
  });
}

function invalidTransition(message: string): never {
  throw new BadRequestException({
    error: { code: 'INVALID_TRANSITION', message },
  });
}

function commentRequired(): never {
  throw new BadRequestException({
    error: {
      code: 'COMMENT_REQUIRED',
      message: 'A comment is required to advance this stage',
    },
  });
}

@Injectable()
export class WorkflowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listTemplates(
    page: number,
    pageSize: number,
  ): Promise<{ data: WorkflowTemplateDto[]; meta: PaginatedMeta }> {
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.workflowTemplate.count(),
      this.prisma.workflowTemplate.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      data: rows.map((r) => this.toTemplateDto(r)),
      meta: { page, pageSize, total },
    };
  }

  async createTemplate(input: {
    name?: string;
    stages?: unknown;
  }): Promise<WorkflowTemplateDto> {
    const name = (input.name?.trim() ?? '');
    if (name.length < 1 || name.length > 200) {
      validationError('name is required (1–200 characters)');
    }
    const stages = this.parseStages(input.stages);
    const row = await this.prisma.workflowTemplate.create({
      data: { name, stages: stages as unknown as Prisma.InputJsonValue },
    });
    return this.toTemplateDto(row);
  }

  async listInstances(
    page: number,
    pageSize: number,
  ): Promise<{ data: WorkflowInstanceDto[]; meta: PaginatedMeta }> {
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.workflowInstance.count(),
      this.prisma.workflowInstance.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { template: true },
      }),
    ]);
    return {
      data: rows.map((r) => this.toInstanceDto(r, r.template)),
      meta: { page, pageSize, total },
    };
  }

  async getInstance(id: string): Promise<WorkflowInstanceDto> {
    const row = await this.prisma.workflowInstance.findUnique({
      where: { id },
      include: {
        template: true,
        transitions: {
          orderBy: { createdAt: 'asc' },
          include: { actor: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'WORKFLOW_INSTANCE_NOT_FOUND',
          message: 'Workflow instance not found',
        },
      });
    }
    const { transitions, template, ...instance } = row;
    return this.toInstanceDto(instance, template, transitions);
  }

  async startInstance(
    actorUserId: string,
    input: {
      templateId?: string;
      linkedEntityType?: string;
      linkedEntityId?: string;
    },
  ): Promise<WorkflowInstanceDto> {
    const templateId = input.templateId?.trim() ?? '';
    if (!UUID_RE.test(templateId)) {
      validationError('templateId must be a UUID');
    }
    const linkedEntityTypeRaw = input.linkedEntityType?.trim() ?? '';
    if (!isWorkflowLinkEntityType(linkedEntityTypeRaw)) {
      validationError(
        'linkedEntityType must be Property, Client, Document, or ServiceRequest',
      );
    }
    const linkedEntityId = input.linkedEntityId?.trim() ?? '';
    if (!UUID_RE.test(linkedEntityId)) {
      validationError('linkedEntityId must be a UUID');
    }
    return this.createInstance(
      actorUserId,
      templateId,
      linkedEntityTypeRaw,
      linkedEntityId,
    );
  }

  /**
   * workflow-007 — Module 9 auto-start hook. Creates a delivery instance bound
   * to a ServiceRequest without going through staff-only request validation.
   */
  async startInstanceForServiceRequest(
    actorUserId: string,
    templateId: string,
    serviceRequestId: string,
  ): Promise<WorkflowInstanceDto> {
    return this.createInstance(
      actorUserId,
      templateId,
      'ServiceRequest',
      serviceRequestId,
    );
  }

  private async createInstance(
    actorUserId: string,
    templateId: string,
    linkedEntityType: WorkflowLinkEntityType,
    linkedEntityId: string,
  ): Promise<WorkflowInstanceDto> {
    await this.assertLinkedEntityExists(linkedEntityType, linkedEntityId);

    const template = await this.prisma.workflowTemplate.findUnique({
      where: { id: templateId },
    });
    if (!template) {
      throw new NotFoundException({
        error: {
          code: 'WORKFLOW_TEMPLATE_NOT_FOUND',
          message: 'Workflow template not found',
        },
      });
    }
    const stages = this.parseStages(template.stages);
    const first = stages[0]!;
    const now = new Date();

    const instance = await this.prisma.workflowInstance.create({
      data: {
        templateId,
        linkedEntityType,
        linkedEntityId,
        currentStage: first.key,
        status: 'InProgress',
        stageEnteredAt: now,
      },
    });

    await this.prisma.workflowTransition.create({
      data: {
        workflowInstanceId: instance.id,
        fromStage: null,
        toStage: first.key,
        actorId: actorUserId,
        comment: null,
        action: 'start',
      },
    });

    await this.notifyStageAssignees(
      first,
      instance,
      linkedEntityType,
      linkedEntityId,
      `You are assigned to stage "${first.name}" on a new workflow.`,
      'workflow_stage_assignment',
    );

    return this.getInstance(instance.id);
  }

  async advance(
    id: string,
    actor: WorkflowActor,
    input: { comment?: string | null },
  ): Promise<WorkflowInstanceDto> {
    const row = await this.loadInstanceForAction(id);
    if (row.status !== 'InProgress') {
      invalidTransition('Cannot advance a completed workflow');
    }
    const stages = this.parseStages(row.template.stages);
    const idx = stages.findIndex((s) => s.key === row.currentStage);
    if (idx < 0) {
      invalidTransition('Current stage is not in the template');
    }
    const current = stages[idx]!;
    await this.assertAssignee(current, actor, row);

    const comment = this.parseComment(input.comment);
    if (current.commentRequired === true && !comment) {
      commentRequired();
    }
    const next = stages[idx + 1];
    const now = new Date();

    if (!next) {
      await this.prisma.$transaction([
        this.prisma.workflowInstance.update({
          where: { id },
          data: { status: 'Approved', stageEnteredAt: now },
        }),
        this.prisma.workflowTransition.create({
          data: {
            workflowInstanceId: id,
            fromStage: current.key,
            toStage: current.key,
            actorId: actor.userId,
            comment,
            action: 'advance',
          },
        }),
      ]);
      await this.syncLinkedServiceRequest(row, 'Completed');
      await this.notifyServiceRequestClient(
        row,
        'Your request has been completed.',
        'workflow_stage_change',
      );
      return this.getInstance(id);
    }

    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({
        where: { id },
        data: { currentStage: next.key, stageEnteredAt: now },
      }),
      this.prisma.workflowTransition.create({
        data: {
          workflowInstanceId: id,
          fromStage: current.key,
          toStage: next.key,
          actorId: actor.userId,
          comment,
          action: 'advance',
        },
      }),
    ]);

    await this.notifyStageAssignees(
      next,
      row,
      row.linkedEntityType as WorkflowLinkEntityType,
      row.linkedEntityId,
      `You are assigned to stage "${next.name}" on a workflow.`,
      'workflow_stage_assignment',
    );
    await this.notifyServiceRequestClient(
      row,
      `Your request moved to stage "${next.name}".`,
      'workflow_stage_change',
    );
    return this.getInstance(id);
  }

  async reject(
    id: string,
    actor: WorkflowActor,
    input: { toStageKey?: string; comment?: string | null },
  ): Promise<WorkflowInstanceDto> {
    const row = await this.loadInstanceForAction(id);
    if (row.status !== 'InProgress') {
      invalidTransition('Cannot reject a completed workflow');
    }
    const stages = this.parseStages(row.template.stages);
    const idx = stages.findIndex((s) => s.key === row.currentStage);
    if (idx < 0) {
      invalidTransition('Current stage is not in the template');
    }
    const current = stages[idx]!;
    await this.assertAssignee(current, actor, row);

    const toStageKey = input.toStageKey?.trim() ?? '';
    const toIdx = stages.findIndex((s) => s.key === toStageKey);
    if (toIdx < 0 || toIdx >= idx) {
      invalidTransition('Reject must return to a prior stage in the template');
    }
    const target = stages[toIdx]!;
    const comment = this.parseComment(input.comment);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({
        where: { id },
        data: { currentStage: target.key, stageEnteredAt: now },
      }),
      this.prisma.workflowTransition.create({
        data: {
          workflowInstanceId: id,
          fromStage: current.key,
          toStage: target.key,
          actorId: actor.userId,
          comment,
          action: 'reject',
        },
      }),
    ]);

    await this.notifyStageAssignees(
      target,
      row,
      row.linkedEntityType as WorkflowLinkEntityType,
      row.linkedEntityId,
      `Workflow returned to stage "${target.name}" for your action.`,
      'workflow_stage_assignment',
    );
    return this.getInstance(id);
  }

  /** workflow-006 — reassign the current-stage actor (admin / manager only). */
  async reassign(
    id: string,
    actor: WorkflowActor,
    input: { assigneeUserId?: string; assigneeRole?: string },
  ): Promise<WorkflowInstanceDto> {
    this.assertCanManageInstances(actor);
    const row = await this.loadInstanceForAction(id);
    if (row.status !== 'InProgress') {
      invalidTransition('Cannot reassign a workflow that is not in progress');
    }

    const assigneeUserId = input.assigneeUserId?.trim() ?? '';
    const assigneeRole = input.assigneeRole?.trim() ?? '';
    if (!assigneeUserId && !assigneeRole) {
      validationError('assigneeUserId or assigneeRole is required');
    }
    if (assigneeUserId && assigneeRole) {
      validationError('provide either assigneeUserId or assigneeRole');
    }

    const data: {
      assigneeOverrideUserId: string | null;
      assigneeOverrideRole: string | null;
    } = { assigneeOverrideUserId: null, assigneeOverrideRole: null };

    if (assigneeUserId) {
      if (!UUID_RE.test(assigneeUserId)) {
        validationError('assigneeUserId must be a UUID');
      }
      const user = await this.prisma.user.findUnique({
        where: { id: assigneeUserId },
      });
      if (!user) {
        validationError('assigneeUserId does not exist');
      }
      data.assigneeOverrideUserId = assigneeUserId;
    } else {
      if (!isRoleCode(assigneeRole)) {
        validationError('assigneeRole must be admin, manager, staff, or client');
      }
      data.assigneeOverrideRole = assigneeRole;
    }

    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({ where: { id }, data }),
      this.prisma.workflowTransition.create({
        data: {
          workflowInstanceId: id,
          fromStage: row.currentStage,
          toStage: row.currentStage,
          actorId: actor.userId,
          comment: assigneeUserId
            ? `Reassigned to user ${assigneeUserId}`
            : `Reassigned to role ${assigneeRole}`,
          action: 'reassign',
        },
      }),
    ]);

    return this.getInstance(id);
  }

  /** workflow-006 — cancel a running instance; syncs linked ServiceRequest. */
  async cancel(
    id: string,
    actor: WorkflowActor,
    input: { comment?: string | null },
  ): Promise<WorkflowInstanceDto> {
    this.assertCanManageInstances(actor);
    const row = await this.loadInstanceForAction(id);
    if (row.status === 'Cancelled') {
      invalidTransition('Workflow is already cancelled');
    }
    if (row.status !== 'InProgress') {
      invalidTransition('Cannot cancel a completed workflow');
    }

    const comment = this.parseComment(input.comment);
    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({
        where: { id },
        data: { status: 'Cancelled' },
      }),
      this.prisma.workflowTransition.create({
        data: {
          workflowInstanceId: id,
          fromStage: row.currentStage,
          toStage: row.currentStage,
          actorId: actor.userId,
          comment,
          action: 'cancel',
        },
      }),
    ]);

    await this.syncLinkedServiceRequest(row, 'Cancelled');
    return this.getInstance(id);
  }

  private assertCanManageInstances(actor: WorkflowActor): void {
    const ok =
      actor.roleCode !== null &&
      CANCEL_REASSIGN_ROLES.includes(actor.roleCode);
    if (!ok) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'Only admin or manager may reassign or cancel a workflow',
        },
      });
    }
  }

  private async loadInstanceForAction(id: string) {
    const row = await this.prisma.workflowInstance.findUnique({
      where: { id },
      include: { template: true },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'WORKFLOW_INSTANCE_NOT_FOUND',
          message: 'Workflow instance not found',
        },
      });
    }
    return row;
  }

  private async assertAssignee(
    stage: WorkflowStageDef,
    actor: WorkflowActor,
    instance: {
      linkedEntityType: string;
      linkedEntityId: string;
      assigneeOverrideUserId?: string | null;
      assigneeOverrideRole?: string | null;
    },
  ): Promise<void> {
    let ok: boolean;
    if (instance.assigneeOverrideUserId) {
      ok = actor.userId === instance.assigneeOverrideUserId;
    } else if (instance.assigneeOverrideRole) {
      ok = actor.roleCode !== null && actor.roleCode === instance.assigneeOverrideRole;
    } else if (stage.assigneeType === 'role') {
      ok = actor.roleCode !== null && actor.roleCode === stage.assigneeRole;
    } else if (stage.assigneeType === 'user') {
      ok = actor.userId === stage.assigneeUserId;
    } else {
      const clientId = await this.resolveLinkedClientId(
        instance.linkedEntityType,
        instance.linkedEntityId,
      );
      ok = !!clientId && !!actor.clientId && actor.clientId === clientId;
    }

    if (!ok) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'You are not the assigned actor for the current stage',
        },
      });
    }
  }

  /** Resolves the client a workflow link ultimately belongs to. */
  private async resolveLinkedClientId(
    linkedEntityType: string,
    linkedEntityId: string,
  ): Promise<string | null> {
    if (linkedEntityType === 'ServiceRequest') {
      const row = await this.prisma.serviceRequest.findUnique({
        where: { id: linkedEntityId },
        select: { clientId: true },
      });
      return row?.clientId ?? null;
    }
    if (linkedEntityType === 'Client') {
      return linkedEntityId;
    }
    return null;
  }

  private async notifyStageAssignees(
    stage: WorkflowStageDef,
    instance: { id: string },
    linkedEntityType: WorkflowLinkEntityType,
    linkedEntityId: string,
    message: string,
    type: 'workflow_stage_assignment' | 'workflow_stage_change',
  ): Promise<void> {
    const userIds = await this.resolveStageAssigneeUserIds(
      stage,
      linkedEntityType,
      linkedEntityId,
    );
    await this.notifications.createMany(
      userIds.map((userId) => ({
        userId,
        type,
        message,
        linkedEntityType: 'WorkflowInstance' as const,
        linkedEntityId: instance.id,
      })),
    );
  }

  private async resolveStageAssigneeUserIds(
    stage: WorkflowStageDef,
    linkedEntityType: WorkflowLinkEntityType,
    linkedEntityId: string,
  ): Promise<string[]> {
    if (stage.assigneeType === 'user' && stage.assigneeUserId) {
      return [stage.assigneeUserId];
    }
    if (stage.assigneeType === 'role' && stage.assigneeRole) {
      const users = await this.prisma.user.findMany({
        where: { role: stage.assigneeRole, status: 'active' },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    if (stage.assigneeType === 'client') {
      // collab-005 — portal user owning the linked client.
      const clientId = await this.resolveLinkedClientId(
        linkedEntityType,
        linkedEntityId,
      );
      if (!clientId) return [];
      const portalUser = await this.prisma.user.findFirst({
        where: { clientId },
        select: { id: true },
      });
      return portalUser ? [portalUser.id] : [];
    }
    return [];
  }

  /** collab-005 — notify the requesting client of a stage change / completion. */
  private async notifyServiceRequestClient(
    instance: { linkedEntityType: string; linkedEntityId: string; id: string },
    message: string,
    type: 'workflow_stage_change',
  ): Promise<void> {
    if (instance.linkedEntityType !== 'ServiceRequest') return;
    const clientId = await this.resolveLinkedClientId(
      instance.linkedEntityType,
      instance.linkedEntityId,
    );
    if (!clientId) return;
    const portalUser = await this.prisma.user.findFirst({
      where: { clientId },
      select: { id: true },
    });
    if (!portalUser) return;
    await this.notifications.createMany([
      {
        userId: portalUser.id,
        type,
        message,
        linkedEntityType: 'ServiceRequest' as const,
        linkedEntityId: instance.linkedEntityId,
      },
    ]);
  }

  /** workflow-006 — keep linked ServiceRequest status in sync on terminal states. */
  private async syncLinkedServiceRequest(
    instance: { linkedEntityType: string; linkedEntityId: string },
    status: 'Completed' | 'Cancelled',
  ): Promise<void> {
    if (instance.linkedEntityType !== 'ServiceRequest') return;
    await this.prisma.serviceRequest.update({
      where: { id: instance.linkedEntityId },
      data: { status },
    });
  }

  private async assertLinkedEntityExists(
    type: WorkflowLinkEntityType,
    id: string,
  ): Promise<void> {
    if (type === 'Property') {
      const row = await this.prisma.property.findUnique({ where: { id } });
      if (!row || row.archivedAt) {
        validationError('linked Property not found');
      }
      return;
    }
    if (type === 'Client') {
      const row = await this.prisma.client.findUnique({ where: { id } });
      if (!row) validationError('linked Client not found');
      return;
    }
    if (type === 'ServiceRequest') {
      const row = await this.prisma.serviceRequest.findUnique({ where: { id } });
      if (!row) validationError('linked ServiceRequest not found');
      return;
    }
    const row = await this.prisma.document.findUnique({ where: { id } });
    if (!row) validationError('linked Document not found');
  }

  private parseStages(raw: unknown): WorkflowStageDef[] {
    if (!Array.isArray(raw) || raw.length < 2) {
      validationError('stages must be an array with at least 2 stages');
    }
    const keys = new Set<string>();
    const stages: WorkflowStageDef[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') {
        validationError('each stage must be an object');
      }
      const obj = item as Record<string, unknown>;
      const key = String(obj.key ?? '').trim();
      const name = String(obj.name ?? '').trim();
      const assigneeType = String(obj.assigneeType ?? '').trim();
      if (!key || key.length > 64) {
        validationError('stage.key is required (1–64 characters)');
      }
      if (!name || name.length > 200) {
        validationError('stage.name is required (1–200 characters)');
      }
      if (
        !(WORKFLOW_STAGE_ASSIGNEE_TYPES as readonly string[]).includes(
          assigneeType,
        )
      ) {
        validationError('stage.assigneeType must be role, user, or client');
      }
      if (keys.has(key)) {
        validationError('stage keys must be unique');
      }
      keys.add(key);

      let assigneeRole: RoleCode | null = null;
      let assigneeUserId: string | null = null;
      if (assigneeType === 'role') {
        const role = String(obj.assigneeRole ?? '').trim();
        if (!isRoleCode(role)) {
          validationError(
            'stage.assigneeRole must be admin, manager, staff, or client',
          );
        }
        assigneeRole = role;
      } else if (assigneeType === 'user') {
        const uid = String(obj.assigneeUserId ?? '').trim();
        if (!UUID_RE.test(uid)) {
          validationError('stage.assigneeUserId must be a UUID');
        }
        assigneeUserId = uid;
      }

      // workflow-005 — optional enhanced stage fields.
      let dueInDays: number | null = null;
      if (obj.dueInDays !== undefined && obj.dueInDays !== null) {
        const parsed = Number(obj.dueInDays);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
          validationError('stage.dueInDays must be an integer 1–365');
        }
        dueInDays = parsed;
      }

      let commentRequired = false;
      if (obj.commentRequired !== undefined) {
        if (typeof obj.commentRequired !== 'boolean') {
          validationError('stage.commentRequired must be a boolean');
        }
        commentRequired = obj.commentRequired;
      }

      let escalateToRole: string | null = null;
      if (obj.escalateToRole !== undefined && obj.escalateToRole !== null) {
        const value = String(obj.escalateToRole).trim();
        if (value.length > 0) {
          if (!isRoleCode(value)) {
            validationError(
              'stage.escalateToRole must be admin, manager, staff, or client',
            );
          }
          escalateToRole = value;
        }
      }

      stages.push({
        key,
        name,
        assigneeType: assigneeType as WorkflowStageDef['assigneeType'],
        assigneeRole,
        assigneeUserId,
        dueInDays,
        commentRequired,
        escalateToRole,
      });
    }
    return stages;
  }

  private parseComment(value: string | null | undefined): string | null {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const trimmed = String(value).trim();
    if (trimmed.length > 2000) {
      validationError('comment must be at most 2000 characters');
    }
    return trimmed;
  }

  /**
   * Read-only summary used by Module 9 request list/detail without needing the
   * full instance DTO (workflow-007 progress + workflow-009 SLA).
   */
  summarizeInstance(
    row: {
      currentStage: string;
      status: string;
      stageEnteredAt: Date | null;
    },
    template: { stages: unknown },
  ): {
    progressPercent: number;
    currentStage: string;
    currentStageName: string | null;
    nextStageName: string | null;
    slaState: SlaState;
  } {
    const stages = this.parseStages(template.stages);
    const status: WorkflowInstanceStatus = isWorkflowInstanceStatus(row.status)
      ? row.status
      : 'InProgress';
    const idx = stages.findIndex((s) => s.key === row.currentStage);
    const current = idx >= 0 ? stages[idx]! : null;
    const next = idx >= 0 ? stages[idx + 1] ?? null : null;
    return {
      progressPercent: computeProgressPercent(stages, row.currentStage, status),
      currentStage: row.currentStage,
      currentStageName: current?.name ?? null,
      nextStageName: next?.name ?? null,
      slaState: computeSlaState(row.stageEnteredAt, current?.dueInDays ?? null),
    };
  }

  private toTemplateDto(row: WorkflowTemplate): WorkflowTemplateDto {
    return {
      id: row.id,
      name: row.name,
      stages: this.parseStages(row.stages),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toInstanceDto(
    row: WorkflowInstance,
    template: WorkflowTemplate,
    transitions?: Array<WorkflowTransition & { actor: User }>,
  ): WorkflowInstanceDto {
    const stages = this.parseStages(template.stages);
    const status: WorkflowInstanceStatus = isWorkflowInstanceStatus(row.status)
      ? row.status
      : 'InProgress';
    const linkedEntityType = isWorkflowLinkEntityType(row.linkedEntityType)
      ? row.linkedEntityType
      : 'Property';
    const stageEnteredAt = row.stageEnteredAt ?? null;
    const current = stages.find((s) => s.key === row.currentStage) ?? null;
    const dueAt = computeDueAt(stageEnteredAt, current?.dueInDays ?? null);
    const slaState: SlaState = computeSlaState(
      stageEnteredAt,
      current?.dueInDays ?? null,
    );
    const dto: WorkflowInstanceDto = {
      id: row.id,
      templateId: row.templateId,
      templateName: template.name,
      linkedEntityType,
      linkedEntityId: row.linkedEntityId,
      currentStage: row.currentStage,
      status,
      stages,
      progressPercent: computeProgressPercent(stages, row.currentStage, status),
      stageEnteredAt: stageEnteredAt ? stageEnteredAt.toISOString() : null,
      slaState,
      currentStageDueAt: dueAt ? dueAt.toISOString() : null,
      currentStageName: current?.name ?? null,
      assigneeOverrideUserId: row.assigneeOverrideUserId ?? null,
      assigneeOverrideRole: isRoleCode(row.assigneeOverrideRole ?? null)
        ? (row.assigneeOverrideRole as RoleCode)
        : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
    if (transitions) {
      dto.transitions = transitions.map((t) => this.toTransitionDto(t));
    }
    return dto;
  }

  private toTransitionDto(
    row: WorkflowTransition & { actor: User },
  ): WorkflowTransitionDto {
    const allowed = ['reject', 'start', 'advance', 'reassign', 'cancel'] as const;
    const action = (allowed as readonly string[]).includes(row.action)
      ? (row.action as WorkflowTransitionDto['action'])
      : 'advance';
    return {
      id: row.id,
      workflowInstanceId: row.workflowInstanceId,
      fromStage: row.fromStage,
      toStage: row.toStage,
      actorId: row.actorId,
      actorName: row.actor.displayName,
      comment: row.comment,
      action,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
