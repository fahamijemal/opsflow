import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  LinkedEntityType,
  NotificationDto,
  NotificationType,
  PaginatedMeta,
} from '@opsflow/shared';
import { isLinkedEntityType } from '@opsflow/shared';
import type { Notification } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  message: string;
  linkedEntityType?: LinkedEntityType | null;
  linkedEntityId?: string | null;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ data: NotificationDto[]; meta: PaginatedMeta }> {
    const where = { userId };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      data: rows.map((r) => this.toDto(r)),
      meta: { page, pageSize, total },
    };
  }

  async markRead(id: string, userId: string): Promise<NotificationDto> {
    const row = await this.prisma.notification.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'NOTIFICATION_NOT_FOUND',
          message: 'Notification not found',
        },
      });
    }
    if (row.userId !== userId) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'Cannot update another user\'s notification',
        },
      });
    }
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    return this.toDto(updated);
  }

  async createMany(inputs: CreateNotificationInput[]): Promise<NotificationDto[]> {
    if (inputs.length === 0) return [];
    const created: NotificationDto[] = [];
    for (const input of inputs) {
      const row = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          message: input.message,
          linkedEntityType: input.linkedEntityType ?? null,
          linkedEntityId: input.linkedEntityId ?? null,
        },
      });
      created.push(this.toDto(row));
    }
    return created;
  }

  private toDto(row: Notification): NotificationDto {
    const type = row.type as NotificationType;
    return {
      id: row.id,
      userId: row.userId,
      type,
      message: row.message,
      isRead: row.isRead,
      linkedEntityType:
        row.linkedEntityType && isLinkedEntityType(row.linkedEntityType)
          ? row.linkedEntityType
          : null,
      linkedEntityId: row.linkedEntityId,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
