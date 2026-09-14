# Plan: Full client profile fields

| Field | Value |
|-------|-------|
| Spec | ./customer-005-full-profile-fields.md |
| Status | approved |

## Approach

Add nullable CRM columns on `Client` and extend staff create/patch + portal self-update DTOs. Staff with `clients:write` may set all fields including `assignedManagerUserId`; portal self (`clients:self:write`) updates contact-oriented fields only and never receives staff `notes` on the self DTO. Validate manager FK → `400 VALIDATION_ERROR`.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `client_profile_fields`
- `apps/api/src/clients/` — DTOs, service create/patch/self
- `packages/shared` — `ClientDto`, self DTO, Zod lengths
- `apps/web` — staff client form/detail (`DS-CLIENT-DETAIL`); portal profile (`DS-PORTAL-PROFILE`)
- Unit tests for field AC + FK validation

## Risks

- Portal self DTO must omit `notes` — accidental leak if staff DTO reused
- Invalid `assignedManagerUserId` must map to validation error, not 500

## Cross-module impact

- access-012/014 for portal self writes
- customer-006 profile page consumes these fields

## Test plan

- Admin create/update sets address/city/country/companyName/jobTitle/website/assignedManagerUserId
- Client self-update can change phone/company/job/address; cannot set manager
- Migration leaves existing rows valid; bad manager FK → 400
