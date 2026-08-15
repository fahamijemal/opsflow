# Feature Spec Template

Copy to `specs/0N-module/<feature-slug>.md` and fill in.

```markdown
# Feature: <name>

| Field | Value |
|-------|-------|
| Module | Property \| Customer \| Document \| Workflow \| BI \| Collaboration \| Executive \| Access |
| Owner | <name> |
| Status | draft \| approved \| implemented |
| Spec ID | <module>-<nnn> |

## Goal

One sentence.

## Out of scope

- …

## Actors & permissions

| Actor | Can |
|-------|-----|
| … | … |

## Data

Entities, fields, ownership. Link `../00-product/domain-model.md` / `data-model.md`.

### Migration notes

- …

## API / UI contract

### API

- `METHOD /api/v1/...`
- Request / response shapes
- Errors

### UI

- Routes, tables, forms
- TanStack Query keys
- **Design screen ID** from [design-system.md](../00-product/design-system.md) when applicable (e.g. `DS-PROP-LIST`)

## Acceptance criteria

1. …
2. …
3. …

## Dependencies

- Specs / modules this requires

## Open questions

- …
```
