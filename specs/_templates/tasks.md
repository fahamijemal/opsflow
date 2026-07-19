# Tasks Template

Copy to `specs/0N-module/<feature-slug>-tasks.md`. Generate from the plan; humans edit before implement.

```markdown
# Tasks: <feature name>

| Field | Value |
|-------|-------|
| Spec | ./<feature-slug>.md |
| Plan | ./<feature-slug>-plan.md |

## Tasks

- [ ] 1. … (depends: —)
- [ ] 2. … (depends: 1)
- [ ] 3. … (depends: 1)
- [ ] 4. Verify acceptance criteria in spec (depends: 2, 3)

## Notes

Implement only listed tasks. Spec changes require re-approval.
```
