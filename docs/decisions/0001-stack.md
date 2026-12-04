# 0001: Stack: React + Vite + Supabase + Cloudflare

**Date:** 2026-12-04 · **Status:** accepted

## Decision

- **Front end:** React 19 + TypeScript, built with Vite; Tailwind CSS for styling; React Router; TanStack Query for data fetching and caching.
- **Back end:** Supabase (free tier): Postgres with row-level security, Auth, Storage, and Edge Functions later.
- **Hosting:** Cloudflare Workers serving static files (`wrangler.jsonc`), deployed from GitHub on every push. Cloudflare Pages was the first plan; the account set up a Worker, which does the same job.
- **Tests:** Vitest. Component tests run in jsdom; database tests run the real SQL in PGlite.

## Why

- Everything is free at this scale, and every piece is either open source or easy to export from.
- **Google Sheets was considered as the database and rejected.** It has rate limits, no relationships between tables, awkward concurrent edits, and no safe way to log in from the browser. A CSV or Sheets export is in the backlog instead.
- React has the most documentation and examples, which matters because you maintain the code.
- Row-level security puts the privacy rules in the database, so a bug in a screen can't leak another household's data.
