# Notes module

The Notes tab and the Quick note button on Home: write anything down in a few seconds, and the app sorts it into reminders, things to buy, gift ideas and so on.

| Screen | Path | File |
| --- | --- | --- |
| All notes: search, filters, shopping list | `/notes` (`?show=buy`, `?show=upcoming`, `?show=done`, or any kind) | `NotesScreen.tsx` |
| One note: checklist, photo, snooze, edit, delete | `/notes/:noteId` | `NoteDetail.tsx` |
| Quick note sheet (Home and the New button) | (pops up) | `QuickNoteSheet.tsx` |
| Banners on Home: Quick note, due reminders, To buy | (Home page) | `HomeBanners.tsx` |

Shared pieces: `NoteCard.tsx` (a note in a list, its facts line and checklist), `ShoppingList.tsx` (the household list), `labels.ts` (day names and snooze choices).

**Writing a note**
- Type, then **Save note**. As you type, chips show the phone's guess: what kind of note, who sees it, and which day its banner shows. Tap a chip to change it; anything you pick is kept as is.
- After saving, Gemini tidies it up in the background: a short title, an icon, the dates, the person, a checklist, and things to buy. If Gemini is off, busy or unreachable, the phone's guess stays. Notes still waiting are retried when the app next opens.
- Add a photo with the camera button (shrunk like kitchen photos).

**Who sees a note** (automatic by kind; change it on the note)
- **Everyone:** things to buy, and to-dos about the home ("replace the closet lightbulb").
- **Just me:** everything else. **Gift ideas are always just you**, so a surprise can't leak, and their items never go on the shared shopping list.

**Banners** show on Home from a note's banner day until it's done, most overdue first (up to three). **✓** marks it done, **💤** snoozes it to tomorrow, the weekend or next week. Things to buy show as one **To buy** banner.

**Shopping list:** under the **To buy** filter. Shared notes add their items automatically (skipping ones already on it); add more by hand, separated by commas. Ticked items stay under "Bought this week" for 7 days.

**Search** looks through every note, done ones included: the text, the title, the person and the checklist.

**Tables:** `notes`, `shopping_items`; photos in the private `note-photos` bucket. See `supabase/migrations/20261208000001_notes_and_shopping.sql`. Sorting runs in the `sort-note` edge function (`supabase/functions/sort-note/`).
