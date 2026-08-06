import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  PaginatedMeta,
  RoleCode,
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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
        'linkedEntityType must be Property, Client, or Document',
      );
    }
    const linkedEntityType = linkedEntityTypeRaw;
    const linkedEntityId = input.linkedEntityId?.trim() ?? '';
    if (!UUID_RE.test(linkedEntityId)) {
      validationError('linkedEntityId must be a UUID');
    }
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

    const instance = await this.prisma.workflowInstance.create({
      data: {
        templateId,
        linkedEntityType,
        linkedEntityId,
        currentStage: first.key,
        status: 'InProgress',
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
      instance.id,
      `You are assigned to stage "${first.name}" on a new workflow.`,
    );

    return this.getInstance(instance.id);
  }

  async advance(
    id: string,
    actor: { userId: string; roleCode: RoleCode | null },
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
    this.assertAssignee(current, actor);

    const comment = this.parseComment(input.comment);
    const next = stages[idx + 1];

    if (!next) {
      await this.prisma.$transaction([
        this.prisma.workflowInstance.update({
          where: { id },
          data: { status: 'Approved' },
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
      return this.getInstance(id);
    }

    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({
        where: { id },
        data: { currentStage: next.key },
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
      id,
      `You are assigned to stage "${next.name}" on a workflow.`,
    );

    return this.getInstance(id);
  }

  async reject(
    id: string,
    actor: { userId: string; roleCode: RoleCode | null },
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
    this.assertAssignee(current, actor);

    const toStageKey = input.toStageKey?.trim() ?? '';
    const toIdx = stages.findIndex((s) => s.key === toStageKey);
    if (toIdx < 0 || toIdx >= idx) {
      invalidTransition(
        'Reject must return to a prior stage in the template',
      );
    }
    const target = stages[toIdx]!;
    const comment = this.parseComment(input.comment);

    await this.prisma.$transaction([
      this.prisma.workflowInstance.update({
        where: { id },
        data: { currentStage: target.key },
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
      id,
      `Workflow returned to stage "${target.name}" for your action.`,
    );

    return this.getInstance(id);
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

  private assertAssignee(
    stage: WorkflowStageDef,
    actor: { userId: string; roleCode: RoleCode | null },
  ): void {
    const ok =
      stage.assigneeType === 'role'
        ? actor.roleCode !== null && actor.roleCode === stage.assigneeRole
        : actor.userId === stage.assigneeUserId;
    if (!ok) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'You are not the assigned actor for the current stage',
        },
      });
    }
  }

  private async notifyStageAssignees(
    stage: WorkflowStageDef,
    instanceId: string,
    message: string,
  ): Promise<void> {
    let userIds: string[] = [];
    if (stage.assigneeType === 'user' && stage.assigneeUserId) {
      userIds = [stage.assigneeUserId];
    } else if (stage.assigneeType === 'role' && stage.assigneeRole) {
      const users = await this.prisma.user.findMany({
        where: { role: stage.assigneeRole, status: 'active' },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    }
    await this.notifications.createMany(
      userIds.map((userId) => ({
        userId,
        type: 'workflow_stage_assignment' as const,
        message,
        linkedEntityType: 'WorkflowInstance' as const,
        linkedEntityId: instanceId,
      })),
    );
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
        validationError('stage.assigneeType must be role or user');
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
            'stage.assigneeRole must be admin, manager, or staff',
          );
        }
        assigneeRole = role;
      } else {
        const uid = String(obj.assigneeUserId ?? '').trim();
        if (!UUID_RE.test(uid)) {
          validationError('stage.assigneeUserId must be a UUID');
        }
        assigneeUserId = uid;
      }
      stages.push({
        key,
        name,
        assigneeType: assigneeType as WorkflowStageDef['assigneeType'],
        assigneeRole,
        assigneeUserId,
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
    const dto: WorkflowInstanceDto = {
      id: row.id,
      templateId: row.templateId,
      templateName: template.name,
      linkedEntityType,
      linkedEntityId: row.linkedEntityId,
      currentStage: row.currentStage,
      status,
      stages,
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
    const action =
      row.action === 'reject' || row.action === 'start' || row.action === 'advance'
        ? row.action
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
