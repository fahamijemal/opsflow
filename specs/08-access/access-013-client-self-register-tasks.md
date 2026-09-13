# Tasks: Client self-registration

| Field | Value |
|-------|-------|
| Spec | ./access-013-client-self-register.md |
| Plan | ./access-013-client-self-register-plan.md |

## Tasks

- [x] 1. Shared types + `API_PATHS.authClientRegister` (depends: —)
- [x] 2. AuthService register: Client create/link + User + invite token + optional mail (depends: 1, access-014)
- [x] 3. Controller `POST /auth/client/register`; activate sets Client Active (depends: 2)
- [x] 4. Web `/register` + login “Create a client account” link (depends: 1, 3)
- [x] 5. Unit/integration tests for register/activate/login (depends: 3)
- [x] 6. Verify acceptance criteria (depends: 4, 5)

## Notes

Implement only listed tasks. Spec changes require re-approval. Depends on access-012 + access-014.
