# Plan: ui-001 Dashboard shell, design tokens & auth screens

## Approach

1. **Tokens first** — extend Tailwind with `opsflow` palette from design-system §2.1.
2. **Shell** — build `AppShell` + `(dashboard)/layout.tsx`; migrate existing pages under layout without changing API logic.
3. **Auth** — restyle `/login` and add `/activate` to match Figma; wire to existing NestJS auth endpoints.
4. **Primitives** — extract `PageHeader`, `DataTable`, `FilterBar`, `StatusBadge`, `KpiCard` used by at least two modules.
5. **Module pass** — each module owner aligns their list/detail pages to screen IDs (parallel, per module README).

## File targets

```text
apps/web/
  tailwind.config.ts          # opsflow color tokens
  src/app/(auth)/login/       # DS-AUTH-SIGNIN
  src/app/(auth)/activate/    # DS-AUTH-ACTIVATE
  src/app/(dashboard)/layout.tsx
  src/components/shell/AppShell.tsx
  src/components/ui/PageHeader.tsx
  src/components/ui/DataTable.tsx
  src/components/ui/FilterBar.tsx
  src/components/ui/StatusBadge.tsx
  src/components/ui/KpiCard.tsx
  src/app/(dashboard)/dashboard/page.tsx
```

## Risks

| Risk | Mitigation |
|------|------------|
| Existing pages use inline styles | Module-by-module swap to shared components |
| Nav permission drift | Single `navConfig.ts` driven by permission codes |
| Activate token flow missing | Reuse invite token from access-001 or stub until API ready |

## Verification

- Side-by-side compare each route to PNG in `opsflow design/`
- Run existing E2E/manual auth flows
- Check Staff vs Admin nav visibility
