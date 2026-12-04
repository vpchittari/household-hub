# Changelog

One entry per weekly release, newest first.

## 0.1.0: Week 1 (2026-12-04)

**New**
- Log in with an emailed code (works inside the Home Screen app on iPhone).
- Start a household, or join one with an 8-character invite code.
- Home: greeting, household members.
- Settings: rename household, invite code with Copy, members, add pets.
- Database: `households`, `members`, `pets`, with row-level security so each household only sees its own data.

**Behind the scenes**
- React + Vite + TypeScript + Tailwind; Supabase; Cloudflare Pages config (`public/_redirects`).
- 16 tests: login helpers, login screen, and database rules (create, join, wrong code, pets, a child without a login, households kept apart, logged-out visitors blocked).
- Docs: `docs/setup.md`, `docs/architecture.md`, decisions 0001 and 0002.
