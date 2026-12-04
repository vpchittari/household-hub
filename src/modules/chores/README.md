# Chores module

The Chores tab: every repeating chore, most urgent first, with a one-tap **Done**.

| Screen | Path | File |
| --- | --- | --- |
| Chore list | `/chores` | `ChoreList.tsx` |
| Add a chore | `/chores/new` | `ChoreForm.tsx` |
| Edit or remove a chore | `/chores/:taskId` | `ChoreForm.tsx` |
| Pick starter chores | `/chores/starter` | `StarterScreen.tsx` + `starterChores.ts` |
| Card on Home | (Home page) | `HomeCard.tsx` |

**How it works**
- Chores are rows in `tasks` with `area = 'chores'`. The list reads the `task_status` view, which adds `last_done_at` and `last_done_by`.
- **Done** inserts a `task_completions` row for you, now. A database trigger also writes a `chore_done` row to `events`. **Undo** deletes the completion, and the trigger logs `chore_undone`.
- Status ("Overdue by 3 days", "Due today", "Done today"…) and sort order come from `core/tasks/schedule.ts`. That file holds the priority formula and its tests.
- **Remove chore** sets `active = false`; its history stays.
- Colours and labels for statuses and effort are in `labels.ts`.

**Coming:** log for someone else or at another time, plus history (week 4); filters for "easy only" and "I have 15 minutes", and overdue banners on Home (week 5).
