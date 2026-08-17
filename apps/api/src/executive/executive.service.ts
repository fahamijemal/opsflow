import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ExecutiveFlagDto,
  ExecutiveNoteDto,
  ExecutiveSummaryDto,
  LinkedEntityType,
} from '@opsflow/shared';
import { isLinkedEntityType } from '@opsflow/shared';
import type { ExecutiveNote, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const STALLED_BUSINESS_DAYS = 5;
const OVERDUE_CALENDAR_DAYS = 10;

function validationError(message: string): never {
  throw new BadRequestException({
    error: { code: 'VALIDATION_ERROR', message },
  });
}

function startOfUtcDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

function addUtcDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function countBusinessDaysInclusive(from: Date, to: Date): number {
  let count = 0;
  let cursor = startOfUtcDay(from);
  const end = startOfUtcDay(to);
  while (cursor.getTime() <= end.getTime()) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
    cursor = addUtcDays(cursor, 1);
  }
  return count;
}

function countCalendarDays(from: Date, to: Date): number {
  const ms = startOfUtcDay(to).getTime() - startOfUtcDay(from).getTime();
  return Math.floor(ms / 86_400_000);
}

type WorkflowWithTemplate = {
  id: string;
  currentStage: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  template: { name: string };
  transitions: { toStage: string; createdAt: Date }[];
};

type PropertyRow = {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
};

@Injectable()
export class ExecutiveService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(): Promise<ExecutiveSummaryDto> {
    const [
      propertyTotal,
      occupiedProperties,
      underMaintenanceProperties,
      clientTotal,
      activeClients,
      workflowTotal,
      openWorkflows,
      documentTotal,
    ] = await Promise.all([
      this.prisma.property.count({ where: { archivedAt: null } }),
      this.prisma.property.count({
        where: { archivedAt: null, status: 'Occupied' },
      }),
      this.prisma.property.count({
        where: { archivedAt: null, status: 'Under Maintenance' },
      }),
      this.prisma.client.count(),
      this.prisma.client.count({ where: { status: 'Active' } }),
      this.prisma.workflowInstance.count(),
      this.prisma.workflowInstance.count({ where: { status: 'InProgress' } }),
      this.prisma.document.count(),
    ]);

    const flags = await this.getFlags();

    return {
      properties: {
        total: propertyTotal,
        occupied: occupiedProperties,
        underMaintenance: underMaintenanceProperties,
      },
      clients: {
        total: clientTotal,
        active: activeClients,
      },
      workflows: {
        open: openWorkflows,
        total: workflowTotal,
      },
      documents: {
        total: documentTotal,
      },
      flagged: {
        stalledWorkflows: flags.filter((f) => f.flagType === 'stalled_workflow')
          .length,
        overdueMaintenance: flags.filter(
          (f) => f.flagType === 'overdue_maintenance',
        ).length,
        total: flags.length,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  async getFlags(): Promise<ExecutiveFlagDto[]> {
    const now = new Date();
    const [workflows, properties] = await Promise.all([
      this.prisma.workflowInstance.findMany({
        where: { status: 'InProgress' },
        include: {
          template: { select: { name: true } },
          transitions: {
            select: { toStage: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      this.prisma.property.findMany({
        where: { archivedAt: null, status: 'Under Maintenance' },
        select: { id: true, name: true, status: true, updatedAt: true },
      }),
    ]);

    const stalled = workflows
      .map((row) => this.toStalledFlag(row as WorkflowWithTemplate, now))
      .filter((flag): flag is ExecutiveFlagDto => flag !== null);

    const overdue = properties
      .map((row) => this.toOverdueFlag(row, now))
      .filter((flag): flag is ExecutiveFlagDto => flag !== null);

    return [...overdue, ...stalled].sort((a, b) => {
      if (a.flagType !== b.flagType) {
        return a.flagType === 'overdue_maintenance' ? -1 : 1;
      }
      return b.since.localeCompare(a.since);
    });
  }

  async listNotes(
    entityTypeRaw: string | undefined,
    entityIdRaw: string | undefined,
  ): Promise<ExecutiveNoteDto[]> {
    const { entityType, entityId } = this.parseEntity(
      entityTypeRaw,
      entityIdRaw,
    );
    await this.assertEntityExists(entityType, entityId);

    const rows = await this.prisma.executiveNote.findMany({
      where: {
        linkedEntityType: entityType,
        linkedEntityId: entityId,
      },
      orderBy: { createdAt: 'desc' },
      include: { author: true },
    });

    return rows.map((row) => this.toNoteDto(row));
  }

  async createNote(
    authorId: string,
    input: {
      linkedEntityType?: string;
      linkedEntityId?: string;
      note?: string;
    },
  ): Promise<ExecutiveNoteDto> {
    const entityTypeRaw = input.linkedEntityType?.trim();
    const entityIdRaw = input.linkedEntityId?.trim();
    const note = input.note?.trim() ?? '';

    if (!entityTypeRaw || !isLinkedEntityType(entityTypeRaw)) {
      validationError('linkedEntityType is invalid');
    }
    if (!entityIdRaw || !UUID_RE.test(entityIdRaw)) {
      validationError('linkedEntityId must be a valid UUID');
    }
    if (!note) {
      validationError('note is required');
    }

    await this.assertEntityExists(entityTypeRaw, entityIdRaw);

    const row = await this.prisma.executiveNote.create({
      data: {
        linkedEntityType: entityTypeRaw,
        linkedEntityId: entityIdRaw,
        authorId,
        note,
      },
      include: { author: true },
    });

    return this.toNoteDto(row);
  }

  private toStalledFlag(
    row: WorkflowWithTemplate,
    now: Date,
  ): ExecutiveFlagDto | null {
    const since = this.stageEnteredAt(row);
    const businessDays = countBusinessDaysInclusive(since, now);
    if (businessDays <= STALLED_BUSINESS_DAYS) {
      return null;
    }

    return {
      flagType: 'stalled_workflow',
      linkedEntityType: 'WorkflowInstance',
      linkedEntityId: row.id,
      title: row.template.name,
      detail: `Stage "${row.currentStage}" for ${businessDays} business days`,
      daysInState: businessDays,
      since: since.toISOString(),
    };
  }

  private toOverdueFlag(
    row: PropertyRow,
    now: Date,
  ): ExecutiveFlagDto | null {
    const since = row.updatedAt;
    const calendarDays = countCalendarDays(since, now);
    if (calendarDays <= OVERDUE_CALENDAR_DAYS) {
      return null;
    }

    return {
      flagType: 'overdue_maintenance',
      linkedEntityType: 'Property',
      linkedEntityId: row.id,
      title: row.name,
      detail: `Under Maintenance for ${calendarDays} calendar days`,
      daysInState: calendarDays,
      since: since.toISOString(),
    };
  }

  private stageEnteredAt(row: WorkflowWithTemplate): Date {
    const match = row.transitions.find((t) => t.toStage === row.currentStage);
    return match?.createdAt ?? row.createdAt;
  }

  private parseEntity(
    entityTypeRaw: string | undefined,
    entityIdRaw: string | undefined,
  ): { entityType: LinkedEntityType; entityId: string } {
    const entityType = entityTypeRaw?.trim();
    const entityId = entityIdRaw?.trim();
    if (!entityType || !isLinkedEntityType(entityType)) {
      validationError('entityType is invalid');
    }
    if (!entityId || !UUID_RE.test(entityId)) {
      validationError('entityId must be a valid UUID');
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

  private toNoteDto(row: ExecutiveNote & { author: User }): ExecutiveNoteDto {
    return {
      id: row.id,
      linkedEntityType: row.linkedEntityType as LinkedEntityType,
      linkedEntityId: row.linkedEntityId,
      authorId: row.authorId,
      authorName: row.author.displayName,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
