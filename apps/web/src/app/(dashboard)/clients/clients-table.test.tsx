import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import type { ClientDto } from '@opsflow/shared';
import { ClientsTable } from './clients-table';

const row: ClientDto = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Sarah Chen',
  type: 'individual',
  email: 'sarah@example.com',
  phone: '+251911000000',
  status: 'Active',
  address: null,
  city: null,
  country: null,
  companyName: null,
  jobTitle: null,
  website: null,
  assignedManagerUserId: null,
  createdAt: '2026-08-13T12:00:00.000Z',
  updatedAt: '2026-08-13T12:00:00.000Z',
};

describe('ClientsTable', () => {
  it('renders seed rows without crashing', () => {
    const html = renderToString(
      createElement(ClientsTable, {
        rows: [row],
        canWrite: false,
        sort: 'name',
        order: 'asc',
        onSort: () => {},
        onEdit: () => {},
      }),
    );
    assert.match(html, /Sarah Chen/);
    assert.match(html, /Active/);
  });
});
