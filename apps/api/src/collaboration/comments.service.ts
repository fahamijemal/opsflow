import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CommentDto,
  LinkedEntityType,
  PaginatedMeta,
  PermissionCode,
  RoleCode,
} from '@opsflow/shared';
import { isLinkedEntityType } from '@opsflow/shared';
import type { Comment, User } from '@prisma/client';
import { PermissionsService } from '../foundation/auth/permissions.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from './realtime.gateway';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VIEW_PERMISSION: Record<LinkedEntityType, PermissionCode> = {
  Property: 'properties:read',
  Client: 'clients:read',
  Document: 'documents:read',
  WorkflowInstance: 'workflows:read',
  ServiceRequest: 'service-requests:read',
};

function validationError(message: string): never {
  throw new BadRequestException({
    error: { code: 'VALIDATION_ERROR', message },
  });
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(
    actor: { roleCode: RoleCode | null },
    entityTypeRaw: string | undefined,
    entityIdRaw: string | undefined,
    page: number,
    pageSize: number,
  ): Promise<{ data: CommentDto[]; meta: PaginatedMeta }> {
    const { entityType, entityId } = this.parseEntity(
      entityTypeRaw,
      entityIdRaw,
    );
    this.assertCanView(actor.roleCode, entityType);
    await this.assertEntityExists(entityType, entityId);

    const where = {
      linkedEntityType: entityType,
      linkedEntityId: entityId,
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.comment.count({ where }),
      this.prisma.comment.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { author: true },
      }),
    ]);
    return {
      data: rows.map((r) => this.toDto(r)),
      meta: { page, pageSize, total },
    };
  }

  async create(
    actor: { userId: string; roleCode: RoleCode | null },
    input: {
      entityType?: string;
      entityId?: string;
      body?: string;
    },
  ): Promise<CommentDto> {
    const { entityType, entityId } = this.parseEntity(
      input.entityType,
      input.entityId,
    );
    this.assertCanView(actor.roleCode, entityType);
    await this.assertEntityExists(entityType, entityId);

    const body = (input.body ?? '').trim();
    if (body.length < 1 || body.length > 5000) {
      validationError('body is required (1–5000 characters)');
    }

    const row = await this.prisma.comment.create({
      data: {
        linkedEntityType: entityType,
        linkedEntityId: entityId,
        authorId: actor.userId,
        body,
      },
      include: { author: true },
    });
    const dto = this.toDto(row);
    this.realtime.emitCommentNew(entityType, entityId, dto);
    return dto;
  }

  private assertCanView(
    roleCode: RoleCode | null,
    entityType: LinkedEntityType,
  ): void {
    const needed = VIEW_PERMISSION[entityType];
    const granted = this.permissions.getPermissionsForRole(roleCode);
    if (!granted.includes(needed)) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: `Missing permission ${needed} to comment on ${entityType}`,
        },
      });
    }
  }

  private parseEntity(
    typeRaw: string | undefined,
    idRaw: string | undefined,
  ): { entityType: LinkedEntityType; entityId: string } {
    const entityType = (typeRaw ?? '').trim();
    const entityId = (idRaw ?? '').trim();
    if (!isLinkedEntityType(entityType)) {
      validationError(
        'entityType must be Property, Client, Document, WorkflowInstance, or ServiceRequest',
      );
    }
    if (!UUID_RE.test(entityId)) {
      validationError('entityId must be a UUID');
    }
    return { entityType, entityId };
  }

  private async assertEntityExists(
    type: LinkedEntityType,
    id: string,
  ): Promise<void> {
    if (type === 'Property') {
      const row = await this.prisma.property.findUnique({ where: { id } });
      if (!row) {
        throw new NotFoundException({
          error: { code: 'ENTITY_NOT_FOUND', message: 'Property not found' },
        });
      }
      return;
    }
    if (type === 'Client') {
      const row = await this.prisma.client.findUnique({ where: { id } });
      if (!row) {
        throw new NotFoundException({
          error: { code: 'ENTITY_NOT_FOUND', message: 'Client not found' },
        });
      }
      return;
    }
    if (type === 'Document') {
      const row = await this.prisma.document.findUnique({ where: { id } });
      if (!row) {
        throw new NotFoundException({
          error: { code: 'ENTITY_NOT_FOUND', message: 'Document not found' },
        });
      }
      return;
    }
    if (type === 'ServiceRequest') {
      const row = await this.prisma.serviceRequest.findUnique({ where: { id } });
      if (!row) {
        throw new NotFoundException({
          error: {
            code: 'ENTITY_NOT_FOUND',
            message: 'Service request not found',
          },
        });
      }
      return;
    }
    const row = await this.prisma.workflowInstance.findUnique({
      where: { id },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'ENTITY_NOT_FOUND',
          message: 'Workflow instance not found',
        },
      });
    }
  }

  private toDto(row: Comment & { author: User }): CommentDto {
    return {
      id: row.id,
      linkedEntityType: row.linkedEntityType as LinkedEntityType,
      linkedEntityId: row.linkedEntityId,
      authorId: row.authorId,
      authorName: row.author.displayName,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
