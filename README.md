# Household Hub

A phone-first web app for running the household: chores, cat care, groceries, recipes and budget. It's built one feature a week.

**Status:** Week 1 done: login, households, members, pets. Next up (week 2): bottom tab bar, add to Home Screen, Philadelphia weather on Home.

## Start here

| If you want to… | Read |
| --- | --- |
| Set up Supabase and Cloudflare and get it on your phones | [`docs/setup.md`](docs/setup.md) |
| Understand how the code fits together | [`docs/architecture.md`](docs/architecture.md) |
| Know why something was done a certain way | [`docs/decisions/`](docs/decisions) |
| See what changed each week | [`CHANGELOG.md`](CHANGELOG.md) |
| Understand one tab | the `README.md` inside `src/modules/<tab>/` |

## Quick start (after setup)

```bash
npm install
cp .env.example .env.local   # fill in the two Supabase values
npm run dev                  # http://localhost:5173
npm test                     # all tests, including database security rules
```

## Stack

React + TypeScript + Vite · Tailwind CSS · React Router · TanStack Query · Supabase (Postgres, Auth) · Cloudflare Workers (static assets) · Vitest + PGlite. All free.
