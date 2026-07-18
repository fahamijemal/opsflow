# Non-Functional Requirements

**Status:** draft (SRS v1.0 §6)  
**Canonical:** [srs.md](./srs.md#6-non-functional-requirements)

Rewritten in v1.0 to remove untestable language identified in the v1.1 review (e.g. "mobile is best-effort" had no acceptance condition).

| Category | Requirement |
|---|---|
| Performance | Dashboard and list views must load within 2 seconds on staging with realistic seed data (100+ records per entity). |
| Security | All API routes must validate JWT and enforce role-based permissions server-side; client-side role checks alone are never sufficient and must not be relied upon for authorization. |
| Type safety | No use of `any` in TypeScript without an inline comment explaining why; strict mode enabled repo-wide. |
| Accessibility | All interactive elements must be operable via keyboard alone; all form fields must have an associated, visible label. |
| Responsiveness | Fully usable with no broken layout or inaccessible controls at viewport widths of 1024px and above (desktop and tablet). Below 1024px, the shell may show a simplified layout, but no interactive element may be entirely unreachable. |
| Error handling | Every API call on the frontend must render a distinct loading state, error state, and empty state; no unhandled promise rejection may reach the browser console in production builds. |
| Data integrity | Destructive actions (delete) must either soft-delete or require an explicit confirmation dialog; no hard deletes are permitted without written coordinator sign-off recorded in the PR description. |
