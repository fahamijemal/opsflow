import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  const service = new PermissionsService();

  it('loads admin grants from the permission matrix, not the database', () => {
    const granted = service.getPermissionsForRole('admin');
    assert.ok(granted.includes('users:write'));
    assert.ok(granted.includes('documents:write'));
  });

  it('does not grant users:write or documents:write to staff', () => {
    const granted = service.getPermissionsForRole('staff');
    assert.ok(granted.includes('documents:read'));
    assert.ok(!granted.includes('users:write'));
    assert.ok(!granted.includes('documents:write'));
  });

  it('returns an empty set for unknown or unassigned roles', () => {
    assert.deepEqual(service.getPermissionsForRole(null), []);
    assert.deepEqual(service.getPermissionsForRole('tenant_admin'), []);
    assert.deepEqual(service.getPermissionsForRole(''), []);
  });

  it('resolves the lowest role that grants a permission', () => {
    assert.equal(service.requiredRoleFor(['users:write']), 'admin');
    assert.equal(service.requiredRoleFor(['documents:write']), 'manager');
    assert.equal(service.requiredRoleFor(['documents:read']), 'staff');
  });
});
