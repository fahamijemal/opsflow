# Feature: Document Expiration & Renewal Alerts

| Field | Value |
|-------|-------|
| Module | Document Management |
| Owner | Fahami Jemal Harun |
| Status | approved |
| Spec ID | document-008 |

## Goal

Track expiration dates for contracts, leases, and legal documents, triggering automated alerts before compliance deadlines.

## Out of scope

- Direct e-signature renewals.
- Automatic third-party legal filing.

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager | Set expiration dates and configure alert thresholds |
| Staff | View expiration statuses and alerts |

## Data

- Extend `Document` schema with `expiresAt` (`DateTime?`) and `alertDaysBefore` (`Int?`, default 30).

## API / UI contract

### API

- `GET /api/v1/documents/expiring` — List documents expiring within threshold
- `PATCH /api/v1/documents/:id/expiration` — Set or update document expiration date and alert threshold

### UI

- Expiration status badge (Active, Expiring Soon, Expired) on `DS-DOC-LIST`
- Expiration picker and notification badge on `DS-DOC-DETAIL`

## Acceptance criteria

1. Admin/Manager can set an expiration date and custom threshold (days) for a document.
2. System flags documents expiring within the threshold with a visual warning badge.
3. `/documents/expiring` returns all records reaching compliance threshold for alert integration.
