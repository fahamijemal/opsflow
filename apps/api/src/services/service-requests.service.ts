import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  RequestCommentDto,
  ServiceRequestDto,
  ServiceRequestStatus,
  SlaState,
} from '@opsflow/shared';
import { isServiceRequestStatus, isSlaState } from '@opsflow/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkflowsService } from '../workflows/workflows.service';
import type { RequestUser } from '../foundation/auth/current-user.decorator';

export type CreateServiceRequestInput = {
  serviceId: string;
  title: string;
  description?: string | null;
  budgetNote?: string | null;
  expectedTimelineNote?: string | null;
  clientId?: string | null;
};

export type UpdateServiceRequestInput = {
  status?: string;
  assignedStaffUserId?: string | null;
  title?: string;
  description?: string | null;
};

export type ListServiceRequestsFilters = {
  status?: string;
  assignedToMe?: boolean;
  slaState?: string;
  clientId?: string;
};

const SLA_SEVERITY: Record<SlaState, number> = {
  breached: 0,
  dueSoon: 1,
  onTrack: 2,
};

const INCLUDE = {
  service: true,
  client: true,
  assignedStaff: true,
  workflowInstance: { include: { template: true } },
} satisfies Prisma.ServiceRequestInclude;

type RequestRow = Prisma.ServiceRequestGetPayload<{ include: typeof INCLUDE }>;

function validationError(message: string): never {
  throw new BadRequestException({
    error: { code: 'VALIDATION_ERROR', message },
  });
}

function isClientActor(actor: RequestUser): boolean {
  return actor.roleCode === null || actor.roleCode === 'client';
}

@Injectable()
export class ServiceRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly workflows: WorkflowsService,
  ) {}

  async listServiceRequests(
    actor: RequestUser,
    filters: ListServiceRequestsFilters = {},
  ): Promise<{ data: ServiceRequestDto[] }> {
    const where: Prisma.ServiceRequestWhereInput = {};
    const client = isClientActor(actor);

    if (client) {
      // service-007 AC3 — clients may not use staff-only queue filters.
      if (filters.assignedToMe || filters.slaState || filters.clientId) {
        throw new ForbiddenException({
          error: {
            code: 'FORBIDDEN',
            message: 'Staff-only filters are not available to portal clients',
          },
        });
      }
      if (!actor.clientId) {
        throw new ForbiddenException({
          error: { code: 'FORBIDDEN', message: 'No client associated' },
        });
      }
      where.clientId = actor.clientId;
    } else {
      if (filters.clientId) where.clientId = filters.clientId;
      if (filters.assignedToMe) where.assignedStaffUserId = actor.userId;
    }

    if (filters.status) {
      if (!isServiceRequestStatus(filters.status)) {
        validationError('Invalid status');
      }
      where.status = filters.status;
    }

    if (filters.slaState && !isSlaState(filters.slaState)) {
      validationError('Invalid slaState');
    }

    const rows = await this.prisma.serviceRequest.findMany({
      where,
      include: INCLUDE,
    });

    let data = rows.map((r) => this.toDto(r));
    if (filters.slaState) {
      data = data.filter((d) => d.slaState === filters.slaState);
    }

    if (client) {
      data.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      // service-007 — breached first, then dueSoon, then most recently updated.
      data.sort((a, b) => {
        const bySla = SLA_SEVERITY[a.slaState] - SLA_SEVERITY[b.slaState];
        if (bySla !== 0) return bySla;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    }

    return { data };
  }

  async getServiceRequest(
    id: string,
    actor: RequestUser,
  ): Promise<ServiceRequestDto> {
    const row = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'SERVICE_REQUEST_NOT_FOUND',
          message: 'Service request not found',
        },
      });
    }
    this.assertCanAccess(row, actor);
    return this.toDto(row);
  }

  async createServiceRequest(
    actor: RequestUser,
    input: CreateServiceRequestInput,
  ): Promise<ServiceRequestDto> {
    const client = isClientActor(actor);

    let clientId: string | null;
    if (client) {
      clientId = actor.clientId;
      if (!clientId) {
        throw new ForbiddenException({
          error: { code: 'FORBIDDEN', message: 'No client associated' },
        });
      }
    } else {
      clientId = input.clientId?.trim() || actor.clientId;
      if (!clientId) {
        validationError('clientId is required');
      }
      const clientRow = await this.prisma.client.findUnique({
        where: { id: clientId },
      });
      if (!clientRow) validationError('clientId does not exist');
    }

    const serviceId = input.serviceId?.trim();
    if (!serviceId) validationError('serviceId is required');

    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });
    if (!service) {
      validationError('Service not found');
    }
    if (client && service.status !== 'Published') {
      validationError('Service not available');
    }

    const title = input.title?.trim();
    if (!title || title.length > 200) {
      validationError('title is required and must be at most 200 characters');
    }

    let row = await this.prisma.serviceRequest.create({
      data: {
        serviceId,
        clientId,
        title,
        description: input.description ?? null,
        budgetNote: input.budgetNote ?? null,
        expectedTimelineNote: input.expectedTimelineNote ?? null,
        status: 'Submitted',
        createdByUserId: actor.userId,
      },
      include: INCLUDE,
    });

    if (service.defaultWorkflowTemplateId) {
      const wf = await this.workflows.startInstanceForServiceRequest(
        actor.userId,
        service.defaultWorkflowTemplateId,
        row.id,
      );
      row = await this.prisma.serviceRequest.update({
        where: { id: row.id },
        data: { workflowInstanceId: wf.id, status: 'InDelivery' },
        include: INCLUDE,
      });
    }

    return this.toDto(row);
  }

  async patchServiceRequest(
    id: string,
    actor: RequestUser,
    input: UpdateServiceRequestInput,
  ): Promise<ServiceRequestDto> {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException({
        error: {
          code: 'SERVICE_REQUEST_NOT_FOUND',
          message: 'Service request not found',
        },
      });
    }

    const client = isClientActor(actor);
    this.assertCanAccess(existing, actor);

    const data: Prisma.ServiceRequestUpdateInput = {};
    if (client) {
      if (existing.status !== 'Submitted') {
        validationError('Cannot edit request after it has progressed');
      }
      if (input.title !== undefined) {
        const title = input.title?.trim();
        if (!title || title.length > 200) {
          validationError('title must be 1–200 characters');
        }
        data.title = title;
      }
      if (input.description !== undefined) data.description = input.description;
    } else {
      if (input.title !== undefined) {
        const title = input.title?.trim();
        if (!title || title.length > 200) {
          validationError('title must be 1–200 characters');
        }
        data.title = title;
      }
      if (input.description !== undefined) data.description = input.description;
      if (input.status !== undefined) {
        if (!isServiceRequestStatus(input.status)) validationError('Invalid status');
        data.status = input.status;
      }
      if (input.assignedStaffUserId !== undefined) {
        if (input.assignedStaffUserId) {
          const staffRow = await this.prisma.user.findUnique({
            where: { id: input.assignedStaffUserId },
          });
          if (!staffRow) validationError('assignedStaffUserId does not exist');
        }
        data.assignedStaff = input.assignedStaffUserId
          ? { connect: { id: input.assignedStaffUserId } }
          : { disconnect: true };
      }
    }

    if (Object.keys(data).length === 0) {
      validationError('at least one field is required');
    }

    // workflow-006 — cancelling a request cancels its delivery workflow.
    if (
      !client &&
      input.status === 'Cancelled' &&
      existing.workflowInstanceId
    ) {
      await this.workflows.cancel(
        existing.workflowInstanceId,
        { userId: actor.userId, roleCode: actor.roleCode, clientId: actor.clientId },
        { comment: 'Service request cancelled' },
      );
    }

    const row = await this.prisma.serviceRequest.update({
      where: { id },
      data,
      include: INCLUDE,
    });

    return this.toDto(row);
  }

  async listComments(
    id: string,
    actor: RequestUser,
  ): Promise<{ data: RequestCommentDto[] }> {
    const request = await this.loadAccessibleRequest(id, actor);
    const rows = await this.prisma.requestComment.findMany({
      where: { serviceRequestId: request.id },
      orderBy: { createdAt: 'desc' },
      include: { author: true },
    });
    return { data: rows.map((r) => this.toCommentDto(r)) };
  }

  async createComment(
    id: string,
    actor: RequestUser,
    input: { body?: string },
  ): Promise<RequestCommentDto> {
    const request = await this.loadAccessibleRequest(id, actor);
    const body = (input.body ?? '').trim();
    if (body.length < 1 || body.length > 5000) {
      validationError('body is required (1–5000 characters)');
    }

    const row = await this.prisma.requestComment.create({
      data: { serviceRequestId: request.id, authorUserId: actor.userId, body },
      include: { author: true },
    });

    await this.notifyCommentParticipants(request, actor);
    return this.toCommentDto(row);
  }

  private async loadAccessibleRequest(id: string, actor: RequestUser) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!request) {
      throw new NotFoundException({
        error: {
          code: 'SERVICE_REQUEST_NOT_FOUND',
          message: 'Service request not found',
        },
      });
    }
    this.assertCanAccess(request, actor);
    return request;
  }

  private assertCanAccess(row: RequestRow, actor: RequestUser): void {
    if (isClientActor(actor) && row.clientId !== actor.clientId) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'Not authorized to view this service request',
        },
      });
    }
  }

  /** collab-005 — staff comment → client; client comment → assigned staff / managers. */
  private async notifyCommentParticipants(
    request: RequestRow,
    actor: RequestUser,
  ): Promise<void> {
    const recipients = new Set<string>();
    if (isClientActor(actor)) {
      if (request.assignedStaffUserId) {
        recipients.add(request.assignedStaffUserId);
      } else {
        const managers = await this.prisma.user.findMany({
          where: { role: 'manager', status: 'active' },
          select: { id: true },
        });
        managers.forEach((m) => recipients.add(m.id));
      }
    } else {
      const portalUsers = await this.prisma.user.findMany({
        where: { clientId: request.clientId },
        select: { id: true },
      });
      portalUsers.forEach((u) => recipients.add(u.id));
    }
    recipients.delete(actor.userId);
    if (recipients.size === 0) return;

    await this.notifications.createMany(
      [...recipients].map((userId) => ({
        userId,
        type: 'service_request_comment' as const,
        message: `New comment on request "${request.title}".`,
        linkedEntityType: 'ServiceRequest' as const,
        linkedEntityId: request.id,
      })),
    );
  }

  private toDto(row: RequestRow): ServiceRequestDto {
    const summary = row.workflowInstance
      ? this.workflows.summarizeInstance(row.workflowInstance, row.workflowInstance.template)
      : null;
    const status: ServiceRequestStatus = isServiceRequestStatus(row.status)
      ? row.status
      : 'Submitted';
    return {
      id: row.id,
      serviceId: row.serviceId,
      serviceName: row.service.name,
      clientId: row.clientId,
      clientName: row.client.name,
      title: row.title,
      description: row.description,
      budgetNote: row.budgetNote,
      expectedTimelineNote: row.expectedTimelineNote,
      status,
      assignedStaffUserId: row.assignedStaffUserId,
      assignedStaffName: row.assignedStaff?.displayName ?? null,
      workflowInstanceId: row.workflowInstanceId,
      progressPercent: summary?.progressPercent ?? 0,
      currentStage: summary?.currentStage ?? null,
      currentStageName: summary?.currentStageName ?? null,
      nextStageName: summary?.nextStageName ?? null,
      slaState: summary?.slaState ?? 'onTrack',
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toCommentDto(
    row: Prisma.RequestCommentGetPayload<{ include: { author: true } }>,
  ): RequestCommentDto {
    return {
      id: row.id,
      serviceRequestId: row.serviceRequestId,
      authorUserId: row.authorUserId,
      authorName: row.author.displayName,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
