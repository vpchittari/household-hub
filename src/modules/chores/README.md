# Chores module

The Chores tab: see who's done what, log what you did, pick something from the task board, and manage the list of chores.

| Screen | Path | File |
| --- | --- | --- |
| Chores (who's done what, log a chore, task board) | `/chores` | `ChoresScreen.tsx`, `WhoDidWhat.tsx`, `LogChore.tsx` |
| Chore log (who did what, when) | `/chores/log` | `ChoreLogScreen.tsx` |
| Manage chores (A–Z list) | `/chores/manage` | `ManageChores.tsx` |
| Add a chore | `/chores/new` | `ChoreForm.tsx` |
| Edit or remove a chore | `/chores/:taskId` | `ChoreForm.tsx` |
| Card on Home | (Home page) | `HomeCard.tsx` |

**How it works**
- Chores are rows in `tasks` with `area = 'chores'`. Screens read the `task_status` view, which adds `last_done_at` and `last_done_by`.
- **Log a chore** (`LogChore.tsx`) only finds chores you already have. Type part of the name ("clean pink" finds "Clean pink litter box"; matching is in `core/tasks/search.ts`). Tap the match, choose **who** (defaults to you) and **when** (just now, or an earlier date and time), then **Log it**. New chores are added under **Manage chores**.
- **Who's done what** (`WhoDidWhat.tsx`): a bar split by person, in each person's colour, counting chores logged this week (weeks start Monday) or this month, with effort points (each chore's 1–10 effort) underneath. Cat care chores count; medicine doses don't.
- **Chore log** (`ChoreLogScreen.tsx`): a bar per week for the last 4 weeks, then every chore logged, grouped by day. Filter by person. Tap an entry to change who did it (updates the completion's `member_id`) or undo it. **Show 4 more weeks** goes further back.
- **Task board**: every chore, most urgent first (priority from `core/tasks/schedule.ts`). **⏱️ I have 15 minutes** keeps chores of 15 minutes or less (chores with no time set are left out); **🪶 Easy only** keeps effort 3 or less. The filters are remembered on the phone, and a line underneath says what they hid. When nothing needs doing (and no filter is on), the napping cats show above the list. Each row shows minutes, effort and how often. Tap a chore to open "who and when", or tap ✓ to log it as you, now.
- Counting, the weekly bars, grouping by day and the board filters are pure functions in `core/tasks/stats.ts` (tested in `stats.test.ts`).
- Logging inserts a `task_completions` row. A database trigger also writes `chore_done` to `events`. **Undo** deletes the completion, and the trigger logs `chore_undone`.
- Status ("Overdue by 3 days", "Due today", "Done today · Sam") and sort order come from `core/tasks/schedule.ts`, which holds the priority formula and its tests.
- **Icons:** each chore has an emoji (`tasks.icon`). If none is picked, one is guessed from the name (`core/tasks/icons.ts`, e.g. "litter" → 🐾). `ChoreIcon.tsx` draws it in a bubble coloured by status: rose = overdue, amber = due, green = done today, blue = coming up.
- **Remove chore** sets `active = false`; its history stays.
- Colours and labels for statuses and effort are in `labels.ts`.

