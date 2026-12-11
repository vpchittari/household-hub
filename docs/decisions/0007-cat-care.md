# 0007: Cat care is built on repeating tasks; supplies are counted in whole units

**Date:** 2026-12-12 · **Status:** accepted

## Decisions

1. **Cat care and medicine are repeating tasks** (area `cats` or `meds`), not a new system. Logging one records who and when in `task_completions`, with undo and the event log, exactly like chores. A `care` column says what kind (scoop, litter, fountain, plates, feeder, nails, teeth, dose, reorder) so the Cats tab can group and draw it. Cat care (area `cats`) is still a chore: the Chores tab lists `chores` and `cats` together. Medicine (`meds`) is not.
2. **Ranges** ("every 3–4 weeks") are a second number, `interval_max`. The whole window counts as due; only after it is overdue. Medicine reorders use the same thing ("reorder in 2–3 weeks").
3. **Each dose time is its own daily task** (morning, evening). A dose is given once it's logged that day, and both phones see that, so it isn't given twice. The week's history comes from the completions.
4. **Supplies are counted in whole boxes, bags or cases**, counting the one in use. Low means "on the last one" (`low_at` 1). That's when it goes on the shared shopping list; buying more ticks it off. Partial amounts aren't tracked: one tap is enough to keep it right.
5. **Calm, not colourful** (changed after the first try): the coloured tiles, summary box and legend were too much to read quickly. Now each piece of care is one row (picture, name, one note) and only ⏳ Soon and ⚠️ Due are flagged. Overdue shows as Due.
6. **Grooming is tracked for each cat**, since one cat often gets done and the other doesn't.
7. **Scooping is one daily task** for all boxes (they're scooped together), shown like the medicine: who did it, which day.
8. **The reorder reminder stays hidden** until the shortest supply time has passed (14 days), then says how many days it's been.
