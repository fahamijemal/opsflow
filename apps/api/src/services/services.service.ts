import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { RequestUser } from '../foundation/auth/current-user.decorator';
import type { ServiceDto, ServiceStatus } from '@opsflow/shared';
import { isServiceCategory, isServiceStatus } from '@opsflow/shared';
import type { Service } from '@prisma/client';

export type CreateServiceInput = {
  name: string;
  description?: string | null;
  category: string;
  status?: string;
  defaultWorkflowTemplateId?: string | null;
  estimatedDurationDays?: number | null;
};

export type UpdateServiceInput = {
  name?: string;
  description?: string | null;
  category?: string;
  status?: string;
  defaultWorkflowTemplateId?: string | null;
  estimatedDurationDays?: number | null;
};

export type ListServicesFilters = {
  q?: string;
  status?: string;
};

function validationError(message: string): never {
  throw new BadRequestException({
    error: {
      code: 'VALIDATION_ERROR',
      message,
    },
  });
}

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async listServices(
    actor: RequestUser,
    filters: ListServicesFilters = {},
  ): Promise<{ data: ServiceDto[] }> {
    const isClient = actor.roleCode === null || actor.roleCode === 'client';
    const where: any = {};

    if (isClient) {
      where.status = 'Published';
    } else if (filters.status) {
      const status = filters.status.trim();
      if (!isServiceStatus(status)) {
        validationError('Invalid status');
      }
      where.status = status;
    }

    if (filters.q?.trim()) {
      where.name = { contains: filters.q.trim(), mode: 'insensitive' };
    }

    const rows = await this.prisma.service.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    return { data: rows.map((r) => this.toServiceDto(r)) };
  }

  async getService(id: string, actor: RequestUser): Promise<ServiceDto> {
    const row = await this.prisma.service.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException({
        error: { code: 'SERVICE_NOT_FOUND', message: 'Service not found' },
      });
    }

    const isClient = actor.roleCode === null || actor.roleCode === 'client';
    if (isClient && row.status !== 'Published') {
      throw new NotFoundException({
        error: { code: 'SERVICE_NOT_FOUND', message: 'Service not found' },
      });
    }

    return this.toServiceDto(row);
  }

  async createService(input: CreateServiceInput): Promise<ServiceDto> {
    const name = input.name?.trim();
    if (!name || name.length > 200) {
      validationError('name is required and must be at most 200 characters');
    }

    const category = input.category?.trim();
    if (!isServiceCategory(category)) {
      validationError('category is invalid');
    }

    let status: ServiceStatus = 'Draft';
    if (input.status !== undefined) {
      if (!isServiceStatus(input.status)) {
        validationError('status is invalid');
      }
      status = input.status;
    }

    let defaultWorkflowTemplateId: string | null = null;
    if (input.defaultWorkflowTemplateId) {
      const tpl = await this.prisma.workflowTemplate.findUnique({
        where: { id: input.defaultWorkflowTemplateId },
      });
      if (!tpl) {
        validationError('defaultWorkflowTemplateId does not exist');
      }
      defaultWorkflowTemplateId = input.defaultWorkflowTemplateId;
    }

    const row = await this.prisma.service.create({
      data: {
        name,
        description: input.description ?? null,
        category,
        status,
        defaultWorkflowTemplateId,
        estimatedDurationDays: input.estimatedDurationDays ?? null,
      },
    });

    return this.toServiceDto(row);
  }

  async patchService(id: string, input: UpdateServiceInput): Promise<ServiceDto> {
    const existing = await this.prisma.service.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        error: { code: 'SERVICE_NOT_FOUND', message: 'Service not found' },
      });
    }

    const data: any = {};
    if (input.name !== undefined) {
      const name = input.name?.trim();
      if (!name || name.length > 200) {
        validationError('name is required and must be at most 200 characters');
      }
      data.name = name;
    }
    if (input.description !== undefined) {
      data.description = input.description;
    }
    if (input.category !== undefined) {
      if (!isServiceCategory(input.category)) {
        validationError('category is invalid');
      }
      data.category = input.category;
    }
    if (input.status !== undefined) {
      if (!isServiceStatus(input.status)) {
        validationError('status is invalid');
      }
      data.status = input.status;
    }
    if (input.defaultWorkflowTemplateId !== undefined) {
      if (input.defaultWorkflowTemplateId) {
        const tpl = await this.prisma.workflowTemplate.findUnique({
          where: { id: input.defaultWorkflowTemplateId },
        });
        if (!tpl) {
          validationError('defaultWorkflowTemplateId does not exist');
        }
        data.defaultWorkflowTemplateId = input.defaultWorkflowTemplateId;
      } else {
        data.defaultWorkflowTemplateId = null;
      }
    }
    if (input.estimatedDurationDays !== undefined) {
      data.estimatedDurationDays = input.estimatedDurationDays;
    }

    if (Object.keys(data).length === 0) {
      validationError('at least one field is required');
    }

    const row = await this.prisma.service.update({ where: { id }, data });
    return this.toServiceDto(row);
  }

  private toServiceDto(row: Service): ServiceDto {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      status: isServiceStatus(row.status) ? row.status : 'Draft',
      defaultWorkflowTemplateId: row.defaultWorkflowTemplateId,
      estimatedDurationDays: row.estimatedDurationDays,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
