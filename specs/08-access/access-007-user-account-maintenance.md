# Feature: User account maintenance

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-007 |
| Priority | Must |

## Goal

Administrators can edit a user's contact profile and reset their password, while users can securely change their own password. “Delete user” is implemented as access removal (deactivation), preserving records that reference the user.

## API contract

### `PATCH /api/v1/users/:id`

Admin-only. Accepts optional `displayName` / `name`, `phone`, `department`, and `password`. Passwords require at least 8 characters. Role and status remain separate endpoints.

### `PATCH /api/v1/users/me/password`

Authenticated active user only. Body `{ currentPassword, newPassword }`; new password requires at least 8 characters. Incorrect current password returns `400 INVALID_CURRENT_PASSWORD`; success returns `204`. Audit action is `user.password_changed` without password metadata.

### Remove access

The UI labels deactivation as “Remove access” and reactivation as “Restore access”, using `PATCH /users/:id/status`. No user row is physically deleted because operational records reference users.

## Acceptance criteria

1. Admin can edit another user's contact fields and reset their password.
2. Admin cannot remove their own access.
3. Remove access blocks the target user's next request and login; restore reverses it.
4. A user can change their password only when the current password is correct.
5. Password values never appear in audit metadata or response DTOs.
6. Manager and Staff receive 403 for admin account maintenance.
