# core/cats

Cat care logic, kept free of screens so it can be tested on its own (`cats.test.ts`).

| File | What |
| --- | --- |
| `care.ts` | `careLevel`: good, soon, due, overdue or new, and their colours; the kinds of care (litter, fountain, plates, nails, teeth, dose, reorder) with icons and sections |
| `doses.ts` | `doseState` (given, later, due, late) for morning and evening doses; `doseHistory` for the 7-day grid |
| `supplies.ts` | `supplyLevel` (good, low, out), "4 boxes", and "about 4 months left" from how long one lasts |
| `setup.ts` | The starter routine (`DEFAULT_SETUP`) and `planCareSetup`, which turns the set-up form into tasks and supplies; spotting cat chores to move over |
| `hooks.ts` | Data: `useCatCare`, `useDoseLogs`, `useSupplies`, `useOpenSupply` (adds to the shopping list on the last one), `useRestockSupply` (ticks it off), `useSaveSupply`, `useRemoveSupply`, `useSetUpCatCare` |

Logging care uses `useCompleteTask` from `core/tasks`, so it's recorded exactly like a chore (who and when, with undo).

**Ranges:** "every 3–4 weeks" is `interval_value` 3 and `interval_max` 4. `core/tasks/schedule.ts` treats the whole window as due and only the time after it as overdue.
