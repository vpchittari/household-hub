# core/receipts

Reading and saving receipts. No screens here; the screen is
`src/modules/meals/ReceiptScreen.tsx`.

| File | What it does |
| --- | --- |
| `read.ts` | Sends photos to the `read-receipt` edge function (Gemini), then checks the answer: `normalizeReceipt` (amounts, a real day not in the future, short names, nothing that looks like a card or account number), `sumCheck` (do the lines plus tax add up to the total?), `breakdown` (groceries / household / cats / other / tax). |
| `route.ts` | Where each line goes: `routeLines` matches lines to open shopping list items, food already in the kitchen (restock) and cat supplies, with `sameThing` ("Whole milk" ↔ "Milk", not "Tea" ↔ "Steak"). `kitchenDrafts` turns food lines into the Kitchen's put-away drafts. |
| `save.ts` | `saveReceipt` uploads the photos to the private `receipts` bucket (`<household>/<trip>/<n>.jpg`), adds the grocery trip with its lines, puts food away (`planPutAway`), ticks the list and counts supplies; it returns what it did and everything needed to undo it. `undoReceipt` puts it all back. |
| `hooks.ts` | React Query wrappers; saving or undoing refreshes every screen. |

**Privacy:** receipt photos go to Google's Gemini only when Gemini is on for
that phone (Settings → Gemini, `aiSortingOn` in `core/notes/hooks.ts`). The
function is told to skip card numbers and the app drops any that slip
through. The photos are kept, private to the household, with the trip.

**Tests:** `receipts.test.ts`, `supabase/functions/read-receipt/read-receipt.test.ts`
and `supabase/tests/receipts.test.ts`.
