# Chores module

The Chores tab: log what you did, see what's suggested, and manage the list of chores.

| Screen | Path | File |
| --- | --- | --- |
| Chores (log, Suggested, Coming up) | `/chores` | `ChoresScreen.tsx`, `LogChore.tsx` |
| Manage chores (A–Z list) | `/chores/manage` | `ManageChores.tsx` |
| Add a chore | `/chores/new` | `ChoreForm.tsx` |
| Edit or remove a chore | `/chores/:taskId` | `ChoreForm.tsx` |
| Card on Home | (Home page) | `HomeCard.tsx` |

**How it works**
- Chores are rows in `tasks` with `area = 'chores'`. Screens read the `task_status` view, which adds `last_done_at` and `last_done_by`.
- **Log a chore** (`LogChore.tsx`) only finds chores you already have. Type part of the name ("clean pink" finds "Clean pink litter box"; matching is in `core/tasks/search.ts`). Tap the match, choose **who** (defaults to you) and **when** (just now, or an earlier date and time), then **Log it**. New chores are added under **Manage chores**.
- **Suggested** lists chores that are due, overdue or never done, given how often each should be done, most overdue first. Everything else is under **Coming up**. Tap a chore to open "who and when", or tap ✓ to log it as you, now.
- Logging inserts a `task_completions` row. A database trigger also writes `chore_done` to `events`. **Undo** deletes the completion, and the trigger logs `chore_undone`.
- Status ("Overdue by 3 days", "Due today", "Done today · Sam") and sort order come from `core/tasks/schedule.ts`, which holds the priority formula and its tests.
- **Icons:** each chore has an emoji (`tasks.icon`). If none is picked, one is guessed from the name (`core/tasks/icons.ts`, e.g. "litter" → 🐾). `ChoreIcon.tsx` draws it in a bubble coloured by status: rose = overdue, amber = due, green = done today, blue = coming up.
- **Remove chore** sets `active = false`; its history stays.
- Colours and labels for statuses and effort are in `labels.ts`.

**Coming:** history per chore (week 4); filters for "easy only" and "I have 15 minutes", and overdue banners on Home (week 5).
