import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import type {
  FileObjectDto,
  PaginatedMeta,
  StorageBackend,
} from '@opsflow/shared';
import { FILE_MAX_BYTES } from '@opsflow/shared';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { FILE_STORAGE, type FileStorage } from './storage/file-storage';

export type UploadedFileInput = {
  originalname: string;
  mimetype?: string;
  size: number;
  buffer: Buffer;
};

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async upload(
    actorUserId: string,
    file: UploadedFileInput | undefined,
  ): Promise<FileObjectDto> {
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'file is required and must be non-empty',
        },
      });
    }
    if (file.size > FILE_MAX_BYTES) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: `file must be at most ${FILE_MAX_BYTES} bytes`,
        },
      });
    }

    const id = randomUUID();
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const storageKey = `files/${yyyy}/${mm}/${id}`;
    const originalFilename = file.originalname?.trim() || 'upload.bin';
    const contentType = file.mimetype?.trim() || 'application/octet-stream';
    const checksumSha256 = createHash('sha256')
      .update(file.buffer)
      .digest('hex');

    await this.storage.put({
      key: storageKey,
      body: file.buffer,
      contentType,
    });

    const row = await this.prisma.fileObject.create({
      data: {
        id,
        uploadedByUserId: actorUserId,
        originalFilename,
        contentType,
        sizeBytes: BigInt(file.size),
        storageBackend: this.storage.backend,
        storageKey,
        checksumSha256,
      },
    });

    await this.auditService.record({
      actorUserId,
      action: 'file.uploaded',
      resourceType: 'file',
      resourceId: row.id,
      metadata: {
        originalFilename,
        contentType,
        sizeBytes: file.size,
      },
    });

    return this.toDto(row);
  }

  async list(
    page: number,
    pageSize: number,
  ): Promise<{ data: FileObjectDto[]; meta: PaginatedMeta }> {
    const where = { deletedAt: null };
    const [total, rows] = await Promise.all([
      this.prisma.fileObject.count({ where }),
      this.prisma.fileObject.findMany({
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

  async getById(id: string): Promise<FileObjectDto> {
    const row = await this.findActive(id);
    return this.toDto(row);
  }

  async getContent(id: string) {
    const row = await this.findActive(id);
    const object = await this.storage.get(row.storageKey);
    return {
      dto: this.toDto(row),
      body: object.body,
      contentType: row.contentType,
      contentLength: Number(row.sizeBytes),
    };
  }

  async softDelete(
    actorUserId: string,
    id: string,
  ): Promise<FileObjectDto> {
    const existing = await this.findActive(id);
    const row = await this.prisma.fileObject.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await this.auditService.record({
      actorUserId,
      action: 'file.deleted',
      resourceType: 'file',
      resourceId: row.id,
      metadata: { originalFilename: row.originalFilename },
    });

    return this.toDto(row);
  }

  private async findActive(id: string) {
    const row = await this.prisma.fileObject.findFirst({
      where: { id, deletedAt: null },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'FILE_NOT_FOUND',
          message: 'File not found',
        },
      });
    }
    return row;
  }

  private toDto(row: {
    id: string;
    uploadedByUserId: string;
    originalFilename: string;
    contentType: string;
    sizeBytes: bigint;
    storageBackend: string;
    checksumSha256: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): FileObjectDto {
    return {
      id: row.id,
      uploadedByUserId: row.uploadedByUserId,
      originalFilename: row.originalFilename,
      contentType: row.contentType,
      sizeBytes: Number(row.sizeBytes),
      storageBackend: row.storageBackend as StorageBackend,
      checksumSha256: row.checksumSha256,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
  }
}
