# Settings module

Your picture, the cats, and household-level setup.

| Card | What it does | Hooks (in `core/household/hooks.ts`) |
| --- | --- | --- |
| You | Pick your picture (an emoji) | `useUpdateMember` |
| Cats | List cats with their drawn face; change a cat's coat; add a cat with a coat | `usePets`, `useAddPet`, `useUpdatePet` |
| Household | Rename the household; show and copy the invite code | `useRenameHousehold` |
| Members | Everyone in the household with their picture | `useHouseholdMembers` |

Log out calls `signOut()` from `core/auth/login.ts`.

**Pictures**
- A person's picture is an emoji saved in `members.avatar`, shown on a tint of their colour (`ui/Avatars.tsx`). With none picked, it's their initial.
- A cat's picture is a coat pattern saved in `pets.avatar` (`tortie`, `calico`, `orange`, `black`, `gray`, `white`, `tuxedo`, `siamese`). `ui/CatFace.tsx` draws the face; add a pattern there to offer a new coat.

**Tables:** `households` (update), `members` (read; update pictures), `pets` (read, insert, update).

**Later:** remove pets, pet details (vet, birthday, notes, used by cat care in week 6), add a child member, choose your own colour, a new invite code, real photos.
