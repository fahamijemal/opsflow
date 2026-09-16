# Plan: Portal My Services

| Field | Value |
|-------|-------|
| Spec | ./service-005-portal-my-services.md |
| Status | approved |

## Approach

Portal page `/portal/my-services` (`DS-MY-SERVICES`) lists client-scoped `GET /service-requests` rows: title, service name, status, progress %, current stage, slaState. Row → `/portal/service-requests/[id]`. Empty state CTA → `/portal/services`.

## Files / areas touched

- `apps/web` — `/portal/my-services/page.tsx` + portal nav link
- Reuse list DTO fields from service-003/004
- Optional API list field shaping if progress/sla missing on list
- Smoke tests / manual AC checklist

## Risks

- List endpoint must return progress/sla without N+1 — batch workflow reads if needed
- Empty state must not break when catalog route missing mid-rollout

## Cross-module impact

- service-003/004, customer-006 portal shell

## Test plan

- Only own requests appear
- Rows show required columns
- Empty state links to `/portal/services`
