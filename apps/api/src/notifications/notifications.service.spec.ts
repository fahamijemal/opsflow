import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const N_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function createService() {
  const rows: Array<{
    id: string;
    userId: string;
    type: string;
    message: string;
    isRead: boolean;
    linkedEntityType: string | null;
    linkedEntityId: string | null;
    createdAt: Date;
  }> = [];
  let seq = 0;
  const prisma = {
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    notification: {
      count: async ({ where }: { where: { userId: string } }) =>
        rows.filter((r) => r.userId === where.userId).length,
      findMany: async ({
        where,
        skip,
        take,
      }: {
        where: { userId: string };
        skip: number;
        take: number;
      }) =>
        rows
          .filter((r) => r.userId === where.userId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
      findUnique: async ({ where }: { where: { id: string } }) =>
        rows.find((r) => r.id === where.id) ?? null,
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          type: string;
          message: string;
          linkedEntityType: string | null;
          linkedEntityId: string | null;
        };
      }) => {
        seq += 1;
        const row = {
          id: seq === 1 ? N_ID : `cccccccc-cccc-4ccc-8ccc-ccccccccccc${seq}`,
          ...data,
          isRead: false,
          createdAt: new Date(`2026-08-${10 + seq}T12:00:00.000Z`),
        };
        rows.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { isRead: boolean };
      }) => {
        const row = rows.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return row;
      },
    },
  };
  return {
    service: new NotificationsService(prisma as never),
    rows,
  };
}

describe('NotificationsService', () => {
  it('lists only the current user notifications', async () => {
    const { service } = createService();
    await service.createMany([
      {
        userId: USER_A,
        type: 'workflow_stage_assignment',
        message: 'A1',
      },
      {
        userId: USER_B,
        type: 'workflow_stage_assignment',
        message: 'B1',
      },
    ]);
    const list = await service.listForUser(USER_A, 1, 20);
    assert.equal(list.meta.total, 1);
    assert.equal(list.data[0]?.message, 'A1');
  });

  it('marks own notification read and forbids others', async () => {
    const { service } = createService();
    const [n] = await service.createMany([
      {
        userId: USER_A,
        type: 'workflow_stage_assignment',
        message: 'Hi',
      },
    ]);
    assert.equal((await service.markRead(n!.id, USER_A)).isRead, true);
    await assert.rejects(
      () => service.markRead(n!.id, USER_B),
      (err: unknown) => err instanceof ForbiddenException,
    );
    await assert.rejects(
      () => service.markRead(USER_A, USER_A),
      (err: unknown) => err instanceof NotFoundException,
    );
  });
});
