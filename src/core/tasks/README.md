# core/tasks

Repeating tasks: chores (area `chores`), cat care (`cats`) and medicine doses and reorders (`meds`). The `care` column says which kind of cat care.

| File | What |
| --- | --- |
| `schedule.ts` | Pure functions: `getStatus`, `getPriority`, `sortByPriority`, `describeInterval`, `describeStatus`, `nextDue`. Fully tested in `schedule.test.ts`. |
| `stats.ts` | Pure functions for the Chores tab: `tally` (chores and effort per person), `shares`, `weeklyBars`, `groupByDay`, `taskBoard` (the 15-minute and easy filters). Tested in `stats.test.ts`. |
| `hooks.ts` | Data: `useTasks`, `useCompleteTask` (who, and optionally when), `useUndoCompletion`, `useSaveTask`, `useArchiveTask` |
| `search.ts` | `searchTasks`: find chores as you type ("clean pink" → "Clean pink litter box") |
| `icons.ts` | `choreIcon`, `guessChoreIcon` ("litter" → 🐾) and the icon choices. Tests for both are in `icons-and-search.test.ts`. |

**Rules in `schedule.ts`**
- Day-based intervals (days, weeks, months, years) count **calendar days** on the phone's clock. A daily chore done at 11 pm yesterday is "due today".
- Hour-based intervals (for cat feeding later) count exact hours.
- `priority = days since last done ÷ interval in days`: 1.0 = due, above 1 = overdue. A never-done task counts as 1.0.
- Sort: highest priority first; ties go to the lower effort, then A–Z.
- **Ranges** (`interval_max`, e.g. every 3–4 weeks): "due" for the whole window, with the days left; overdue only after it.

**Tables:** `tasks`, `task_completions`, `events`, and the `task_status` view. See `supabase/migrations/20261205000001_tasks.sql` and `20261206000001_icons_and_avatars.sql` (adds `tasks.icon`).
