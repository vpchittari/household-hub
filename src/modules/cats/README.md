# Cats module

The Cats tab: everything the cats need, coloured so it's clear at a glance what's fine and what needs doing.

| Screen | Path | File |
| --- | --- | --- |
| Dashboard: summary, medicine, care tiles, supplies | `/cats` | `CatsScreen.tsx` |
| Set up cat care (filled in with this household's routine) | `/cats/setup` (`?only=medicine` adds just a medicine) | `CareSetup.tsx` |
| Manage: everything tracked, to edit, add or stop | `/cats/manage` | `ManageCare.tsx` |
| Edit a care task or a dose | `/cats/task/:taskId` (`new` to add) | `ManageCare.tsx` |
| Edit a supply | `/cats/supply/:supplyId` (`new` to add) | `ManageCare.tsx` |
| Banners on Home | (Home page) | `HomeBanners.tsx` |

Shared pieces: `CareTile.tsx` (a coloured tile), `MedicineCard.tsx` (doses, the week's history, reorder), `SupplyRow.tsx` (count, bar, Opened / Bought), `DoneSheet.tsx` (who did it, and when).

**Colours** (`core/cats/care.ts`): ✨ green = good, ⏳ yellow = due within 2 days, ⚠️ orange = due, ❗ red = overdue, ➕ grey = not logged yet. The box at the top lists everything orange or red.

**Care tiles:** litter box deep cleans (every 3–4 weeks: orange during the 4th week, red after), the water fountain, plates, and nails and teeth for each cat. Tap a tile, pick who and when (default: you, just now), Done. Undo appears for a few seconds.

**Medicine:** today's morning and evening doses, each showing the time and who gave it. A dose already given can't be given twice: tapping it says so (with Undo if it was a mistake). Doses are due from 6 am and 5 pm, and late after 11 am and 10 pm. Below that, the last 7 days: each person's picture for a dose given, ✕ for a missed one. Then **Reorder**: "reorder in 14–21 days" after you log an order, orange when it's time.

**Supplies:** how many boxes, bags or cases you have, counting the one in use. **Opened a new one** counts down; on the last one it turns orange and goes on the shared shopping list. **Bought more** adds some and ticks it off the list.

**Home:** a banner for each dose that's due, with a one-tap **✓ Given**, and one "Cats need" banner for anything else orange or red (red when something's overdue or out).

**Tables:** cat care and medicine are ordinary repeating tasks (`tasks` with area `cats` or `meds`, plus `care` and `interval_max`), so who did what is in `task_completions` like chores. Supplies are in `pet_supplies`. See `supabase/migrations/20261212000001_cat_care.sql`.
