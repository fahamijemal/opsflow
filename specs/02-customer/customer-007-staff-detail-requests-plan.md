# Plan: Staff client detail — service requests & workflows

| Field | Value |
|-------|-------|
| Spec | ./customer-007-staff-detail-requests.md |
| Status | approved |

## Approach

On staff Client detail, fetch `GET /service-requests?clientId=:id` (newest-first) and render a **Service Requests** section: title, service name, status, progress %, slaState, links to `/service-requests/:id` and workflow when `workflowInstanceId` is set. Empty state when none. Supersedes customer-004 “workflow links out of scope.”

## Files / areas touched

- `apps/web` — `clients/[id]` detail section (`DS-CLIENT-DETAIL`)
- TanStack Query for service-requests by `clientId`
- Optional amend customer-004 out-of-scope note if still present
- Unit/e2e smoke for empty vs populated list

## Risks

- Section must degrade if Module 9 APIs unavailable during phased rollout
- Do not invent aggregation APIs — consume Module 9 list contract only

## Cross-module impact

- Depends on customer-004, service-003/004, workflow-007
- Read-only consumer of Service + Workflow data

## Test plan

- Client with requests shows newest-first rows with links
- Empty state copy when none
- Workflow link only when `workflowInstanceId` set
