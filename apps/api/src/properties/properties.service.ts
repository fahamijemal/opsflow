import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  MaintenancePriority,
  MaintenanceRequestDto,
  MaintenanceStatus,
  OccupancyRecordDto,
  PaginatedMeta,
  PropertyDto,
  PropertyStatus,
} from '@opsflow/shared';
import {
  isMaintenancePriority,
  isMaintenanceStatus,
  isPropertyStatus,
} from '@opsflow/shared';
import { Prisma } from '@prisma/client';
import type { Client, MaintenanceRequest, OccupancyRecord, Property } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type CreatePropertyInput = {
  name?: string;
  address?: string;
  type?: string;
  size?: number | string;
  status?: string;
};

export type UpdatePropertyInput = {
  name?: string;
  address?: string;
  type?: string;
  size?: number | string;
  status?: string;
};

export const PROPERTY_SORT_FIELDS = [
  'createdAt',
  'name',
  'status',
  'type',
  'updatedAt',
  'size',
] as const;

export type PropertySortField = (typeof PROPERTY_SORT_FIELDS)[number];

export type ListPropertiesFilters = {
  status?: string;
  type?: string;
  q?: string;
  createdFrom?: string;
  createdTo?: string;
  sort?: string;
  order?: string;
};

export type CreateMaintenanceInput = {
  description?: string;
  status?: string;
  priority?: string;
  assignedTo?: string | null;
};

export type UpdateMaintenanceInput = {
  description?: string;
  status?: string;
  priority?: string;
  assignedTo?: string | null;
};

export type CreateOccupancyInput = {
  clientId?: string;
  startDate?: string;
  endDate?: string | null;
  notes?: string | null;
};

export type UpdateOccupancyInput = {
  clientId?: string;
  startDate?: string;
  endDate?: string | null;
  notes?: string | null;
};

const OPEN_MAINTENANCE: MaintenanceStatus[] = ['Open', 'In Progress'];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validationError(message: string): never {
  throw new BadRequestException({
    error: {
      code: 'VALIDATION_ERROR',
      message,
    },
  });
}

@Injectable()
export class PropertiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    page: number,
    pageSize: number,
    filters: ListPropertiesFilters = {},
  ): Promise<{ data: PropertyDto[]; meta: PaginatedMeta }> {
    const where = this.buildListWhere(filters);
    const orderBy = this.buildListOrderBy(filters.sort, filters.order);
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.property.count({ where }),
      this.prisma.property.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      data: rows.map((row) => this.toPropertyDto(row)),
      meta: { page, pageSize, total },
    };
  }

  async getById(id: string): Promise<PropertyDto> {
    const row = await this.prisma.property.findUnique({
      where: { id },
      include: {
        maintenanceRequests: { orderBy: { createdAt: 'desc' } },
        occupancyRecords: {
          orderBy: { startDate: 'desc' },
          include: { client: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'PROPERTY_NOT_FOUND',
          message: 'Property not found',
        },
      });
    }
    const { maintenanceRequests, occupancyRecords, ...property } = row;
    return this.toPropertyDto(property, maintenanceRequests, occupancyRecords);
  }

  async create(input: CreatePropertyInput): Promise<PropertyDto> {
    const name = this.requireTrimmed(input.name, 'name', 1, 200);
    const address = this.requireTrimmed(input.address, 'address', 1, 500);
    const type = this.requireTrimmed(input.type, 'type', 1, 64);
    const size = this.parseSize(input.size);
    const status = this.parsePropertyStatus(input.status, true);

    const row = await this.prisma.property.create({
      data: { name, address, type, size, status },
    });
    return this.toPropertyDto(row);
  }

  async update(id: string, input: UpdatePropertyInput): Promise<PropertyDto> {
    const existing = await this.prisma.property.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        error: {
          code: 'PROPERTY_NOT_FOUND',
          message: 'Property not found',
        },
      });
    }

    const data: Prisma.PropertyUpdateInput = {};
    if (input.name !== undefined) {
      data.name = this.requireTrimmed(input.name, 'name', 1, 200);
    }
    if (input.address !== undefined) {
      data.address = this.requireTrimmed(input.address, 'address', 1, 500);
    }
    if (input.type !== undefined) {
      data.type = this.requireTrimmed(input.type, 'type', 1, 64);
    }
    if (input.size !== undefined) {
      data.size = this.parseSize(input.size);
    }
    if (input.status !== undefined) {
      data.status = this.parsePropertyStatus(input.status, false);
    }

    if (Object.keys(data).length === 0) {
      validationError('at least one field is required');
    }

    const row = await this.prisma.property.update({ where: { id }, data });
    return this.toPropertyDto(row);
  }

  async archive(id: string): Promise<PropertyDto> {
    const existing = await this.prisma.property.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        error: {
          code: 'PROPERTY_NOT_FOUND',
          message: 'Property not found',
        },
      });
    }
    if (existing.archivedAt) {
      return this.toPropertyDto(existing);
    }
    const row = await this.prisma.property.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
    return this.toPropertyDto(row);
  }

  async createMaintenance(
    propertyId: string,
    input: CreateMaintenanceInput,
  ): Promise<MaintenanceRequestDto> {
    const description = this.requireTrimmed(
      input.description,
      'description',
      1,
      2000,
    );
    const status = this.parseMaintenanceStatus(input.status, true);
    const priority = this.parseMaintenancePriority(input.priority, true);
    const assignedTo = this.parseOptionalUuid(input.assignedTo, 'assignedTo');

    return this.prisma.$transaction(async (tx) => {
      const property = await tx.property.findUnique({
        where: { id: propertyId },
      });
      if (!property) {
        throw new NotFoundException({
          error: {
            code: 'PROPERTY_NOT_FOUND',
            message: 'Property not found',
          },
        });
      }
      if (property.archivedAt) {
        validationError('cannot add maintenance to an archived property');
      }
      if (assignedTo) {
        const user = await tx.user.findUnique({ where: { id: assignedTo } });
        if (!user) {
          validationError('assignedTo user not found');
        }
      }

      const request = await tx.maintenanceRequest.create({
        data: {
          propertyId,
          description,
          status,
          priority,
          assignedTo,
          resolvedAt: status === 'Resolved' ? new Date() : null,
        },
      });

      const updatedProperty = await this.syncPropertyStatus(tx, propertyId);
      return this.toMaintenanceDto(request, updatedProperty);
    });
  }

  async updateMaintenance(
    id: string,
    input: UpdateMaintenanceInput,
  ): Promise<MaintenanceRequestDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.maintenanceRequest.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException({
          error: {
            code: 'MAINTENANCE_NOT_FOUND',
            message: 'Maintenance request not found',
          },
        });
      }

      const data: Prisma.MaintenanceRequestUpdateInput = {};
      if (input.description !== undefined) {
        data.description = this.requireTrimmed(
          input.description,
          'description',
          1,
          2000,
        );
      }
      if (input.priority !== undefined) {
        data.priority = this.parseMaintenancePriority(input.priority, false);
      }
      if (input.assignedTo !== undefined) {
        const assignedTo = this.parseOptionalUuid(
          input.assignedTo,
          'assignedTo',
        );
        if (assignedTo) {
          const user = await tx.user.findUnique({ where: { id: assignedTo } });
          if (!user) {
            validationError('assignedTo user not found');
          }
          data.assignee = { connect: { id: assignedTo } };
        } else {
          data.assignee = { disconnect: true };
        }
      }

      let nextStatus = existing.status as MaintenanceStatus;
      if (input.status !== undefined) {
        nextStatus = this.parseMaintenanceStatus(input.status, false);
        data.status = nextStatus;
        if (nextStatus === 'Resolved') {
          data.resolvedAt = existing.resolvedAt ?? new Date();
        } else {
          data.resolvedAt = null;
        }
      }

      if (Object.keys(data).length === 0) {
        validationError('at least one field is required');
      }

      const request = await tx.maintenanceRequest.update({
        where: { id },
        data,
      });
      const updatedProperty = await this.syncPropertyStatus(
        tx,
        existing.propertyId,
      );
      return this.toMaintenanceDto(request, updatedProperty);
    });
  }

  private async syncPropertyStatus(
    tx: Prisma.TransactionClient,
    propertyId: string,
  ): Promise<Property> {
    const property = await tx.property.findUnique({ where: { id: propertyId } });
    if (!property) {
      throw new NotFoundException({
        error: {
          code: 'PROPERTY_NOT_FOUND',
          message: 'Property not found',
        },
      });
    }

    const openCount = await tx.maintenanceRequest.count({
      where: {
        propertyId,
        status: { in: OPEN_MAINTENANCE },
      },
    });

    if (openCount > 0) {
      if (property.status === 'Under Maintenance') {
        return property;
      }
      return tx.property.update({
        where: { id: propertyId },
        data: {
          statusBeforeMaintenance: property.status,
          status: 'Under Maintenance',
        },
      });
    }

    if (property.status !== 'Under Maintenance') {
      return property;
    }

    const activeOccupancy = await tx.occupancyRecord.count({
      where: { propertyId, endDate: null },
    });
    const prior =
      property.statusBeforeMaintenance &&
      isPropertyStatus(property.statusBeforeMaintenance)
        ? property.statusBeforeMaintenance
        : 'Available';
    const nextStatus: PropertyStatus =
      activeOccupancy > 0 ? 'Occupied' : prior;

    return tx.property.update({
      where: { id: propertyId },
      data: {
        status: nextStatus,
        statusBeforeMaintenance: null,
      },
    });
  }


  async createOccupancy(
    propertyId: string,
    input: CreateOccupancyInput,
  ): Promise<OccupancyRecordDto> {
    const clientId = this.requireUuid(input.clientId, 'clientId');
    const startDate = this.parseDateOnly(input.startDate, 'startDate');
    const endDate =
      input.endDate === undefined || input.endDate === null || String(input.endDate).trim() === ''
        ? null
        : this.parseDateOnly(input.endDate, 'endDate');
    if (endDate && endDate < startDate) {
      validationError('endDate must be on or after startDate');
    }
    const notes = this.parseOptionalNotes(input.notes);

    return this.prisma.$transaction(async (tx) => {
      const property = await tx.property.findUnique({ where: { id: propertyId } });
      if (!property) {
        throw new NotFoundException({
          error: { code: 'PROPERTY_NOT_FOUND', message: 'Property not found' },
        });
      }
      if (property.archivedAt) {
        validationError('cannot add occupancy to an archived property');
      }
      const client = await tx.client.findUnique({ where: { id: clientId } });
      if (!client) {
        throw new NotFoundException({
          error: { code: 'CLIENT_NOT_FOUND', message: 'Client not found' },
        });
      }

      const row = await tx.occupancyRecord.create({
        data: {
          propertyId,
          clientId,
          startDate,
          endDate,
          notes,
        },
        include: { client: true },
      });
      const updated = await this.syncOccupancyStatus(tx, propertyId);
      return this.toOccupancyDto(row, updated);
    });
  }

  async updateOccupancy(
    id: string,
    input: UpdateOccupancyInput,
  ): Promise<OccupancyRecordDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.occupancyRecord.findUnique({
        where: { id },
        include: { client: true },
      });
      if (!existing) {
        throw new NotFoundException({
          error: {
            code: 'OCCUPANCY_NOT_FOUND',
            message: 'Occupancy record not found',
          },
        });
      }

      const data: Prisma.OccupancyRecordUpdateInput = {};
      if (input.clientId !== undefined) {
        const clientId = this.requireUuid(input.clientId, 'clientId');
        const client = await tx.client.findUnique({ where: { id: clientId } });
        if (!client) {
          throw new NotFoundException({
            error: { code: 'CLIENT_NOT_FOUND', message: 'Client not found' },
          });
        }
        data.client = { connect: { id: clientId } };
      }
      if (input.startDate !== undefined) {
        data.startDate = this.parseDateOnly(input.startDate, 'startDate');
      }
      if (input.endDate !== undefined) {
        data.endDate =
          input.endDate === null || String(input.endDate).trim() === ''
            ? null
            : this.parseDateOnly(input.endDate, 'endDate');
      }
      if (input.notes !== undefined) {
        data.notes = this.parseOptionalNotes(input.notes);
      }
      if (Object.keys(data).length === 0) {
        validationError('at least one field is required');
      }

      const start =
        data.startDate instanceof Date
          ? data.startDate
          : existing.startDate;
      const end =
        data.endDate === undefined
          ? existing.endDate
          : (data.endDate as Date | null);
      if (end && start && end < start) {
        validationError('endDate must be on or after startDate');
      }

      const row = await tx.occupancyRecord.update({
        where: { id },
        data,
        include: { client: true },
      });
      const updated = await this.syncOccupancyStatus(tx, existing.propertyId);
      return this.toOccupancyDto(row, updated);
    });
  }

  private async syncOccupancyStatus(
    tx: Prisma.TransactionClient,
    propertyId: string,
  ): Promise<Property> {
    const property = await tx.property.findUnique({ where: { id: propertyId } });
    if (!property) {
      throw new NotFoundException({
        error: { code: 'PROPERTY_NOT_FOUND', message: 'Property not found' },
      });
    }

    const openMaint = await tx.maintenanceRequest.count({
      where: { propertyId, status: { in: OPEN_MAINTENANCE } },
    });
    if (openMaint > 0 || property.status === 'Under Maintenance') {
      return property;
    }

    const active = await tx.occupancyRecord.count({
      where: { propertyId, endDate: null },
    });

    if (active > 0) {
      if (property.status === 'Occupied') return property;
      return tx.property.update({
        where: { id: propertyId },
        data: { status: 'Occupied' },
      });
    }

    if (property.status === 'Occupied') {
      return tx.property.update({
        where: { id: propertyId },
        data: { status: 'Available' },
      });
    }
    return property;
  }

  private buildListWhere(
    filters: ListPropertiesFilters,
  ): Prisma.PropertyWhereInput {
    const where: Prisma.PropertyWhereInput = { archivedAt: null };

    if (filters.status !== undefined && filters.status.trim() !== '') {
      const status = filters.status.trim();
      if (!isPropertyStatus(status)) {
        validationError(
          'status must be Available, Occupied, Under Maintenance, or Decommissioned',
        );
      }
      where.status = status;
    }

    if (filters.type !== undefined && filters.type.trim() !== '') {
      where.type = {
        equals: filters.type.trim(),
        mode: 'insensitive',
      };
    }

    if (filters.q !== undefined && filters.q.trim() !== '') {
      where.name = {
        contains: filters.q.trim(),
        mode: 'insensitive',
      };
    }

    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.createdFrom !== undefined && filters.createdFrom.trim() !== '') {
      createdAt.gte = this.parseBoundDate(filters.createdFrom.trim(), 'start');
    }
    if (filters.createdTo !== undefined && filters.createdTo.trim() !== '') {
      createdAt.lte = this.parseBoundDate(filters.createdTo.trim(), 'end');
    }
    if (createdAt.gte || createdAt.lte) {
      where.createdAt = createdAt;
    }

    return where;
  }

  private buildListOrderBy(
    sortRaw?: string,
    orderRaw?: string,
  ): Prisma.PropertyOrderByWithRelationInput {
    const sort =
      sortRaw === undefined || sortRaw.trim() === ''
        ? 'createdAt'
        : sortRaw.trim();
    if (!(PROPERTY_SORT_FIELDS as readonly string[]).includes(sort)) {
      validationError(
        'sort must be createdAt, name, status, type, updatedAt, or size',
      );
    }
    const order =
      orderRaw === undefined || orderRaw.trim() === ''
        ? 'desc'
        : orderRaw.trim().toLowerCase();
    if (order !== 'asc' && order !== 'desc') {
      validationError('order must be asc or desc');
    }
    return { [sort]: order } as Prisma.PropertyOrderByWithRelationInput;
  }

  private parseBoundDate(value: string, bound: 'start' | 'end'): Date {
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (dateOnly) {
      const [y, m, d] = value.split('-').map(Number);
      if (bound === 'start') {
        return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
      }
      return new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      validationError(
        `${bound === 'start' ? 'createdFrom' : 'createdTo'} must be a valid ISO date`,
      );
    }
    return parsed;
  }

  private requireTrimmed(
    value: string | undefined,
    field: string,
    min: number,
    max: number,
  ): string {
    const trimmed = value?.trim() ?? '';
    if (trimmed.length < min || trimmed.length > max) {
      validationError(`${field} is required (${min}–${max} characters)`);
    }
    return trimmed;
  }

  private parseSize(value: number | string | undefined): Prisma.Decimal {
    if (value === undefined || value === null || value === '') {
      validationError('size is required and must be greater than 0');
    }
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      validationError('size is required and must be greater than 0');
    }
    return new Prisma.Decimal(num);
  }

  private parsePropertyStatus(
    value: string | undefined,
    allowDefault: boolean,
  ): PropertyStatus {
    if (value === undefined || value === null || String(value).trim() === '') {
      if (allowDefault) {
        return 'Available';
      }
      validationError('status is required');
    }
    const trimmed = String(value).trim();
    if (!isPropertyStatus(trimmed)) {
      validationError(
        'status must be Available, Occupied, Under Maintenance, or Decommissioned',
      );
    }
    return trimmed;
  }

  private parseMaintenanceStatus(
    value: string | undefined,
    allowDefault: boolean,
  ): MaintenanceStatus {
    if (value === undefined || value === null || String(value).trim() === '') {
      if (allowDefault) {
        return 'Open';
      }
      validationError('status is required');
    }
    const trimmed = String(value).trim();
    if (!isMaintenanceStatus(trimmed)) {
      validationError('status must be Open, In Progress, or Resolved');
    }
    return trimmed;
  }

  private parseMaintenancePriority(
    value: string | undefined,
    allowDefault: boolean,
  ): MaintenancePriority {
    if (value === undefined || value === null || String(value).trim() === '') {
      if (allowDefault) {
        return 'Medium';
      }
      validationError('priority is required');
    }
    const trimmed = String(value).trim();
    if (!isMaintenancePriority(trimmed)) {
      validationError('priority must be Low, Medium, or High');
    }
    return trimmed;
  }


  private requireUuid(value: string | undefined, field: string): string {
    const trimmed = value?.trim() ?? '';
    if (!UUID_RE.test(trimmed)) {
      validationError(`${field} must be a valid UUID`);
    }
    return trimmed;
  }

  private parseDateOnly(value: string | undefined, field: string): Date {
    const trimmed = value?.trim() ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      validationError(`${field} must be an ISO date (YYYY-MM-DD)`);
    }
    const [y, m, d] = trimmed.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  private parseOptionalNotes(value: string | null | undefined): string | null {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const trimmed = String(value).trim();
    if (trimmed.length > 2000) {
      validationError('notes must be at most 2000 characters');
    }
    return trimmed;
  }

  private formatDateOnly(value: Date): string {
    return value.toISOString().slice(0, 10);
  }

  private parseOptionalUuid(
    value: string | null | undefined,
    field: string,
  ): string | null {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const trimmed = String(value).trim();
    if (!UUID_RE.test(trimmed)) {
      validationError(`${field} must be a valid UUID`);
    }
    return trimmed;
  }

  private toPropertyDto(
    row: Property,
    maintenanceRequests?: MaintenanceRequest[],
    occupancyRecords?: Array<OccupancyRecord & { client: Client }>,
  ): PropertyDto {
    const status = isPropertyStatus(row.status) ? row.status : 'Available';
    const prior =
      row.statusBeforeMaintenance &&
      isPropertyStatus(row.statusBeforeMaintenance)
        ? row.statusBeforeMaintenance
        : null;
    const dto: PropertyDto = {
      id: row.id,
      name: row.name,
      address: row.address,
      type: row.type,
      size: Number(row.size),
      status,
      statusBeforeMaintenance: prior,
      archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
    if (maintenanceRequests) {
      dto.maintenanceRequests = maintenanceRequests.map((r) =>
        this.toMaintenanceDto(r),
      );
    }
    if (occupancyRecords) {
      dto.occupancyRecords = occupancyRecords.map((r) =>
        this.toOccupancyDto(r),
      );
    }
    return dto;
  }

  private toOccupancyDto(
    row: OccupancyRecord & { client: Client },
    property?: Property,
  ): OccupancyRecordDto {
    const dto: OccupancyRecordDto = {
      id: row.id,
      propertyId: row.propertyId,
      clientId: row.clientId,
      clientName: row.client.name,
      clientEmail: row.client.email,
      startDate: this.formatDateOnly(row.startDate),
      endDate: row.endDate ? this.formatDateOnly(row.endDate) : null,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
    };
    if (property) {
      dto.property = {
        id: property.id,
        status: isPropertyStatus(property.status)
          ? property.status
          : 'Available',
      };
    }
    return dto;
  }

  private toMaintenanceDto(
    row: MaintenanceRequest,
    property?: Property,
  ): MaintenanceRequestDto {
    const status = isMaintenanceStatus(row.status) ? row.status : 'Open';
    const priority = isMaintenancePriority(row.priority)
      ? row.priority
      : 'Medium';
    const dto: MaintenanceRequestDto = {
      id: row.id,
      propertyId: row.propertyId,
      description: row.description,
      status,
      priority,
      assignedTo: row.assignedTo,
      createdAt: row.createdAt.toISOString(),
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    };
    if (property) {
      dto.property = {
        id: property.id,
        status: isPropertyStatus(property.status)
          ? property.status
          : 'Available',
        statusBeforeMaintenance:
          property.statusBeforeMaintenance &&
          isPropertyStatus(property.statusBeforeMaintenance)
            ? property.statusBeforeMaintenance
            : null,
      };
    }
    return dto;
  }
}
