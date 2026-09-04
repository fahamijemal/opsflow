import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import type { DocumentVersionDto } from '@opsflow/shared';
import { DocumentVersionsTable } from './document-versions';

const versions: DocumentVersionDto[] = [
  {
    id: '55555555-5555-4555-8555-555555555556',
    fileObjectId: '33333333-3333-4333-8333-333333333334',
    fileUrl:
      '/api/v1/documents/44444444-4444-4444-8444-444444444444/download?versionNumber=2',
    versionNumber: 2,
    uploadedBy: '22222222-2222-4222-8222-222222222222',
    uploadedByName: 'Dev Admin',
    sizeBytes: 3200,
    contentType: 'application/pdf',
    originalFilename: 'lease-v2.pdf',
    createdAt: '2026-08-13T13:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    fileObjectId: '33333333-3333-4333-8333-333333333333',
    fileUrl:
      '/api/v1/documents/44444444-4444-4444-8444-444444444444/download?versionNumber=1',
    versionNumber: 1,
    uploadedBy: '22222222-2222-4222-8222-222222222222',
    uploadedByName: 'Dev Admin',
    sizeBytes: 3000,
    contentType: 'application/pdf',
    originalFilename: 'lease-v1.pdf',
    createdAt: '2026-08-13T12:00:00.000Z',
  },
];

describe('DocumentVersionsTable', () => {
  it('renders both versions without crashing', () => {
    const html = renderToString(
      createElement(DocumentVersionsTable, {
        rows: versions,
        currentVersion: 2,
      }),
    );
    assert.match(html, /Version 2\.0/);
    assert.match(html, /Version 1\.0/);
    assert.match(html, /CURRENT/);
    assert.match(html, /lease-v2\.pdf/);
  });
});
