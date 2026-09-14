import type { RoleCode } from '@opsflow/shared';

/** Post-login / root home for the signed-in role (customer-006). */
export function homePathForRole(
  roleCode: RoleCode | string | null | undefined,
): string {
  return roleCode === 'client' ? '/portal' : '/dashboard';
}

const ROLE_COOKIE = 'opsflow_role';

/** Cookie readable by middleware for client ↔ staff route partitioning. */
export function setRoleHint(roleCode: string | null | undefined): void {
  if (typeof document === 'undefined') return;
  const value = roleCode?.trim() || '';
  if (!value) {
    document.cookie = `${ROLE_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
    return;
  }
  document.cookie = `${ROLE_COOKIE}=${encodeURIComponent(value)}; path=/; SameSite=Lax`;
}

export function clearRoleHint(): void {
  setRoleHint(null);
}

export { ROLE_COOKIE };
