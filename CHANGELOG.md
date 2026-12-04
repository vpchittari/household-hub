# Changelog

One entry per weekly release, newest first.

## 0.1.0: Week 1 (2026-12-04)

**New**
- Log in with email and password; iPhone Keychain suggests and saves the password. (An emailed-code login was tried first and dropped the same day; see `docs/decisions/0003-login-with-password.md`.)
- Start a household, or join one with an 8-character invite code.
- Home: greeting, household members.
- Settings: rename household, invite code with Copy, members, add pets.
- Database: `households`, `members`, `pets`, with row-level security so each household only sees its own data.

**Behind the scenes**
- React + Vite + TypeScript + Tailwind; Supabase; Cloudflare Workers static hosting (`wrangler.jsonc`).
- 18 tests: login helpers, login screen, and database rules (create, join, wrong code, pets, a child without a login, households kept apart, logged-out visitors blocked).
- Docs: `docs/setup.md`, `docs/architecture.md`, decisions 0001 to 0003.
