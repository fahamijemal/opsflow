import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { PermissionsService } from '../foundation/auth/permissions.service';
import { CommentsService } from './comments.service';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROPERTY_ID = '33333333-3333-4333-8333-333333333333';
const COMMENT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as {
    error?: { code?: string; message?: string };
  };
  return body.error ?? {};
}

function createService() {
  const comments: Array<{
    id: string;
    linkedEntityType: string;
    linkedEntityId: string;
    authorId: string;
    body: string;
    createdAt: Date;
    author: { id: string; displayName: string };
  }> = [];
  const properties = new Map<string, { id: string }>();
  properties.set(PROPERTY_ID, { id: PROPERTY_ID });

  let emitted: Array<{
    entityType: string;
    entityId: string;
    comment: { id: string; body: string };
  }> = [];

  const prisma = {
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    comment: {
      count: async ({
        where,
      }: {
        where: { linkedEntityType: string; linkedEntityId: string };
      }) =>
        comments.filter(
          (c) =>
            c.linkedEntityType === where.linkedEntityType &&
            c.linkedEntityId === where.linkedEntityId,
        ).length,
      findMany: async ({
        where,
        skip,
        take,
      }: {
        where: { linkedEntityType: string; linkedEntityId: string };
        skip: number;
        take: number;
      }) =>
        comments
          .filter(
            (c) =>
              c.linkedEntityType === where.linkedEntityType &&
              c.linkedEntityId === where.linkedEntityId,
          )
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .slice(skip, skip + take),
      create: async ({
        data,
      }: {
        data: {
          linkedEntityType: string;
          linkedEntityId: string;
          authorId: string;
          body: string;
        };
      }) => {
        const row = {
          id: COMMENT_ID,
          ...data,
          createdAt: new Date('2026-08-14T12:00:00.000Z'),
          author: { id: USER_ID, displayName: 'Test User' },
        };
        comments.push(row);
        return row;
      },
    },
    property: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        properties.get(where.id) ?? null,
    },
    client: {
      findUnique: async () => null,
    },
    document: {
      findUnique: async () => null,
    },
    workflowInstance: {
      findUnique: async () => null,
    },
  };

  const realtime = {
    emitCommentNew: (
      entityType: string,
      entityId: string,
      comment: { id: string; body: string },
    ) => {
      emitted.push({ entityType, entityId, comment });
    },
  };

  return {
    service: new CommentsService(
      prisma as never,
      new PermissionsService(),
      realtime as never,
    ),
    comments,
    get emitted() {
      return emitted;
    },
    clearEmitted() {
      emitted = [];
    },
  };
}

describe('CommentsService', () => {
  it('lists comments for an entity', async () => {
    const { service } = createService();
    await service.create(
      { userId: USER_ID, roleCode: 'staff' },
      { entityType: 'Property', entityId: PROPERTY_ID, body: 'Hello' },
    );
    const list = await service.list(
      { roleCode: 'staff' },
      'Property',
      PROPERTY_ID,
      1,
      50,
    );
    assert.equal(list.meta.total, 1);
    assert.equal(list.data[0]?.body, 'Hello');
    assert.equal(list.data[0]?.authorName, 'Test User');
  });

  it('creates a comment and broadcasts via WebSocket', async () => {
    const { service, emitted } = createService();
    const dto = await service.create(
      { userId: USER_ID, roleCode: 'staff' },
      { entityType: 'Property', entityId: PROPERTY_ID, body: 'New note' },
    );
    assert.equal(dto.body, 'New note');
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]?.entityType, 'Property');
    assert.equal(emitted[0]?.entityId, PROPERTY_ID);
    assert.equal(emitted[0]?.comment.id, COMMENT_ID);
  });

  it('rejects invalid entityType', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.list(
          { roleCode: 'staff' },
          'Invalid',
          PROPERTY_ID,
          1,
          50,
        ),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('rejects missing entity', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(
          { userId: USER_ID, roleCode: 'staff' },
          {
            entityType: 'Property',
            entityId: '99999999-9999-4999-8999-999999999999',
            body: 'Hi',
          },
        ),
      (err: unknown) => err instanceof NotFoundException,
    );
  });

  it('forbids comment when missing entity view permission', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(
          { userId: USER_ID, roleCode: null },
          { entityType: 'Property', entityId: PROPERTY_ID, body: 'Hi' },
        ),
      (err: unknown) => err instanceof ForbiddenException,
    );
  });

  it('rejects empty body', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(
          { userId: USER_ID, roleCode: 'staff' },
          { entityType: 'Property', entityId: PROPERTY_ID, body: '   ' },
        ),
      (err: unknown) => err instanceof BadRequestException,
    );
  });
});
