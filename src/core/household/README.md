# core/household

"My household": shared by every module.

| Export | Use |
| --- | --- |
| `useHousehold()` | The current member and household. Only on screens behind the household guard, where it's always present. |
| `useMembership()` | Same data as a query that can be loading or `null`. Used by the route guards. |
| `useHouseholdMembers(id)` / `usePets(id)` | Lists, cached by TanStack Query |
| `useCreateHousehold()` / `useJoinHousehold()` | Onboarding. They call the `create_household` and `join_household` database functions. |
| `useAddPet(id)` / `useRenameHousehold(id)` | Settings changes |

**Why create and join are database functions:** a brand-new user isn't a member yet, so row-level security would block them from inserting their own `members` row. These functions run with elevated rights, but they check that you're logged in and not already in a household before writing. See `supabase/migrations/20261204000001_households_members_pets.sql`.
