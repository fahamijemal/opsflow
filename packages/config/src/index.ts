import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ROLE_CODES = ['admin', 'manager', 'staff'] as const;

export type MatrixRoleCode = (typeof ROLE_CODES)[number];

export type PermissionMatrix = {
  version: string;
  roles: Record<MatrixRoleCode, string[]>;
};

const ROLE_ORDER: MatrixRoleCode[] = ['staff', 'manager', 'admin'];

const ROLE_LABELS: Record<MatrixRoleCode, string> = {
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
};

function loadMatrix(): PermissionMatrix {
  const filePath = join(__dirname, '..', 'permission-matrix.json');
  const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as PermissionMatrix;
  if (!parsed?.version || !parsed.roles) {
    throw new Error('permission-matrix.json is missing version or roles');
  }
  return parsed;
}

let cached: PermissionMatrix | null = null;

export function getPermissionMatrix(): PermissionMatrix {
  if (!cached) {
    cached = loadMatrix();
  }
  return cached;
}

export function isMatrixRoleCode(value: string | null | undefined): value is MatrixRoleCode {
  return !!value && (ROLE_CODES as readonly string[]).includes(value);
}

export function getPermissionsForRole(
  roleCode: string | null | undefined,
): string[] {
  if (!isMatrixRoleCode(roleCode)) {
    return [];
  }
  return [...(getPermissionMatrix().roles[roleCode] ?? [])];
}

export function requiredRoleFor(permissions: string[]): MatrixRoleCode | null {
  if (permissions.length === 0) {
    return null;
  }
  for (const role of ROLE_ORDER) {
    const granted = getPermissionMatrix().roles[role] ?? [];
    if (permissions.every((p) => granted.includes(p))) {
      return role;
    }
  }
  return null;
}

export function listMatrixRoles(): {
  id: MatrixRoleCode;
  code: MatrixRoleCode;
  name: string;
  permissions: string[];
}[] {
  return ROLE_CODES.map((code) => ({
    id: code,
    code,
    name: ROLE_LABELS[code],
    permissions: getPermissionsForRole(code),
  }));
}
