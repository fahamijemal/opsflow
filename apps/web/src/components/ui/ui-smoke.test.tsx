import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('renders known status labels', () => {
    const html = renderToString(createElement(StatusBadge, { status: 'Active' }));
    assert.match(html, /Active/);
  });

  it('renders unknown statuses with fallback styling', () => {
    const html = renderToString(
      createElement(StatusBadge, { status: 'Custom' }),
    );
    assert.match(html, /Custom/);
  });
});
