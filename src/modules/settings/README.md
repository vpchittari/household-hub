# Settings module

Your picture, the cats, and household-level setup.

| Card | What it does | Hooks (in `core/household/hooks.ts`) |
| --- | --- | --- |
| You | Pick your picture (an emoji) | `useUpdateMember` |
| Cats | List cats with their drawn face; change a cat's coat; add a cat with a coat | `usePets`, `useAddPet`, `useUpdatePet` |
| Notes | Sort notes with Gemini on this phone (on/off) | `aiSortingOn`, `setAiSorting` in `core/notes/hooks.ts` |
| Bugs & ideas | Write down a bug (with where it happened) or an idea; tick off when fixed; **Copy list** puts the open ones on the clipboard to paste into a Claude session | `core/feedback/hooks.ts` (`FeedbackCard.tsx`) |
| Household | Rename the household; show and copy the invite code | `useRenameHousehold` |
| Members | Everyone in the household with their picture | `useHouseholdMembers` |

Log out calls `signOut()` from `core/auth/login.ts`.

**Pictures**
- A person's picture is an emoji saved in `members.avatar`, shown on a tint of their colour (`ui/Avatars.tsx`). With none picked, it's their initial.
- A cat's picture is a coat pattern saved in `pets.avatar` (`tortie`, `calico`, `orange`, `black`, `gray`, `white`, `tuxedo`, `siamese`). `ui/CatFace.tsx` draws the face; add a pattern there to offer a new coat.

**Bug details:** a bug saves where it happened, the app version and the phone's iOS version (for example "Notes · v0.6.0 · iPhone iOS 18.1"). Nothing else about the phone is kept.

**Tables:** `households` (update), `members` (read; update pictures), `pets` (read, insert, update), `feedback` (shared by the household).

**Later:** remove pets, pet details (vet, birthday, notes, used by cat care in week 6), add a child member, choose your own colour, a new invite code, real photos.
