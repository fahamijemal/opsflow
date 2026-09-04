import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import type { DocumentDto } from '@opsflow/shared';
import { DocumentsTable } from './documents-table';

const row: DocumentDto = {
  id: '44444444-4444-4444-8444-444444444444',
  title: 'Lease — Meskel Tower',
  category: 'Legal',
  fileUrl: '/api/v1/documents/44444444-4444-4444-8444-444444444444/download',
  fileObjectId: '33333333-3333-4333-8333-333333333333',
  version: 1,
  linkedEntityType: null,
  linkedEntityId: null,
  uploadedBy: '22222222-2222-4222-8222-222222222222',
  uploadedByName: 'Dev Admin',
  createdAt: '2026-08-13T12:00:00.000Z',
  updatedAt: '2026-08-13T12:00:00.000Z',
};

describe('DocumentsTable', () => {
  it('renders seed rows without crashing', () => {
    const html = renderToString(
      createElement(DocumentsTable, { rows: [row] }),
    );
    assert.match(html, /Lease — Meskel Tower/);
    assert.match(html, /Legal/);
    assert.match(html, /Dev Admin/);
    assert.match(html, /href="\/documents\/44444444-4444-4444-8444-444444444444"/);
  });

  it('renders an empty table body for no rows', () => {
    const html = renderToString(createElement(DocumentsTable, { rows: [] }));
    assert.match(html, /<table/);
    assert.doesNotMatch(html, /Lease/);
  });

  it('renders a linked entity when present', () => {
    const html = renderToString(
      createElement(DocumentsTable, {
        rows: [
          {
            ...row,
            linkedEntityType: 'Property',
            linkedEntityId: '66666666-6666-4666-8666-666666666666',
          },
        ],
        linkLabels: {
          'Property:66666666-6666-4666-8666-666666666666': 'Alpha Towers',
        },
      }),
    );
    assert.match(html, /Alpha Towers/);
    assert.match(html, /href="\/properties\/66666666-6666-4666-8666-666666666666"/);
  });
});
