# Testing Requirements

**Status:** draft (SRS v1.0 §8)  
**Canonical:** [srs.md](./srs.md#8-testing-requirements)

- Every backend module must have unit tests for its service layer covering at minimum: create, read, update, and one permission-denial case.
- Critical workflows (e.g. workflow stage transitions, document versioning) require an integration test, not just unit tests.
- Frontend: at minimum, one rendering test per major page confirming it does not crash with seed data.
- All tests must pass in CI before a PR can be merged — no exceptions.

**QA ownership (new in v1.0):** no individual tester role is assigned; each module owner is responsible for their own module's test coverage per the acceptance criteria in Section 4, and the coordinator reviews test coverage as part of every PR approval.
