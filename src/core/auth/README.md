# core/auth

| File | What |
| --- | --- |
| `AuthProvider.tsx` | Tracks the logged-in session; `useAuth()` returns `{ loading, session, user }` |
| `login.ts` | `logIn`, `createAccount`, `signOut`, plus small input helpers (tested) |

Why email and password: see `docs/decisions/0003-login-with-password.md`.
