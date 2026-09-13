import type { PermissionCode, RoleCode, RoleDto } from '@opsflow/shared';
import { ROLE_CODES } from '@opsflow/shared';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const MODULES = [
  { key: 'properties', label: 'Properties' },
  { key: 'documents', label: 'Documents' },
  { key: 'clients', label: 'Clients' },
  { key: 'workflows', label: 'Workflows' },
] as const;

type ModuleKey = (typeof MODULES)[number]['key'];

const ROLE_LABELS: Record<RoleCode, string> = {
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
  client: 'Client',
};

type AccessLevel = 'Full' | 'Edit only' | 'View only' | 'None';

/** Summarize role permissions into Figma-style module cells (DS-USER-LIST). */
function levelForModule(
  permissions: readonly PermissionCode[],
  module: ModuleKey,
): AccessLevel {
  const set = new Set<string>(permissions);

  if (module === 'properties') {
    if (set.has('properties:delete')) return 'Full';
    if (set.has('properties:write')) return 'Edit only';
    if (set.has('properties:read')) return 'View only';
    return 'None';
  }

  if (module === 'documents') {
    if (set.has('documents:write')) return 'Full';
    if (set.has('documents:read')) return 'View only';
    return 'None';
  }

  if (module === 'clients') {
    if (set.has('clients:write') && set.has('users:write')) return 'Full';
    if (set.has('clients:write')) return 'Edit only';
    if (set.has('clients:read')) return 'View only';
    return 'None';
  }

  // workflows — Figma: Admin ✓, Manager View only, Staff None
  if (set.has('workflows:templates:write')) return 'Full';
  if (set.has('workflows:read')) return 'View only';
  return 'None';
}

type Props = {
  roles: RoleDto[];
};

export function PermissionMatrixGrid({ roles }: Props) {
  const byCode = new Map(roles.map((r) => [r.code, r]));

  return (
    <DataTableShell>
      <table className={dataTableClassName}>
        <thead>
          <tr>
            <th className={dataTableHeadClassName}>Module</th>
            {ROLE_CODES.map((code) => (
              <th key={code} className={`${dataTableHeadClassName} text-center`}>
                {ROLE_LABELS[code]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MODULES.map((mod) => (
            <tr key={mod.key} className="hover:bg-opsflow-page-bg/80">
              <td className={`${dataTableCellClassName} font-medium`}>
                {mod.label}
              </td>
              {ROLE_CODES.map((role) => {
                const perms = byCode.get(role)?.permissions ?? [];
                const level = levelForModule(perms, mod.key);
                return (
                  <td
                    key={role}
                    className={`${dataTableCellClassName} text-center text-opsflow-text-secondary`}
                  >
                    {level === 'Full' ? (
                      <span
                        className="text-lg font-semibold text-opsflow-sidebar-accent"
                        aria-label="Full access"
                      >
                        ✓
                      </span>
                    ) : (
                      level
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}
