# Home module

The daily landing page: the first thing you see when you open the app.

**Week 1:** a greeting by time of day, the household name, and member chips. If you're the only member, it prompts you to share the invite code.

**Coming:** weather (week 2), overdue chores and suggested tasks (week 5), cat feeding banners (week 6), appointments (week 7).

| File | What |
| --- | --- |
| `index.tsx` | The screen |
| `greeting.ts` | "Good morning / afternoon / evening" (tested in `greeting.test.ts`) |

**Reads:** `members` (via `useHouseholdMembers`) and the household from `useHousehold()`.
