# OpsFlow — API Conventions

**Status:** draft (SRS v1.0)  
**Base path:** `/api/v1`  
**Canonical:** [srs.md](./srs.md)

SRS module specs list paths without the version prefix (e.g. `GET /properties`). Implementation uses `/api/v1` prefix consistently.

## Format

- JSON request/response
- `Content-Type: application/json`
- Field names: `camelCase` in JSON; Prisma/DB may use either convention — pick one and document in the module spec

## Auth

- All endpoints require auth unless marked public (login only)
- JWT bearer token (Module 8 / NextAuth integration)
- Unauthorized → `401`; Forbidden → `403` with machine-readable error code (e.g. `FORBIDDEN_ROLE`)

## Errors

```json
{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Human-readable message",
    "details": {}
  }
}
```

Stable `code` strings required. Examples from SRS: `FORBIDDEN_ROLE`, `INVALID_TRANSITION`.

## Pagination (list endpoints)

Query: `page` (1-based), `pageSize` (default 20, max 100), optional `sort`, filters per endpoint.

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 0
  }
}
```

## Module route prefixes

| Module | SRS paths | Implementation prefix |
|--------|-----------|----------------------|
| 1 Property | `/properties`, `/maintenance/:id` | `/api/v1/properties`, `/api/v1/maintenance` |
| 2 Customer | `/clients` | `/api/v1/clients` |
| 3 Document | `/documents` | `/api/v1/documents` |
| 4 Workflow | `/workflows/templates`, `/workflows/instances` | `/api/v1/workflows` |
| 5 BI | `/analytics/*` | `/api/v1/analytics` |
| 6 Collaboration | `/comments`, `/notifications` | `/api/v1/comments`, `/api/v1/notifications` |
| 7 Executive | `/executive/*` | `/api/v1/executive` |
| 8 Access | `/users` | `/api/v1/users` |

Auth login: `POST /api/v1/auth/login` (or NextAuth route — document in Module 8 spec).

## WebSocket events (Module 6)

- `entity:comment:new`
- `presence:join`
- `presence:leave`

## Frontend Query keys

TanStack Query keys should mirror resources:

```ts
['properties', { page, pageSize, filters }]
['properties', propertyId]
['clients', clientId]
['documents', { linkedEntityType, linkedEntityId }]
['workflows', 'instances', instanceId]
['notifications', 'unread']
['executive', 'summary']
['users', userId]
```

## Do not

- Expose raw Prisma entities without a DTO
- Hardcode role checks — use `permission-matrix.json`
- Use different error envelopes per controller
- Invent endpoints not listed in module specs or feature specs
