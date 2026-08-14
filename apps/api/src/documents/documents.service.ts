import type { Readable } from 'node:stream';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DocumentDto,
  DocumentLinkEntityType,
  DocumentVersionDto,
  PaginatedMeta,
} from '@opsflow/shared';
import { API_PATHS, isDocumentLinkEntityType } from '@opsflow/shared';
import type { Document, DocumentVersion, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  FilesService,
  type UploadedFileInput,
} from '../foundation/files/files.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type CreateDocumentInput = {
  title?: string;
  category?: string;
  linkedEntityType?: string;
  linkedEntityId?: string;
  file?: UploadedFileInput;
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
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  async create(
    actorUserId: string,
    input: CreateDocumentInput,
  ): Promise<DocumentDto> {
    const title = input.title?.trim() ?? '';
    if (title.length < 1 || title.length > 200) {
      validationError('title is required (1–200 characters)');
    }
    const category = input.category?.trim() ?? '';
    if (category.length < 1 || category.length > 64) {
      validationError('category is required (1–64 characters)');
    }
    const link = this.parseOptionalLink(
      input.linkedEntityType,
      input.linkedEntityId,
    );

    const file = await this.filesService.upload(actorUserId, input.file);

    const created = await this.prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          title,
          category,
          fileObjectId: file.id,
          version: 1,
          linkedEntityType: link.linkedEntityType,
          linkedEntityId: link.linkedEntityId,
          uploadedBy: actorUserId,
        },
      });
      const version = await tx.documentVersion.create({
        data: {
          documentId: document.id,
          fileObjectId: file.id,
          versionNumber: 1,
          uploadedBy: actorUserId,
        },
      });
      return { document, version };
    });

    return this.toDto(created.document, [created.version]);
  }

  async addVersion(
    actorUserId: string,
    documentId: string,
    fileInput?: UploadedFileInput,
  ): Promise<DocumentDto> {
    const existing = await this.prisma.document.findUnique({
      where: { id: documentId },
    });
    if (!existing) {
      throw new NotFoundException({
        error: {
          code: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found',
        },
      });
    }

    const file = await this.filesService.upload(actorUserId, fileInput);

    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await tx.document.findUnique({
        where: { id: documentId },
      });
      if (!current) {
        throw new NotFoundException({
          error: {
            code: 'DOCUMENT_NOT_FOUND',
            message: 'Document not found',
          },
        });
      }
      const nextVersion = current.version + 1;
      await tx.documentVersion.create({
        data: {
          documentId: current.id,
          fileObjectId: file.id,
          versionNumber: nextVersion,
          uploadedBy: actorUserId,
        },
      });
      const document = await tx.document.update({
        where: { id: current.id },
        data: {
          version: nextVersion,
          fileObjectId: file.id,
        },
      });
      const versions = await tx.documentVersion.findMany({
        where: { documentId: current.id },
        orderBy: { versionNumber: 'desc' },
      });
      return { document, versions };
    });

    return this.toDto(updated.document, updated.versions);
  }

  async list(
    page: number,
    pageSize: number,
    filters: {
      category?: string;
      linkedEntityType?: string;
      linkedEntityId?: string;
      q?: string;
    },
  ): Promise<{ data: DocumentDto[]; meta: PaginatedMeta }> {
    const where = this.buildListWhere(filters);

    const [total, rows] = await Promise.all([
      this.prisma.document.count({ where }),
      this.prisma.document.findMany({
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

  async getById(id: string): Promise<DocumentDto> {
    const row = await this.prisma.document.findUnique({
      where: { id },
      include: {
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found',
        },
      });
    }
    const { versions, ...document } = row;
    return this.toDto(document, versions);
  }

  async getDownload(
    id: string,
    versionNumber?: number,
  ): Promise<{
    body: Readable;
    contentType: string;
    contentLength: number;
    filename: string;
  }> {
    const document = await this.prisma.document.findUnique({
      where: { id },
    });
    if (!document) {
      throw new NotFoundException({
        error: {
          code: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found',
        },
      });
    }

    let fileObjectId = document.fileObjectId;
    if (versionNumber !== undefined) {
      if (!Number.isInteger(versionNumber) || versionNumber < 1) {
        validationError('versionNumber must be a positive integer');
      }
      const version = await this.prisma.documentVersion.findUnique({
        where: {
          documentId_versionNumber: {
            documentId: id,
            versionNumber,
          },
        },
      });
      if (!version) {
        throw new NotFoundException({
          error: {
            code: 'DOCUMENT_NOT_FOUND',
            message: 'Document version not found',
          },
        });
      }
      fileObjectId = version.fileObjectId;
    }

    const content = await this.filesService.getContent(fileObjectId);
    return {
      body: content.body,
      contentType: content.contentType,
      contentLength: content.contentLength,
      filename: content.dto.originalFilename,
    };
  }

  private buildListWhere(filters: {
    category?: string;
    linkedEntityType?: string;
    linkedEntityId?: string;
    q?: string;
  }): Prisma.DocumentWhereInput {
    const where: Prisma.DocumentWhereInput = {};

    const category = filters.category?.trim();
    if (category) {
      where.category = category;
    }

    const link = this.parseOptionalLink(
      filters.linkedEntityType,
      filters.linkedEntityId,
      { allowPartial: false },
    );
    if (link.linkedEntityType) {
      where.linkedEntityType = link.linkedEntityType;
      where.linkedEntityId = link.linkedEntityId;
    }

    const q = filters.q?.trim();
    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  private parseOptionalLink(
    typeRaw?: string,
    idRaw?: string,
    opts: { allowPartial?: boolean } = {},
  ): {
    linkedEntityType: DocumentLinkEntityType | null;
    linkedEntityId: string | null;
  } {
    const type = typeRaw?.trim() || undefined;
    const id = idRaw?.trim() || undefined;
    if (!type && !id) {
      return { linkedEntityType: null, linkedEntityId: null };
    }
    if (!type || !id) {
      if (opts.allowPartial) {
        return { linkedEntityType: null, linkedEntityId: null };
      }
      validationError(
        'linkedEntityType and linkedEntityId must be provided together',
      );
    }
    if (!isDocumentLinkEntityType(type)) {
      validationError('linkedEntityType is not a valid entity type');
    }
    if (!UUID_RE.test(id)) {
      validationError('linkedEntityId must be a UUID');
    }
    return { linkedEntityType: type, linkedEntityId: id };
  }

  private toDto(
    row: Document,
    versions?: DocumentVersion[],
  ): DocumentDto {
    const dto: DocumentDto = {
      id: row.id,
      title: row.title,
      category: row.category,
      fileUrl: API_PATHS.documentDownload(row.id),
      fileObjectId: row.fileObjectId,
      version: row.version,
      linkedEntityType: row.linkedEntityType
        ? (row.linkedEntityType as DocumentLinkEntityType)
        : null,
      linkedEntityId: row.linkedEntityId,
      uploadedBy: row.uploadedBy,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
    if (versions) {
      dto.versions = versions.map((v) => this.toVersionDto(row.id, v));
    }
    return dto;
  }

  private toVersionDto(
    documentId: string,
    row: DocumentVersion,
  ): DocumentVersionDto {
    return {
      id: row.id,
      fileObjectId: row.fileObjectId,
      fileUrl: API_PATHS.documentDownload(documentId, row.versionNumber),
      versionNumber: row.versionNumber,
      uploadedBy: row.uploadedBy,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
