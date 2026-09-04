import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Readable } from 'node:stream';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { FILE_MAX_BYTES } from '@opsflow/shared';
import { DocumentsService } from './documents.service';
import type { UploadedFileInput } from '../foundation/files/files.service';

const USER = '22222222-2222-4222-8222-222222222222';
const FILE_ID = '33333333-3333-4333-8333-333333333333';
const FILE_ID_2 = '33333333-3333-4333-8333-333333333334';
const DOC_ID = '44444444-4444-4444-8444-444444444444';
const VER_ID = '55555555-5555-4555-8555-555555555555';
const VER_ID_2 = '55555555-5555-4555-8555-555555555556';
const LINK_ID = '66666666-6666-4666-8666-666666666666';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as { error?: { code?: string; message?: string } };
  return body.error ?? {};
}

function sampleFile(overrides: Partial<UploadedFileInput> = {}): UploadedFileInput {
  const buffer = Buffer.from('hello');
  return {
    originalname: 'lease.pdf',
    mimetype: 'application/pdf',
    size: buffer.length,
    buffer,
    ...overrides,
  };
}

type DocRow = {
  id: string;
  title: string;
  category: string;
  fileObjectId: string;
  version: number;
  linkedEntityType: string | null;
  linkedEntityId: string | null;
  uploadedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

function matchesWhere(
  d: DocRow,
  where: {
    category?: string;
    linkedEntityType?: string;
    linkedEntityId?: string;
    OR?: Array<
      | { title: { contains: string; mode: 'insensitive' } }
      | { category: { contains: string; mode: 'insensitive' } }
    >;
  },
): boolean {
  if (where.category && d.category !== where.category) return false;
  if (
    where.linkedEntityType &&
    d.linkedEntityType !== where.linkedEntityType
  ) {
    return false;
  }
  if (where.linkedEntityId && d.linkedEntityId !== where.linkedEntityId) {
    return false;
  }
  if (!where.OR) return true;
  return where.OR.some((clause) => {
    if ('title' in clause) {
      return d.title
        .toLowerCase()
        .includes(clause.title.contains.toLowerCase());
    }
    return d.category
      .toLowerCase()
      .includes(clause.category.contains.toLowerCase());
  });
}

const UPLOADER = { displayName: 'Dev Admin' };

function fileMeta(id: string) {
  return {
    sizeBytes: BigInt(5),
    contentType: 'application/pdf',
    originalFilename: `file-${id}.pdf`,
  };
}

function withUploader(row: DocRow) {
  return { ...row, uploader: UPLOADER };
}

function withVersionMeta(row: {
  id: string;
  documentId: string;
  fileObjectId: string;
  versionNumber: number;
  uploadedBy: string;
  createdAt: Date;
}) {
  return {
    ...row,
    uploader: UPLOADER,
    fileObject: fileMeta(row.fileObjectId),
  };
}

function createService() {
  const documents: DocRow[] = [];
  const versions: {
    id: string;
    documentId: string;
    fileObjectId: string;
    versionNumber: number;
    uploadedBy: string;
    createdAt: Date;
  }[] = [];
  const fileIds = [FILE_ID, FILE_ID_2];
  const versionIds = [VER_ID, VER_ID_2];
  let fileSeq = 0;
  let versionSeq = 0;
  let docSeq = 0;

  const filesService = {
    upload: async (
      _actorUserId: string,
      file: UploadedFileInput | undefined,
    ) => {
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
      const id = fileIds[fileSeq] ?? `file-${fileSeq}`;
      fileSeq += 1;
      return { id };
    },
    getContent: async (id: string) => ({
      dto: {
        id,
        originalFilename: `file-${id}.pdf`,
      },
      body: Readable.from(Buffer.from(`content-${id}`)),
      contentType: 'application/pdf',
      contentLength: `content-${id}`.length,
    }),
  };

  const prisma = {
    $transaction: async <T>(fn: (tx: typeof prisma) => Promise<T>) => fn(prisma),
    document: {
      create: async ({ data }: { data: Omit<DocRow, 'id' | 'createdAt' | 'updatedAt'> }) => {
        docSeq += 1;
        const row: DocRow = {
          ...data,
          id:
            docSeq === 1
              ? DOC_ID
              : `44444444-4444-4444-8444-44444444444${docSeq}`,
          createdAt: new Date('2026-08-13T12:00:00.000Z'),
          updatedAt: new Date('2026-08-13T12:00:00.000Z'),
        };
        documents.push(row);
        return row;
      },
      count: async ({
        where,
      }: {
        where: Parameters<typeof matchesWhere>[1];
      }) => {
        return documents.filter((d) => matchesWhere(d, where)).length;
      },
      findMany: async ({
        where,
      }: {
        where: Parameters<typeof matchesWhere>[1];
      }) => {
        return documents
          .filter((d) => matchesWhere(d, where))
          .map(withUploader);
      },
      findUnique: async ({
        where,
        include,
      }: {
        where: { id: string };
        include?: { versions?: unknown; uploader?: unknown };
      }) => {
        const row = documents.find((d) => d.id === where.id);
        if (!row) return null;
        if (include?.versions) {
          return {
            ...withUploader(row),
            versions: versions
              .filter((v) => v.documentId === row.id)
              .sort((a, b) => b.versionNumber - a.versionNumber)
              .map(withVersionMeta),
          };
        }
        return include?.uploader ? withUploader(row) : row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Pick<DocRow, 'version' | 'fileObjectId'>>;
      }) => {
        const row = documents.find((d) => d.id === where.id);
        if (!row) {
          throw new Error('Document not found');
        }
        if (data.version !== undefined) row.version = data.version;
        if (data.fileObjectId !== undefined) row.fileObjectId = data.fileObjectId;
        row.updatedAt = new Date('2026-08-13T13:00:00.000Z');
        return row;
      },
    },
    documentVersion: {
      create: async ({
        data,
      }: {
        data: {
          documentId: string;
          fileObjectId: string;
          versionNumber: number;
          uploadedBy: string;
        };
      }) => {
        const row = {
          ...data,
          id: versionIds[versionSeq] ?? `ver-${versionSeq}`,
          createdAt: new Date(
            versionSeq === 0
              ? '2026-08-13T12:00:00.000Z'
              : '2026-08-13T13:00:00.000Z',
          ),
        };
        versionSeq += 1;
        versions.push(row);
        return row;
      },
      findMany: async ({
        where,
        orderBy,
      }: {
        where: { documentId: string };
        orderBy?: { versionNumber: 'asc' | 'desc' };
      }) => {
        const rows = versions.filter((v) => v.documentId === where.documentId);
        rows.sort((a, b) =>
          orderBy?.versionNumber === 'asc'
            ? a.versionNumber - b.versionNumber
            : b.versionNumber - a.versionNumber,
        );
        return rows.map(withVersionMeta);
      },
      findUnique: async ({
        where,
      }: {
        where: {
          documentId_versionNumber: {
            documentId: string;
            versionNumber: number;
          };
        };
      }) => {
        const key = where.documentId_versionNumber;
        return (
          versions.find(
            (v) =>
              v.documentId === key.documentId &&
              v.versionNumber === key.versionNumber,
          ) ?? null
        );
      },
    },
  };

  const service = new DocumentsService(
    prisma as unknown as ConstructorParameters<typeof DocumentsService>[0],
    filesService as unknown as ConstructorParameters<typeof DocumentsService>[1],
  );
  return { service, documents, versions };
}

describe('DocumentsService', () => {
  it('creates a document at version 1 with a matching version row', async () => {
    const { service, versions } = createService();
    const dto = await service.create(USER, {
      title: '  Lease — Meskel Tower  ',
      category: 'contract',
      file: sampleFile(),
    });
    assert.equal(dto.version, 1);
    assert.equal(dto.title, 'Lease — Meskel Tower');
    assert.equal(dto.fileObjectId, FILE_ID);
    assert.equal(dto.fileUrl, `/api/v1/documents/${dto.id}/download`);
    assert.equal(dto.uploadedByName, 'Dev Admin');
    assert.equal(dto.linkedEntityType, null);
    assert.equal(dto.linkedEntityId, null);
    assert.equal(versions.length, 1);
    assert.equal(versions[0]?.versionNumber, 1);
    assert.ok(dto.versions);
    assert.equal(dto.versions?.[0]?.versionNumber, 1);
    assert.equal(dto.versions?.[0]?.uploadedByName, 'Dev Admin');
    assert.equal(dto.versions?.[0]?.sizeBytes, 5);
  });

  it('lists documents and filters by category', async () => {
    const { service } = createService();
    await service.create(USER, {
      title: 'A',
      category: 'contract',
      file: sampleFile(),
    });
    const all = await service.list(1, 20, {});
    assert.equal(all.meta.total, 1);
    const filtered = await service.list(1, 20, { category: 'invoice' });
    assert.equal(filtered.meta.total, 0);
    const match = await service.list(1, 20, { category: 'contract' });
    assert.equal(match.data[0]?.title, 'A');
    assert.equal(match.data[0]?.versions, undefined);
  });

  it('searches by partial case-insensitive title or category', async () => {
    const { service } = createService();
    await service.create(USER, {
      title: 'Annual Lease Report',
      category: 'contract',
      file: sampleFile(),
    });
    await service.create(USER, {
      title: 'Staff Handbook',
      category: 'HR-policy',
      file: sampleFile(),
    });

    const byTitle = await service.list(1, 20, { q: 'LEASE' });
    assert.equal(byTitle.meta.total, 1);
    assert.equal(byTitle.data[0]?.title, 'Annual Lease Report');

    const byCategory = await service.list(1, 20, { q: 'hr-' });
    assert.equal(byCategory.meta.total, 1);
    assert.equal(byCategory.data[0]?.title, 'Staff Handbook');

    const combined = await service.list(1, 20, {
      q: 'lease',
      category: 'contract',
    });
    assert.equal(combined.meta.total, 1);
    assert.equal(combined.data[0]?.title, 'Annual Lease Report');

    const none = await service.list(1, 20, { q: 'missing-term' });
    assert.equal(none.meta.total, 0);
  });

  it('returns a document with version history', async () => {
    const { service } = createService();
    const created = await service.create(USER, {
      title: 'A',
      category: 'contract',
      file: sampleFile(),
    });
    const detail = await service.getById(created.id);
    assert.equal(detail.versions?.length, 1);
    assert.equal(detail.versions?.[0]?.versionNumber, 1);
  });

  it('returns DOCUMENT_NOT_FOUND for an unknown document', async () => {
    const { service } = createService();
    await assert.rejects(
      () => service.getById('00000000-0000-4000-8000-000000000099'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'DOCUMENT_NOT_FOUND');
        return true;
      },
    );
  });

  it('rejects invalid linkedEntityType', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(USER, {
          title: 'A',
          category: 'contract',
          linkedEntityType: 'Foo',
          linkedEntityId: LINK_ID,
          file: sampleFile(),
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
    await assert.rejects(
      () =>
        service.create(USER, {
          title: 'A',
          category: 'contract',
          linkedEntityType: 'Document',
          linkedEntityId: LINK_ID,
          file: sampleFile(),
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('stores a Property link and filters the list by that pair', async () => {
    const { service } = createService();
    const linked = await service.create(USER, {
      title: 'Lease',
      category: 'contract',
      linkedEntityType: 'Property',
      linkedEntityId: LINK_ID,
      file: sampleFile(),
    });
    assert.equal(linked.linkedEntityType, 'Property');
    assert.equal(linked.linkedEntityId, LINK_ID);

    await service.create(USER, {
      title: 'Unlinked',
      category: 'contract',
      file: sampleFile(),
    });

    const filtered = await service.list(1, 20, {
      linkedEntityType: 'Property',
      linkedEntityId: LINK_ID,
    });
    assert.equal(filtered.meta.total, 1);
    assert.equal(filtered.data[0]?.title, 'Lease');

    const other = await service.list(1, 20, {
      linkedEntityType: 'Property',
      linkedEntityId: '77777777-7777-4777-8777-777777777777',
    });
    assert.equal(other.meta.total, 0);
  });

  it('rejects a link type without an id', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(USER, {
          title: 'A',
          category: 'contract',
          linkedEntityType: 'Property',
          file: sampleFile(),
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('rejects missing file, missing title, and oversize upload', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(USER, {
          title: 'A',
          category: 'contract',
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
    await assert.rejects(
      () =>
        service.create(USER, {
          title: '   ',
          category: 'contract',
          file: sampleFile(),
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
    await assert.rejects(
      () =>
        service.create(USER, {
          title: 'A',
          category: 'contract',
          file: sampleFile({ size: FILE_MAX_BYTES + 1 }),
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('adds a new version without deleting the previous one', async () => {
    const { service, versions } = createService();
    const created = await service.create(USER, {
      title: 'A',
      category: 'contract',
      file: sampleFile(),
    });
    const firstFileId = created.fileObjectId;
    const updated = await service.addVersion(USER, created.id, sampleFile());
    assert.equal(updated.version, 2);
    assert.equal(updated.fileObjectId, FILE_ID_2);
    assert.equal(updated.versions?.length, 2);
    assert.equal(updated.versions?.[0]?.versionNumber, 2);
    assert.equal(updated.versions?.[0]?.fileObjectId, FILE_ID_2);
    assert.equal(updated.versions?.[1]?.versionNumber, 1);
    assert.equal(updated.versions?.[1]?.fileObjectId, firstFileId);
    assert.equal(versions.length, 2);
    assert.equal(versions[0]?.fileObjectId, firstFileId);
    assert.equal(versions[1]?.fileObjectId, FILE_ID_2);

    const detail = await service.getById(created.id);
    assert.equal(detail.version, 2);
    assert.equal(detail.versions?.length, 2);
    assert.equal(detail.versions?.[0]?.versionNumber, 2);
    assert.equal(detail.versions?.[1]?.versionNumber, 1);

    // Both versions remain downloadable (versioning + download contract).
    const current = await service.getDownload(created.id);
    assert.equal(current.filename, `file-${FILE_ID_2}.pdf`);
    const prior = await service.getDownload(created.id, 1);
    assert.equal(prior.filename, `file-${firstFileId}.pdf`);
  });

  it('returns DOCUMENT_NOT_FOUND when versioning an unknown document', async () => {
    const { service } = createService();
    await assert.rejects(
      () => service.addVersion(USER, DOC_ID, sampleFile()),
      (err: unknown) => {
        assert.ok(err instanceof NotFoundException);
        assert.equal(errorPayload(err).code, 'DOCUMENT_NOT_FOUND');
        return true;
      },
    );
  });

  it('rejects missing and oversize files on version upload', async () => {
    const { service } = createService();
    await service.create(USER, {
      title: 'A',
      category: 'contract',
      file: sampleFile(),
    });
    await assert.rejects(
      () => service.addVersion(USER, DOC_ID),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
    await assert.rejects(
      () =>
        service.addVersion(USER,
          DOC_ID,
          sampleFile({ size: FILE_MAX_BYTES + 1 }),
        ),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('downloads the current and historical file content', async () => {
    const { service } = createService();
    const created = await service.create(USER, {
      title: 'A',
      category: 'contract',
      file: sampleFile(),
    });
    await service.addVersion(USER, created.id, sampleFile());
    const current = await service.getDownload(created.id);
    assert.equal(current.filename, `file-${FILE_ID_2}.pdf`);
    const v1 = await service.getDownload(created.id, 1);
    assert.equal(v1.filename, `file-${FILE_ID}.pdf`);
    await assert.rejects(
      () => service.getDownload(DOC_ID, 9),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'DOCUMENT_NOT_FOUND');
        return true;
      },
    );
  });
});
