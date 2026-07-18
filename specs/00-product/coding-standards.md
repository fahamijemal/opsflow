# Coding Standards & Git Workflow

**Status:** draft (SRS v1.0 §7)  
**Canonical:** [srs.md](./srs.md#7-coding-standards--git-workflow)

## Branching

- `main` branch is always deployable — nothing is merged directly to main.
- Each intern works on a feature branch named `module/<module-name>/<short-description>`, e.g. `module/property-management/maintenance-requests`.
- One pull request per feature, kept small enough to review in under 20 minutes.

## Pull Requests

- Every PR requires at least one approval from the coordinator or another intern before merging.
- PR description must state: what changed, why, and how it was tested.
- CI (lint, typecheck, tests) must pass before merge is allowed.

## Code Style

- ESLint and Prettier configs are shared from `packages/config` — do not override locally.
- Component files use PascalCase; utility files use camelCase.
- No `console.log` left in committed code — use a proper logger on the backend.

## Commit Messages

Format: `type(module): short description` — e.g. `feat(property): add maintenance request form`

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`
