# Notes module

The Notes tab and the Quick note button on Home: write anything down in a few seconds, and the app sorts it into reminders, things to buy, gift ideas and so on.

| Screen | Path | File |
| --- | --- | --- |
| All notes: search, filters, shopping lists | `/notes` (`?show=buy` with `&list=urgent` or `&list=wishlist`, `?show=upcoming`, `?show=done`, or any kind) | `NotesScreen.tsx` |
| Going shopping: groceries + get soon, and suggestions | `/notes/shopping` | `GoingShopping.tsx` |
| One note: checklist, photo, snooze, edit, delete | `/notes/:noteId` | `NoteDetail.tsx` |
| Quick note sheet (Home and the New button) | (pops up) | `QuickNoteSheet.tsx` |
| Banners on Home: Quick note, due reminders, Get soon, On the way | (Home page) | `HomeBanners.tsx` |

Shared pieces: `NoteCard.tsx` (a note in a list, its facts line and checklist), `Links.tsx` (link buttons and tappable links), `ShoppingList.tsx` (the three household lists, and one row of a list), `labels.ts` (day names and snooze choices).

**Writing a note**
- Type, then **Save note**. As you type, chips show the phone's guess: what kind of note, who sees it, and which day its banner shows. Tap a chip to change it; anything you pick is kept as is.
- After saving, Gemini tidies it up in the background: a short title, an icon, the dates, the person, a checklist, and things to buy. If Gemini is off, busy or unreachable, the phone's guess stays. Notes still waiting are retried when the app next opens.
- Add a photo with the camera button (shrunk like kitchen photos).

**Packages** 📦 (paste a tracking number or link, or write "ordered … arriving Thursday")
- UPS, USPS, FedEx and DHL numbers become a **Track on UPS** (etc.) button; a pasted tracking link is kept as is. Long numbers are only treated as FedEx or DHL when the carrier is named, so phone numbers aren't mistaken for them.
- The note's date is the **delivery day**: the banner shows that day, with the Track button and **✓ Got it**. Packages without a day (or a later one) are in one **On the way** banner on Home. Delivery days come first among the banners.
- Shared with everyone, unless it sounds like a present (then just you).
- Delivery dates aren't looked up automatically: carriers' tracking needs paid accounts. Change the day on the note when it moves.

**Returns** ↩️ ("return water bottle to Amazon at Whole Foods by Feb 1")
- The date is the deadline; the banner starts 3 days before and stays until **✓ Returned**. Where to drop it off is shown with 📍.

**Links** 🔗: any link in a note is tappable and opens in Safari. The first one becomes the note's link button (change it under **Edit**). Only web links (http/https) are allowed.

**Who sees a note** (automatic by kind; change it on the note)
- **Everyone:** things to buy, packages, and to-dos about the home ("replace the closet lightbulb").
- **Just me:** everything else. **Gift ideas are always just you**, so a surprise can't leak, and their items never go on the shared shopping list.

**Banners** show on Home from a note's banner day until it's done, most overdue first (up to three). **✓** marks it done, **💤** snoozes it to tomorrow, the weekend or next week. Things on the **Get soon** list show in their own banner, with a box to tick each off.

**Shopping lists:** under the **To buy** filter, three tabs:
- 🛒 **Groceries**: the next shop. **Going shopping** shows it (plus Get soon) with suggestions: kitchen food that's out or low, cat supplies on their last one, and things bought before. Tap **Add** to put one on the list. **✓ Done shopping** at the bottom asks for the receipt total and store (both optional) for food spending, or **📷 Scan the receipt** to fill it all in, put food away and tick off the list (see the meals module).
- ⚡ **Get soon**: shown on Home until ticked off.
- ✨ **Wishlist**: would be nice, no rush.

Shared notes add their items automatically, skipping ones already on a list. The list comes from the note's words (`guessShoppingList` in `core/notes/shopping.ts`): "today", "asap", "don't forget" → Get soon; "would be nice", "someday", "not urgent", "want a new…" → Wishlist; everything else → Groceries. An item already on Groceries that a note now needs urgently moves to Get soon. The ⇄ button on a row moves it to another list. Cat supplies running out go on Groceries. Ticked items stay under "Bought this week" for 7 days.

**Search** looks through every note, done ones included: the text, the title, the person, the place, the link and the checklist.

**Tables:** `notes`, `shopping_items`; photos in the private `note-photos` bucket. See `supabase/migrations/20261208000001_notes_and_shopping.sql` and `20261214000001_shopping_lists.sql` (the `list` column). Sorting runs in the `sort-note` edge function (`supabase/functions/sort-note/`).
