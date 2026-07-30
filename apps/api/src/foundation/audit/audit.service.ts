import { Injectable, Logger } from '@nestjs/common';
import type { AuditEventDto, PaginatedMeta } from '@opsflow/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type RecordAuditInput = {
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
};

export type ListAuditFilters = {
  action?: string;
  resourceType?: string;
  resourceId?: string;
};

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Insert one audit row. On failure, log and continue (availability over perfect audit).
   */
  async record(input: RecordAuditInput): Promise<void> {
    try {
      await this.prisma.auditEvent.create({
        data: {
          actorUserId: input.actorUserId,
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId ?? null,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      this.logger.error(
        `Failed to record audit event action=${input.action}`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  async list(
    page: number,
    pageSize: number,
    filters: ListAuditFilters = {},
  ): Promise<{ data: AuditEventDto[]; meta: PaginatedMeta }> {
    const where: Prisma.AuditEventWhereInput = {
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.resourceType ? { resourceType: filters.resourceType } : {}),
      ...(filters.resourceId ? { resourceId: filters.resourceId } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.auditEvent.count({ where }),
      this.prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => this.toDto(row)),
      meta: { page, pageSize, total },
    };
  }

  private toDto(row: {
    id: string;
    actorUserId: string | null;
    action: string;
    resourceType: string;
    resourceId: string | null;
    metadata: Prisma.JsonValue;
    createdAt: Date;
  }): AuditEventDto {
    return {
      id: row.id,
      actorUserId: row.actorUserId,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      metadata:
        row.metadata &&
        typeof row.metadata === 'object' &&
        !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : {},
      createdAt: row.createdAt.toISOString(),
    };
  }
}
