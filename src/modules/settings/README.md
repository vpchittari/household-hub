# Settings module

Household-level setup.

| Card | What it does | Hooks (in `core/household/hooks.ts`) |
| --- | --- | --- |
| Household | Rename the household; show and copy the invite code | `useRenameHousehold` |
| Members | List everyone in the household with their colour | `useHouseholdMembers` |
| Pets | List pets; add a cat by name | `usePets`, `useAddPet` |

Log out calls `signOut()` from `core/auth/emailCode.ts`.

**Tables:** `households` (update), `members` (read), `pets` (read and insert).

**Later:** edit or remove pets (vet, birthday, notes, used by cat care in week 6), add a child member, choose your own colour, a new invite code.
