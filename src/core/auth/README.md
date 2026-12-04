# core/auth

| File | What |
| --- | --- |
| `AuthProvider.tsx` | Tracks the logged-in session; `useAuth()` returns `{ loading, session, user }` |
| `emailCode.ts` | `sendLoginEmail`, `verifyLoginCode`, `signOut`, plus small input helpers (tested) |

The login flow, and why it uses a typed code: see `docs/decisions/0002-login-with-email-code.md`.
