import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import type { PropertyDto } from '@opsflow/shared';
import { PropertiesTable } from './properties-table';

const row: PropertyDto = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha Towers',
  address: 'Addis Ababa',
  type: 'Commercial',
  size: 1200,
  status: 'Available',
  statusBeforeMaintenance: null,
  archivedAt: null,
  createdAt: '2026-08-13T12:00:00.000Z',
  updatedAt: '2026-08-13T12:00:00.000Z',
};

describe('PropertiesTable', () => {
  it('renders seed rows without crashing', () => {
    const html = renderToString(
      createElement(PropertiesTable, {
        rows: [row],
        canWrite: false,
        canDelete: false,
        sort: 'name',
        order: 'asc',
        onSort: () => {},
        onEdit: () => {},
        onArchive: () => {},
        archivingId: null,
      }),
    );
    assert.match(html, /Alpha Towers/);
    assert.match(html, /Available/);
  });
});
