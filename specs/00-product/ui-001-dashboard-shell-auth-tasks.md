# Tasks: ui-001 Dashboard shell, design tokens & auth screens

- [x] Add `opsflow` color tokens to `apps/web/tailwind.config.ts` (design-system §2.1)
- [x] Create `AppShell` with sidebar nav, profile link, sign out (design-system §4)
- [x] Create `navConfig.ts` mapping routes → permission codes
- [x] Wire `(dashboard)/layout.tsx` to `AppShell`
- [x] Build `/login` page per `DS-AUTH-SIGNIN`
- [x] Build `/activate` page per `DS-AUTH-ACTIVATE`
- [x] Build `/dashboard` home with module quick links (`DS-DASH-HOME`)
- [x] Extract `PageHeader`, `DataTable`, `FilterBar`, `StatusBadge`, `KpiCard`
- [x] Restyle `/properties` list to `DS-PROP-LIST`
- [x] Restyle `/clients` list to `DS-CLIENT-LIST`
- [x] Restyle `/documents` list to `DS-DOC-LIST`
- [x] Restyle `/users` to `DS-USER-LIST` + permission matrix (`/admin`)
- [x] Restyle `/analytics` to `DS-ANALYTICS`
- [x] Restyle `/executive` to `DS-EXEC-SUMMARY`
- [x] Restyle property/client/document/workflow detail pages to design-system §5
- [x] Visual pass vs `opsflow design/*.png` (layout/tokens/columns/matrix/advance CTA aligned)

## Visual follow-ups (non-blocking)

Cosmetic deltas still acceptable without blocking ui-001:

- Sidebar line icons (Figma has icons; v1 ships text-only nav)
- Property/client detail “Edit / Archive” chrome when archive API wiring is incomplete
- Exact Figma avatar photos (v1 uses initials)
