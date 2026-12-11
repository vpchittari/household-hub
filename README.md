# Household Hub

A phone-first web app for running the household: chores, cat care, groceries, recipes and budget. It's built one feature a week.

**Status:** Login, households, the installable Home Screen app, the Chores tab, the Kitchen tab (inventory with photos) the Notes tab (brain dumps sorted into reminders, packages and returns, with a shared shopping list) Bugs & ideas in Settings, and the Cats tab (litter, grooming, medicine doses, supplies) are done. Next up: receipt scanning with Gemini and chore history.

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
