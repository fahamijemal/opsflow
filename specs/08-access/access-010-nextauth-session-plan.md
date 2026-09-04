# Plan: NextAuth frontend session

1. Add `next-auth` + Auth.js route handlers and Credentials provider calling Nest login.
2. Wire login / sign-out; bridge Nest JWT into `auth-token` for existing clients.
3. Activate page keeps token bridge after activate.
4. Document web env vars; verify acceptance criteria.
