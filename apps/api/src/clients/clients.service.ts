import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ClientDto,
  ClientOccupancyDto,
  ClientStatus,
  ClientType,
  ContactLogDto,
  ContactLogType,
  PaginatedMeta,
  PropertyStatus,
} from '@opsflow/shared';
import {
  isClientStatus,
  isClientType,
  isContactLogType,
  isPropertyStatus,
} from '@opsflow/shared';
import { Prisma } from '@prisma/client';
import type { Client, ContactLog, OccupancyRecord, Property, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type CreateClientInput = {
  name?: string;
  type?: string;
  email?: string;
  phone?: string | null;
  status?: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  notes?: string | null;
  website?: string | null;
  assignedManagerUserId?: string | null;
};

export type UpdateClientInput = {
  name?: string;
  type?: string;
  email?: string;
  phone?: string | null;
  status?: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  notes?: string | null;
  website?: string | null;
  assignedManagerUserId?: string | null;
};

export type ListClientsFilters = {
  q?: string;
  status?: string;
  sort?: string;
  order?: string;
};

export type CreateContactLogInput = {
  type?: string;
  notes?: string;
};

export type ClientDtoOptions = {
  /** When true, omit staff-only `notes` (portal self read). */
  omitNotes?: boolean;
};

export type UpdateClientOptions = {
  /** Portal self write — allowlisted fields only. */
  selfUpdate?: boolean;
};

export const CLIENT_SORT_FIELDS = [
  'createdAt',
  'name',
  'email',
  'type',
  'status',
  'updatedAt',
] as const;

const SELF_UPDATE_KEYS = new Set([
  'phone',
  'address',
  'city',
  'country',
  'companyName',
  'jobTitle',
  'website',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validationError(message: string): never {
  throw new BadRequestException({
    error: {
      code: 'VALIDATION_ERROR',
      message,
    },
  });
}

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    page: number,
    pageSize: number,
    filters: ListClientsFilters = {},
  ): Promise<{ data: ClientDto[]; meta: PaginatedMeta }> {
    const where = this.buildListWhere(filters);
    const orderBy = this.buildListOrderBy(filters.sort, filters.order);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.client.count({ where }),
      this.prisma.client.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => this.toClientDto(row)),
      meta: { page, pageSize, total },
    };
  }

  async getById(
    id: string,
    options: ClientDtoOptions = {},
  ): Promise<ClientDto> {
    const row = await this.prisma.client.findUnique({
      where: { id },
      include: {
        contactLogs: {
          orderBy: { createdAt: 'desc' },
          include: { author: true },
        },
        occupancyRecords: {
          orderBy: { startDate: 'desc' },
          include: { property: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'CLIENT_NOT_FOUND',
          message: 'Client not found',
        },
      });
    }
    const { contactLogs, occupancyRecords, ...client } = row;
    return this.toClientDto(client, contactLogs, occupancyRecords, options);
  }

  async create(input: CreateClientInput): Promise<ClientDto> {
    const name = this.requireTrimmed(input.name, 'name', 1, 200);
    const type = this.parseType(input.type);
    const email = this.parseEmail(input.email);
    const phone = this.parsePhone(input.phone);
    const status = this.parseStatus(input.status, true);
    const address = this.parseOptionalText(input.address, 'address', 500);
    const city = this.parseOptionalText(input.city, 'city', 120);
    const country = this.parseOptionalText(input.country, 'country', 120);
    const companyName = this.parseOptionalText(
      input.companyName,
      'companyName',
      200,
    );
    const jobTitle = this.parseOptionalText(input.jobTitle, 'jobTitle', 120);
    const notes = this.parseOptionalText(input.notes, 'notes', 4000);
    const website = this.parseOptionalText(input.website, 'website', 500);
    const assignedManagerUserId = await this.parseManagerId(
      input.assignedManagerUserId,
    );

    try {
      const row = await this.prisma.client.create({
        data: {
          name,
          type,
          email,
          phone,
          status,
          address,
          city,
          country,
          companyName,
          jobTitle,
          notes,
          website,
          assignedManagerUserId,
        },
      });
      return this.toClientDto(row);
    } catch (err) {
      this.rethrowUnique(err);
    }
  }

  async update(
    id: string,
    input: UpdateClientInput,
    options: UpdateClientOptions = {},
  ): Promise<ClientDto> {
    const existing = await this.prisma.client.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        error: {
          code: 'CLIENT_NOT_FOUND',
          message: 'Client not found',
        },
      });
    }

    if (options.selfUpdate) {
      return this.updateSelf(id, input);
    }

    const data: Prisma.ClientUpdateInput = {};
    if (input.name !== undefined) {
      data.name = this.requireTrimmed(input.name, 'name', 1, 200);
    }
    if (input.type !== undefined) {
      data.type = this.parseType(input.type);
    }
    if (input.email !== undefined) {
      data.email = this.parseEmail(input.email);
    }
    if (input.phone !== undefined) {
      data.phone = this.parsePhone(input.phone);
    }
    if (input.status !== undefined) {
      data.status = this.parseStatus(input.status, false);
    }
    if (input.address !== undefined) {
      data.address = this.parseOptionalText(input.address, 'address', 500);
    }
    if (input.city !== undefined) {
      data.city = this.parseOptionalText(input.city, 'city', 120);
    }
    if (input.country !== undefined) {
      data.country = this.parseOptionalText(input.country, 'country', 120);
    }
    if (input.companyName !== undefined) {
      data.companyName = this.parseOptionalText(
        input.companyName,
        'companyName',
        200,
      );
    }
    if (input.jobTitle !== undefined) {
      data.jobTitle = this.parseOptionalText(input.jobTitle, 'jobTitle', 120);
    }
    if (input.notes !== undefined) {
      data.notes = this.parseOptionalText(input.notes, 'notes', 4000);
    }
    if (input.website !== undefined) {
      data.website = this.parseOptionalText(input.website, 'website', 500);
    }
    if (input.assignedManagerUserId !== undefined) {
      data.assignedManager = await this.resolveManagerRelation(
        input.assignedManagerUserId,
      );
    }

    if (Object.keys(data).length === 0) {
      validationError('at least one field is required');
    }

    try {
      const row = await this.prisma.client.update({ where: { id }, data });
      return this.toClientDto(row);
    } catch (err) {
      this.rethrowUnique(err);
    }
  }

  private async updateSelf(
    id: string,
    input: UpdateClientInput,
  ): Promise<ClientDto> {
    for (const key of Object.keys(input)) {
      if (!SELF_UPDATE_KEYS.has(key)) {
        if ((input as Record<string, unknown>)[key] !== undefined) {
          validationError(
            `clients cannot update field "${key}" on self profile`,
          );
        }
      }
    }

    const data: Prisma.ClientUpdateInput = {};
    if (input.phone !== undefined) {
      data.phone = this.parsePhone(input.phone);
    }
    if (input.address !== undefined) {
      data.address = this.parseOptionalText(input.address, 'address', 500);
    }
    if (input.city !== undefined) {
      data.city = this.parseOptionalText(input.city, 'city', 120);
    }
    if (input.country !== undefined) {
      data.country = this.parseOptionalText(input.country, 'country', 120);
    }
    if (input.companyName !== undefined) {
      data.companyName = this.parseOptionalText(
        input.companyName,
        'companyName',
        200,
      );
    }
    if (input.jobTitle !== undefined) {
      data.jobTitle = this.parseOptionalText(input.jobTitle, 'jobTitle', 120);
    }
    if (input.website !== undefined) {
      data.website = this.parseOptionalText(input.website, 'website', 500);
    }

    if (Object.keys(data).length === 0) {
      validationError('at least one field is required');
    }

    const row = await this.prisma.client.update({ where: { id }, data });
    return this.toClientDto(row, undefined, undefined, { omitNotes: true });
  }

  async addContactLog(
    clientId: string,
    actorUserId: string,
    input: CreateContactLogInput,
  ): Promise<ContactLogDto> {
    const type = this.parseContactType(input.type);
    const notes = this.requireTrimmed(input.notes, 'notes', 1, 4000);

    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client) {
      throw new NotFoundException({
        error: {
          code: 'CLIENT_NOT_FOUND',
          message: 'Client not found',
        },
      });
    }

    const row = await this.prisma.contactLog.create({
      data: {
        clientId,
        type,
        notes,
        createdBy: actorUserId,
      },
      include: { author: true },
    });

    return this.toContactLogDto(row);
  }

  private buildListWhere(
    filters: ListClientsFilters,
  ): Prisma.ClientWhereInput {
    const where: Prisma.ClientWhereInput = {};
    const query = filters.q?.trim();
    if (query) {
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { email: { contains: query.toLowerCase(), mode: 'insensitive' } },
      ];
    }
    if (filters.status !== undefined && filters.status.trim() !== '') {
      const status = filters.status.trim();
      if (!isClientStatus(status)) {
        validationError('status must be Lead, Active, Inactive, or Archived');
      }
      where.status = status;
    }
    return where;
  }

  private buildListOrderBy(
    sortRaw?: string,
    orderRaw?: string,
  ): Prisma.ClientOrderByWithRelationInput {
    const sort =
      sortRaw === undefined || sortRaw.trim() === ''
        ? 'createdAt'
        : sortRaw.trim();
    if (!(CLIENT_SORT_FIELDS as readonly string[]).includes(sort)) {
      validationError(
        'sort must be createdAt, name, email, type, status, or updatedAt',
      );
    }
    const order =
      orderRaw === undefined || orderRaw.trim() === ''
        ? 'desc'
        : orderRaw.trim().toLowerCase();
    if (order !== 'asc' && order !== 'desc') {
      validationError('order must be asc or desc');
    }
    return { [sort]: order } as Prisma.ClientOrderByWithRelationInput;
  }

  private rethrowUnique(err: unknown): never {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new ConflictException({
        error: {
          code: 'EMAIL_TAKEN',
          message: 'A client with this email already exists',
        },
      });
    }
    throw err;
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

  private parseOptionalText(
    value: string | null | undefined,
    field: string,
    max: number,
  ): string | null {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const trimmed = String(value).trim();
    if (trimmed.length > max) {
      validationError(`${field} must be at most ${max} characters`);
    }
    return trimmed;
  }

  private parseType(value: string | undefined): ClientType {
    const trimmed = value?.trim() ?? '';
    if (!isClientType(trimmed)) {
      validationError('type must be individual or organization');
    }
    return trimmed;
  }

  private parseEmail(value: string | undefined): string {
    const trimmed = (value?.trim() ?? '').toLowerCase();
    if (!trimmed || !EMAIL_RE.test(trimmed) || trimmed.length > 254) {
      validationError('email must be a valid email address');
    }
    return trimmed;
  }

  private parsePhone(value: string | null | undefined): string | null {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const trimmed = String(value).trim();
    if (trimmed.length > 40) {
      validationError('phone must be at most 40 characters');
    }
    return trimmed;
  }

  private parseStatus(
    value: string | undefined,
    allowDefault: boolean,
  ): ClientStatus {
    if (value === undefined || value === null || String(value).trim() === '') {
      if (allowDefault) {
        return 'Lead';
      }
      validationError('status is required');
    }
    const trimmed = String(value).trim();
    if (!isClientStatus(trimmed)) {
      validationError('status must be Lead, Active, Inactive, or Archived');
    }
    return trimmed;
  }

  private async parseManagerId(
    value: string | null | undefined,
  ): Promise<string | null> {
    if (value === undefined || value === null || String(value).trim() === '') {
      return null;
    }
    const id = String(value).trim();
    if (!UUID_RE.test(id)) {
      validationError('assignedManagerUserId must be a valid UUID');
    }
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!user) {
      validationError('assignedManagerUserId does not reference a user');
    }
    return id;
  }

  private async resolveManagerRelation(
    value: string | null | undefined,
  ): Promise<
    | { disconnect: true }
    | { connect: { id: string } }
  > {
    const id = await this.parseManagerId(value);
    if (!id) {
      return { disconnect: true };
    }
    return { connect: { id } };
  }

  private parseContactType(value: string | undefined): ContactLogType {
    const trimmed = value?.trim() ?? '';
    if (!isContactLogType(trimmed)) {
      validationError('type must be call, meeting, or email');
    }
    return trimmed;
  }

  private toClientDto(
    row: Client,
    contactLogs?: Array<ContactLog & { author: User }>,
    occupancyRecords?: Array<OccupancyRecord & { property: Property }>,
    options: ClientDtoOptions = {},
  ): ClientDto {
    const dto: ClientDto = {
      id: row.id,
      name: row.name,
      type: isClientType(row.type) ? row.type : 'individual',
      email: row.email,
      phone: row.phone,
      status: isClientStatus(row.status) ? row.status : 'Lead',
      address: row.address,
      city: row.city,
      country: row.country,
      companyName: row.companyName,
      jobTitle: row.jobTitle,
      website: row.website,
      assignedManagerUserId: row.assignedManagerUserId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
    if (!options.omitNotes) {
      dto.notes = row.notes;
    }
    if (contactLogs) {
      dto.contactLogs = contactLogs.map((log) => this.toContactLogDto(log));
    }
    if (occupancyRecords) {
      dto.occupancyRecords = occupancyRecords.map((r) =>
        this.toClientOccupancyDto(r),
      );
    }
    return dto;
  }

  private toContactLogDto(row: ContactLog & { author: User }): ContactLogDto {
    return {
      id: row.id,
      clientId: row.clientId,
      type: isContactLogType(row.type) ? row.type : 'call',
      notes: row.notes,
      createdBy: row.createdBy,
      createdByName: row.author.displayName,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toClientOccupancyDto(
    row: OccupancyRecord & { property: Property },
  ): ClientOccupancyDto {
    const status: PropertyStatus = isPropertyStatus(row.property.status)
      ? row.property.status
      : 'Available';
    return {
      id: row.id,
      propertyId: row.propertyId,
      propertyName: row.property.name,
      propertyStatus: status,
      propertyAddress: row.property.address,
      startDate: this.formatDateOnly(row.startDate),
      endDate: row.endDate ? this.formatDateOnly(row.endDate) : null,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private formatDateOnly(value: Date): string {
    return value.toISOString().slice(0, 10);
  }
}
