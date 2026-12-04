# core/tasks

Repeating tasks: chores now; cat care, upkeep and medication reorders later (the `area` column).

| File | What |
| --- | --- |
| `schedule.ts` | Pure functions: `getStatus`, `getPriority`, `sortByPriority`, `describeInterval`, `describeStatus`. Fully tested in `schedule.test.ts`. |
| `hooks.ts` | Data: `useTasks`, `useCompleteTask`, `useUndoCompletion`, `useSaveTask`, `useAddTasks`, `useArchiveTask` |

**Rules in `schedule.ts`**
- Day-based intervals (days, weeks, months, years) count **calendar days** on the phone's clock. A daily chore done at 11 pm yesterday is "due today".
- Hour-based intervals (for cat feeding later) count exact hours.
- `priority = days since last done ÷ interval in days`: 1.0 = due, above 1 = overdue. A never-done task counts as 1.0.
- Sort: highest priority first; ties go to the lower effort, then A–Z.

**Tables:** `tasks`, `task_completions`, `events`, and the `task_status` view. See `supabase/migrations/20261205000001_tasks.sql`.
