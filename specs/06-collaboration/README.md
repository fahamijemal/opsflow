# Module 06 — Real-Time Collaboration

**Module Owner:** Abubeker Assefa  
**Status:** draft (SRS v1.0 §4.6)  
**API prefix:** `/api/v1/comments`, `/api/v1/notifications`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Enable live, multi-user interaction within OpsFlow — comments, presence, and instant notifications so the platform feels alive, not static.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Comment threads attachable to any entity (Property, Client, Document, Workflow instance) via the shared polymorphic reference pattern |
| Must | Real-time delivery of new comments to all users currently viewing that entity within 2 seconds, without a page refresh |
| Must | In-app notification bell showing unread mentions, workflow-stage assignments, service-request comments, and SLA alerts |
| Should | Basic online-presence indicator (who else is currently viewing this record) |
| Must | Built using WebSockets (Socket.IO) or Server-Sent Events — no polling-based simulated real-time delivery is acceptable |
| Must | Portal/request notification triggers (stage, RequestComment, SLA) — in-app only |

## Data model (key entities)

- `Comment` (id, linkedEntityType, linkedEntityId, authorId, body, createdAt)
- `Notification` (id, userId, type, message, isRead, linkedEntityId, createdAt)

## Required API endpoints (NestJS, REST)

- `GET /comments?entityType=&entityId=` — fetch thread for an entity
- `POST /comments` — create comment (broadcasts via WebSocket to active viewers)
- `GET /notifications` — current user's notifications
- `PATCH /notifications/:id/read` — mark as read

**WebSocket events:**

- `entity:comment:new`
- `presence:join`
- `presence:leave`

## Access & permissions

| Role | Access |
|---|---|
| All authenticated users | Can comment on entities they have view access to |
| All authenticated users | Notifications are only visible to the intended recipient |

## Acceptance criteria (testable)

- Two browser sessions viewing the same record both see a new comment appear within 2 seconds without refreshing.
- A workflow stage assignment (Module 4) correctly generates a Notification row for the assignee.
- Presence indicator correctly updates within 5 seconds of a user navigating away from a record.

## Depends on

- Module 8 (User & Access) — auth for WebSocket connections
- Module 4 (Workflow) — consumes stage-transition events for notifications
- Polymorphic links across all operational modules

## Frontend

- Shared comment/notification components embedded in entity detail views (see `CommentBox`, `ActivityFeed` in [design-system.md §3](../00-product/design-system.md#3-shared-components))
- Notification bell in dashboard shell ([ui-001](../00-product/ui-001-dashboard-shell-auth.md))
- Used on: `DS-PROP-DETAIL`, `DS-CLIENT-DETAIL`, `DS-DOC-DETAIL`, `DS-WF-DETAIL`

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| collab-001 | Comments on any entity | implemented |
| collab-002 | WebSocket comment broadcast | implemented |
| collab-003 | In-app notifications | implemented |
| collab-004 | Presence indicator | implemented |
| collab-005 | Request/workflow/SLA notification triggers | implemented — [spec](./collab-005-request-workflow-triggers.md) · [plan](./collab-005-request-workflow-triggers-plan.md) · [tasks](./collab-005-request-workflow-triggers-tasks.md) |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
