# Feature: Full client profile fields

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | approved |
| Spec ID | customer-005 |
| Priority | Must |

## Goal

Expand the Client CRM profile beyond name/type/email/phone/status so staff and portal users can maintain a fuller customer record.

## Out of scope

- Secondary contacts table
- Tax ID / billing fields
- Avatar upload (Could later)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager (`clients:write`) | Create/update all profile fields including `assignedManagerUserId` |
| Staff | Read; contact log only (existing) |
| Client (`clients:self:write`) | Update own contact-oriented fields; **cannot** set `assignedManagerUserId` or arbitrary status to Archived without staff rules (status: client may not set Archived) |

## Data

### `Client` additions

| Field | Type | Notes |
|-------|------|-------|
| address | text NULL | |
| city | text NULL | |
| country | text NULL | |
| companyName | text NULL | useful for individuals; orgs may mirror `name` |
| jobTitle | text NULL | |
| notes | text NULL | staff-visible CRM notes; portal may hide or show own notes only — **portal: omit staff `notes` on self DTO** |
| website | text NULL | |
| assignedManagerUserId | UUID NULL | FK → User (staff); staff-only write |

Existing fields unchanged: name, type, email, phone, status.

### Migration notes

- Add nullable columns; no backfill required

## API / UI contract

- `POST/PATCH /clients` and `PATCH` self profile accept new fields with validation lengths
- ClientDto includes new fields; portal self DTO excludes staff `notes` if marked internal — for v1 treat `notes` as staff-only (not returned on client self read)

### UI

- Staff create/edit client form + detail header — `DS-CLIENT-DETAIL`
- Portal profile form — `DS-PORTAL-PROFILE`

## Acceptance criteria

1. Admin can set address/city/country/companyName/jobTitle/website/assignedManagerUserId on create/update.
2. Client self-update can change phone, companyName, jobTitle, address fields; cannot set `assignedManagerUserId`.
3. Migration adds columns without breaking existing clients.
4. Invalid FK for manager → `400 VALIDATION_ERROR`.

## Dependencies

- customer-001; access-012/014 for portal self

## Open questions

- None.
