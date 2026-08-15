# Feature: Client list sort (TanStack Table)

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | implemented |
| Spec ID | customer-002 |
| Priority | Must (SRS v1.0 §4.2) |

## Goal

Users with `clients:read` can sort the client directory by column (name, email, type, status, created/updated) and optionally filter by status, without a full page reload. Builds on customer-001 `q` search.

## Out of scope

- Contact log — customer-003
- Cross-module detail aggregation — customer-004

## Actors & permissions

Same as customer-001 (`clients:read`). No new codes.

## Data

No schema changes.

## API / UI contract

### `GET /api/v1/clients` (extends)

| Param | Behavior |
|-------|----------|
| `q` | unchanged |
| `status` | exact `ClientStatus`; invalid → `VALIDATION_ERROR` |
| `sort` | `createdAt` (default) \| `name` \| `email` \| `type` \| `status` \| `updatedAt` |
| `order` | `desc` (default) \| `asc` |

### UI

- Route: `/clients`
- **Design:** [design-system.md `DS-CLIENT-LIST`](../../00-product/design-system.md#ds-client-list)
- PageHeader: title “Clients”, subtitle, gold “Add client”
- Filters: search, Status select, Type select
- TanStack Table columns: Name (with `AvatarInitials`), Type, Email, Phone, Status
- Column header sort on Name, Email, Type, Status
- Pagination: “Showing X to Y of Z entries”
- Query key includes sort/order/status

## Acceptance criteria

1. `sort`/`order` change list order; unknown sort → `VALIDATION_ERROR`.
2. `status` filter returns only matching clients.
3. Web column sort and filters refetch via TanStack Query without full reload.

## Dependencies

- customer-001
