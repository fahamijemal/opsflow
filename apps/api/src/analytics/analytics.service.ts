import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AnalyticsExportReportType,
  AnalyticsOverviewDto,
  ContactLogType,
  CreateReportSnapshotRequest,
  PaginatedMeta,
  PropertyOccupancyAnalyticsDto,
  PropertyStatus,
  ReportSnapshotCsvPayload,
  ReportSnapshotDateRange,
  ReportSnapshotDto,
  ReportSnapshotListItemDto,
  ReportSnapshotType,
  WorkflowCompletionRateDto,
} from '@opsflow/shared';
import {
  CONTACT_LOG_TYPES,
  isAnalyticsExportReportType,
  isContactLogType,
  isPropertyStatus,
  isReportSnapshotType,
  PROPERTY_STATUSES,
  REPORT_SNAPSHOT_TYPES,
} from '@opsflow/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function validationError(message: string): never {
  throw new BadRequestException({
    error: { code: 'VALIDATION_ERROR', message },
  });
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDays(raw?: string): 30 | 90 {
  const trimmed = raw?.trim();
  const n =
    trimmed === undefined || trimmed === ''
      ? 30
      : Number(trimmed);
  if (n !== 30 && n !== 90) {
    validationError('days must be 30 or 90');
  }
  return n;
}

function parseDateKey(raw: string, label: string): Date {
  const value = raw.trim();
  if (!DATE_KEY_RE.test(value)) {
    validationError(`${label} must be YYYY-MM-DD`);
  }
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || utcDateKey(d) !== value) {
    validationError(`${label} must be a valid calendar date`);
  }
  return d;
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

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function endOfUtcDay(d: Date): Date {
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      23,
      59,
      59,
      999,
    ),
  );
}

function diffUtcDaysInclusive(from: Date, to: Date): number {
  const ms = startOfUtcDay(to).getTime() - startOfUtcDay(from).getTime();
  return Math.floor(ms / 86_400_000) + 1;
}

type ResolvedDateRange = {
  from: string;
  to: string;
  startDay: Date;
  rangeEnd: Date;
};

function parseOptionalDateRange(
  fromRaw?: string,
  toRaw?: string,
): ResolvedDateRange | null {
  const fromTrim = fromRaw?.trim();
  const toTrim = toRaw?.trim();
  const hasFrom = fromTrim !== undefined && fromTrim !== '';
  const hasTo = toTrim !== undefined && toTrim !== '';

  if (hasFrom !== hasTo) {
    validationError('from and to must both be provided');
  }
  if (!hasFrom || !hasTo) {
    return null;
  }

  const startDay = parseDateKey(fromTrim!, 'from');
  const endDay = parseDateKey(toTrim!, 'to');
  if (startDay.getTime() > endDay.getTime()) {
    validationError('from must be on or before to');
  }
  if (diffUtcDaysInclusive(startDay, endDay) > 366) {
    validationError('date range must not exceed 366 days');
  }

  return {
    from: utcDateKey(startDay),
    to: utcDateKey(endDay),
    startDay,
    rangeEnd: endOfUtcDay(endDay),
  };
}

function resolveCompletionRange(
  daysRaw?: string,
  fromRaw?: string,
  toRaw?: string,
): ResolvedDateRange & { days?: 30 | 90 } {
  const custom = parseOptionalDateRange(fromRaw, toRaw);
  if (custom) {
    return custom;
  }

  const days = parseDays(daysRaw);
  const endDay = startOfUtcDay(new Date());
  const startDay = addUtcDays(endDay, -(days - 1));
  return {
    days,
    from: utcDateKey(startDay),
    to: utcDateKey(endDay),
    startDay,
    rangeEnd: endOfUtcDay(endDay),
  };
}

function occupancyOverlapsRange(
  startDate: Date,
  endDate: Date | null,
  range: ResolvedDateRange,
): boolean {
  const startKey = utcDateKey(startDate);
  const endKey = endDate ? utcDateKey(endDate) : null;
  if (startKey > range.to) return false;
  if (endKey !== null && endKey < range.from) return false;
  return true;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toCsv(headers: string[], rows: string[][]): string {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

function isoDate(value: Date | null | undefined): string {
  if (!value) return '';
  return value.toISOString().slice(0, 10);
}

function isoDateTime(value: Date): string {
  return value.toISOString();
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(): Promise<AnalyticsOverviewDto> {
    const [
      propertyGroups,
      propertyTotal,
      clientTotal,
      activeClients,
      workflowTotal,
      openWorkflows,
      documentTotal,
    ] = await Promise.all([
      this.prisma.property.groupBy({
        by: ['status'],
        where: { archivedAt: null },
        _count: { _all: true },
      }),
      this.prisma.property.count({ where: { archivedAt: null } }),
      this.prisma.client.count(),
      this.prisma.client.count({ where: { status: 'Active' } }),
      this.prisma.workflowInstance.count(),
      this.prisma.workflowInstance.count({ where: { status: 'InProgress' } }),
      this.prisma.document.count(),
    ]);

    const countByStatus = new Map(
      propertyGroups.map((row) => [row.status, row._count._all]),
    );

    return {
      properties: {
        total: propertyTotal,
        byStatus: PROPERTY_STATUSES.map((status) => ({
          status: status as PropertyStatus,
          count: countByStatus.get(status) ?? 0,
        })),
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
      generatedAt: new Date().toISOString(),
    };
  }

  async getWorkflowCompletionRate(
    daysRaw?: string,
    fromRaw?: string,
    toRaw?: string,
  ): Promise<WorkflowCompletionRateDto> {
    const range = resolveCompletionRange(daysRaw, fromRaw, toRaw);
    const { startDay, rangeEnd, from, to } = range;

    const dayKeys: string[] = [];
    let cursor = startOfUtcDay(startDay);
    const lastDay = startOfUtcDay(parseDateKey(to, 'to'));
    while (cursor.getTime() <= lastDay.getTime()) {
      dayKeys.push(utcDateKey(cursor));
      cursor = addUtcDays(cursor, 1);
    }
    const firstKey = dayKeys[0]!;
    const lastKey = dayKeys[dayKeys.length - 1]!;

    const instances = await this.prisma.workflowInstance.findMany({
      where: {
        OR: [
          { createdAt: { gte: startDay, lte: rangeEnd } },
          {
            status: 'Approved',
            updatedAt: { gte: startDay, lte: rangeEnd },
          },
        ],
      },
      select: { createdAt: true, updatedAt: true, status: true },
    });

    const startedByDay = new Map<string, number>();
    const completedByDay = new Map<string, number>();

    for (const inst of instances) {
      const createdKey = utcDateKey(inst.createdAt);
      if (createdKey >= firstKey && createdKey <= lastKey) {
        startedByDay.set(
          createdKey,
          (startedByDay.get(createdKey) ?? 0) + 1,
        );
      }
      if (inst.status === 'Approved') {
        const completedKey = utcDateKey(inst.updatedAt);
        if (completedKey >= firstKey && completedKey <= lastKey) {
          completedByDay.set(
            completedKey,
            (completedByDay.get(completedKey) ?? 0) + 1,
          );
        }
      }
    }

    let summaryStarted = 0;
    let summaryCompleted = 0;
    const points = dayKeys.map((date) => {
      const started = startedByDay.get(date) ?? 0;
      const completed = completedByDay.get(date) ?? 0;
      summaryStarted += started;
      summaryCompleted += completed;
      return {
        date,
        started,
        completed,
        rate: started > 0 ? completed / started : 0,
      };
    });

    return {
      ...(range.days !== undefined ? { days: range.days } : {}),
      from,
      to,
      points,
      summary: {
        started: summaryStarted,
        completed: summaryCompleted,
        rate:
          summaryStarted > 0 ? summaryCompleted / summaryStarted : 0,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  async getPropertyOccupancyAnalytics(
    fromRaw?: string,
    toRaw?: string,
  ): Promise<PropertyOccupancyAnalyticsDto> {
    const range = parseOptionalDateRange(fromRaw, toRaw);

    const rows = await this.prisma.occupancyRecord.findMany({
      include: {
        property: { select: { id: true, status: true } },
      },
      orderBy: { startDate: 'desc' },
    });

    const filtered = range
      ? rows.filter((row) =>
          occupancyOverlapsRange(row.startDate, row.endDate, range),
        )
      : rows;

    let startedInRange = 0;
    let endedInRange = 0;
    const propertyIdsByStatus = new Map<string, Set<string>>();

    for (const row of filtered) {
      const startKey = utcDateKey(row.startDate);
      const endKey = row.endDate ? utcDateKey(row.endDate) : null;

      if (range) {
        if (startKey >= range.from && startKey <= range.to) {
          startedInRange += 1;
        }
        if (endKey !== null && endKey >= range.from && endKey <= range.to) {
          endedInRange += 1;
        }
      } else {
        startedInRange += 1;
        if (endKey !== null) {
          endedInRange += 1;
        }
      }

      const status = row.property.status;
      if (!propertyIdsByStatus.has(status)) {
        propertyIdsByStatus.set(status, new Set());
      }
      propertyIdsByStatus.get(status)!.add(row.property.id);
    }

    return {
      from: range?.from ?? null,
      to: range?.to ?? null,
      totalRecords: filtered.length,
      startedInRange,
      endedInRange,
      byPropertyStatus: PROPERTY_STATUSES.map((status) => ({
        status: status as PropertyStatus,
        count: propertyIdsByStatus.get(status)?.size ?? 0,
      })),
      generatedAt: new Date().toISOString(),
    };
  }

  async exportReport(
    reportTypeRaw: string,
    fromRaw?: string,
    toRaw?: string,
    propertyStatusRaw?: string,
    logTypeRaw?: string,
  ): Promise<{ body: string; filename: string }> {
    const reportType = reportTypeRaw.trim();
    if (!isAnalyticsExportReportType(reportType)) {
      validationError(
        'reportType must be property-occupancy or client-activity',
      );
    }

    const range = parseOptionalDateRange(fromRaw, toRaw);

    if (reportType === 'property-occupancy') {
      const propertyStatus = propertyStatusRaw?.trim();
      if (
        propertyStatus !== undefined &&
        propertyStatus !== '' &&
        !isPropertyStatus(propertyStatus)
      ) {
        validationError('propertyStatus is invalid');
      }
      return this.exportPropertyOccupancy(
        range,
        propertyStatus === '' ? undefined : propertyStatus,
      );
    }

    const logType = logTypeRaw?.trim();
    if (
      logType !== undefined &&
      logType !== '' &&
      !isContactLogType(logType)
    ) {
      validationError(`logType must be one of: ${CONTACT_LOG_TYPES.join(', ')}`);
    }
    return this.exportClientActivity(
      range,
      logType === '' ? undefined : (logType as ContactLogType | undefined),
    );
  }

  private async exportPropertyOccupancy(
    range: ResolvedDateRange | null,
    propertyStatus?: string,
  ): Promise<{ body: string; filename: string }> {
    const rows = await this.prisma.occupancyRecord.findMany({
      include: {
        property: { select: { id: true, name: true, status: true } },
        client: { select: { id: true, name: true } },
      },
      orderBy: { startDate: 'desc' },
    });

    const filtered = rows.filter((row) => {
      if (propertyStatus && row.property.status !== propertyStatus) {
        return false;
      }
      if (range && !occupancyOverlapsRange(row.startDate, row.endDate, range)) {
        return false;
      }
      return true;
    });

    const headers = [
      'propertyId',
      'propertyName',
      'propertyStatus',
      'clientId',
      'clientName',
      'startDate',
      'endDate',
      'notes',
    ];
    const data = filtered.map((row) => [
      row.property.id,
      row.property.name,
      row.property.status,
      row.client.id,
      row.client.name,
      isoDate(row.startDate),
      isoDate(row.endDate),
      row.notes ?? '',
    ]);

    return {
      body: toCsv(headers, data),
      filename: 'property-occupancy.csv',
    };
  }

  private async exportClientActivity(
    range: ResolvedDateRange | null,
    logType?: ContactLogType,
  ): Promise<{ body: string; filename: string }> {
    const rows = await this.prisma.contactLog.findMany({
      where: {
        ...(logType ? { type: logType } : {}),
        ...(range
          ? {
              createdAt: {
                gte: range.startDay,
                lte: range.rangeEnd,
              },
            }
          : {}),
      },
      include: {
        client: { select: { id: true, name: true, status: true } },
        author: { select: { displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const headers = [
      'clientId',
      'clientName',
      'clientStatus',
      'logType',
      'notes',
      'createdBy',
      'createdAt',
    ];
    const data = rows.map((row) => [
      row.client.id,
      row.client.name,
      row.client.status,
      row.type,
      row.notes,
      row.author.displayName,
      isoDateTime(row.createdAt),
    ]);

    return {
      body: toCsv(headers, data),
      filename: 'client-activity.csv',
    };
  }

  async createSnapshot(
    generatedByUserId: string,
    body: CreateReportSnapshotRequest,
  ): Promise<ReportSnapshotDto> {
    const reportType = body.reportType?.trim();
    if (!reportType || !isReportSnapshotType(reportType)) {
      validationError(
        `reportType must be one of: ${REPORT_SNAPSHOT_TYPES.join(', ')}`,
      );
    }

    const { dateRange, dataJson } = await this.buildSnapshotPayload(
      reportType,
      body,
    );

    const row = await this.prisma.reportSnapshot.create({
      data: {
        reportType,
        generatedByUserId,
        dateRange: dateRange as Prisma.InputJsonValue,
        dataJson: dataJson as Prisma.InputJsonValue,
      },
      include: {
        generatedBy: { select: { displayName: true } },
      },
    });

    return this.toSnapshotDto(row);
  }

  async listSnapshots(
    pageRaw?: string,
    pageSizeRaw?: string,
    reportTypeRaw?: string,
  ): Promise<{ data: ReportSnapshotListItemDto[]; meta: PaginatedMeta }> {
    const page = Math.max(1, Number(pageRaw ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw ?? 20) || 20));
    const reportType = reportTypeRaw?.trim();
    if (reportType && !isReportSnapshotType(reportType)) {
      validationError(
        `reportType must be one of: ${REPORT_SNAPSHOT_TYPES.join(', ')}`,
      );
    }

    const where = reportType ? { reportType } : {};
    const [total, rows] = await Promise.all([
      this.prisma.reportSnapshot.count({ where }),
      this.prisma.reportSnapshot.findMany({
        where,
        include: { generatedBy: { select: { displayName: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => this.toSnapshotListItem(row)),
      meta: {
        page,
        pageSize,
        total,
      },
    };
  }

  async getSnapshot(id: string): Promise<ReportSnapshotDto> {
    const row = await this.prisma.reportSnapshot.findUnique({
      where: { id },
      include: { generatedBy: { select: { displayName: true } } },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'SNAPSHOT_NOT_FOUND',
          message: 'Report snapshot not found',
        },
      });
    }
    return this.toSnapshotDto(row);
  }

  async downloadSnapshotCsv(
    id: string,
  ): Promise<{ body: string; filename: string }> {
    const snapshot = await this.getSnapshot(id);
    if (
      snapshot.reportType !== 'property-occupancy-export' &&
      snapshot.reportType !== 'client-activity-export'
    ) {
      validationError('Only CSV export snapshots can be downloaded');
    }
    const payload = snapshot.dataJson as ReportSnapshotCsvPayload;
    if (
      !payload ||
      payload.format !== 'csv' ||
      typeof payload.csv !== 'string' ||
      typeof payload.filename !== 'string'
    ) {
      validationError('Snapshot CSV payload is invalid');
    }
    return { body: payload.csv, filename: payload.filename };
  }

  private async buildSnapshotPayload(
    reportType: ReportSnapshotType,
    body: CreateReportSnapshotRequest,
  ): Promise<{ dateRange: ReportSnapshotDateRange; dataJson: unknown }> {
    if (reportType === 'overview') {
      const data = await this.getOverview();
      return {
        dateRange: { from: null, to: null },
        dataJson: data,
      };
    }

    if (reportType === 'workflow-completion') {
      const data = await this.getWorkflowCompletionRate(
        body.days !== undefined ? String(body.days) : undefined,
        body.from,
        body.to,
      );
      return {
        dateRange: {
          from: data.from,
          to: data.to,
          ...(data.days !== undefined ? { days: data.days } : {}),
        },
        dataJson: data,
      };
    }

    if (reportType === 'property-occupancy') {
      const data = await this.getPropertyOccupancyAnalytics(body.from, body.to);
      return {
        dateRange: { from: data.from, to: data.to },
        dataJson: data,
      };
    }

    if (reportType === 'property-occupancy-export') {
      const exported = await this.exportReport(
        'property-occupancy',
        body.from,
        body.to,
        body.propertyStatus,
        undefined,
      );
      const range = parseOptionalDateRange(body.from, body.to);
      return {
        dateRange: {
          from: range?.from ?? null,
          to: range?.to ?? null,
        },
        dataJson: {
          format: 'csv',
          filename: exported.filename,
          csv: exported.body,
        } satisfies ReportSnapshotCsvPayload,
      };
    }

    const exported = await this.exportReport(
      'client-activity',
      body.from,
      body.to,
      undefined,
      body.logType,
    );
    const range = parseOptionalDateRange(body.from, body.to);
    return {
      dateRange: {
        from: range?.from ?? null,
        to: range?.to ?? null,
      },
      dataJson: {
        format: 'csv',
        filename: exported.filename,
        csv: exported.body,
      } satisfies ReportSnapshotCsvPayload,
    };
  }

  private toSnapshotListItem(row: {
    id: string;
    reportType: string;
    generatedByUserId: string;
    dateRange: Prisma.JsonValue;
    createdAt: Date;
    generatedBy: { displayName: string };
  }): ReportSnapshotListItemDto {
    return {
      id: row.id,
      reportType: row.reportType as ReportSnapshotType,
      generatedByUserId: row.generatedByUserId,
      generatedByName: row.generatedBy.displayName,
      dateRange: row.dateRange as ReportSnapshotDateRange,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toSnapshotDto(row: {
    id: string;
    reportType: string;
    generatedByUserId: string;
    dateRange: Prisma.JsonValue;
    dataJson: Prisma.JsonValue;
    createdAt: Date;
    generatedBy: { displayName: string };
  }): ReportSnapshotDto {
    return {
      ...this.toSnapshotListItem(row),
      dataJson: row.dataJson,
    };
  }
}