# Module 01 — Property Management

**Module Owner:** Abdulgeni Abdulaziz  
**Status:** draft (SRS v1.0 §4.1)  
**API prefix:** `/api/v1/properties`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Manage the full lifecycle of institutional properties — registration, status tracking, maintenance, and occupancy.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Create, edit, archive property records (name, address, type, size, status) |
| Must | Track property status: Available, Occupied, Under Maintenance, Decommissioned |
| Must | Attach and manage maintenance requests per property, with status tracking (Open, In Progress, Resolved) |
| Should | Occupancy history log — who/what occupied the property and when |
| Must | Filterable, sortable property list using TanStack Table (filter by status, type, date added) |
| Should | Property detail page showing full history, linked documents, and linked clients |

## Data model (key entities)

- `Property` (id, name, address, type, size, status, createdAt, updatedAt)
- `MaintenanceRequest` (id, propertyId, description, status, priority, assignedTo, createdAt, resolvedAt)
- `OccupancyRecord` (id, propertyId, clientId, startDate, endDate, notes)

## Required API endpoints (NestJS, REST)

- `GET /properties` — paginated, filterable list
- `GET /properties/:id` — single property with relations
- `POST /properties` — create new property
- `PATCH /properties/:id` — update property
- `DELETE /properties/:id` — soft-delete (archive, not destroy)
- `POST /properties/:id/maintenance` — create maintenance request
- `PATCH /maintenance/:id` — update maintenance request status

## Access & permissions

| Role | Access |
|---|---|
| Admin | Full CRUD on all properties |
| Manager | Create/edit properties, cannot delete |
| Staff | Read-only access, can create maintenance requests only |

Enforced via Module 8 permission matrix — unauthorized actions return HTTP 403 with `FORBIDDEN_ROLE`.

## Acceptance criteria (testable)

- A user can create a property and see it appear in the filtered table without a full page reload.
- Marking a MaintenanceRequest as "Under Maintenance" sets the parent `Property.status` to "Under Maintenance"; resolving the last open MaintenanceRequest for a property reverts `Property.status` to its prior value.
- Property list supports filtering by status and searching by name with no full page reload.
- All actions respect the role permissions defined above; an unauthorized action returns HTTP 403 with error code `FORBIDDEN_ROLE`.

## Depends on

- Module 8 (User & Access) — RBAC
- Module 2 (Customer) — `clientId` on OccupancyRecord
- Module 3 (Document) — linked documents on detail page (Should)

## Frontend

- Route: `apps/web/app/(dashboard)/properties/`
- Design: [design-system.md §5.3](../00-product/design-system.md#53-module-1--property) — `DS-PROP-LIST`, `DS-PROP-DETAIL`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| property-001 | CRUD + archive property | implemented |
| property-002 | List/filter (TanStack Table) | implemented |
| property-003 | Maintenance requests + status sync | implemented |
| property-004 | Occupancy history | implemented |
| property-005 | Property detail + cross-module links | implemented |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Get **approved**
3. Add `-plan.md` and `-tasks.md`
4. Implement in Cursor with `@` on those files
5. Verify acceptance criteria
