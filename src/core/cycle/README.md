# core/cycle

Data and maths for cycle tracking. The screens are in `src/modules/cycle`.

- `hooks.ts`: load the household's periods and logged days, start/edit/delete a period, tick or untick a day (ovulation, sex, a symptom), shown at once and undone if saving fails.
- `predict.ts`: pure functions, no React. `cycleGaps` (which cycles count), `cycleStats` (average cycle, range, period length, luteal length), `cycleToday` (day of cycle, next period, late, phase, ovulation chance).
- `phases.ts`: each phase's look, nutrients and rotating tips.
- `symptoms.ts`: the symptom and mood list.

Tables (`supabase/migrations/20261215000001_cycle.sql`): `cycle_periods` (start, optional end, estimated) and `cycle_days` (day, kind `ovulation` / `sex` / `symptom`, symptom name).
