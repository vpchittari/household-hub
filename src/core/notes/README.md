# core/notes

Notes logic, kept free of screens so it can be tested on its own (`notes.test.ts`).

| File | What |
| --- | --- |
| `kinds.ts` | The nine kinds (reminder, to-do, to buy, gift, money, packing, package, return, thought), each with an icon, who sees it by default, how many days early its banner shows, and what its tick says; the `NoteSort` shape |
| `dates.ts` | `findDate(text, today)`: "tomorrow", "this weekend", "next month", "Friday", "Dec 20", "12/20", "Christmas" |
| `rules.ts` | `sortWithRules(text, today)`: the phone's own guess, used straight away and whenever Gemini can't help |
| `links.ts` | Finding links in a note, showing them short, only allowing http(s); tracking numbers (UPS, USPS, FedEx, DHL, Amazon) to tracking pages |
| `normalize.ts` | `normalizeSort`: checks Gemini's answer field by field, falls back to the rules for anything odd, and enforces the privacy rules (gifts are private; private notes never add to the shared list); links always come from the note, never from the AI |
| `hooks.ts` | Data: `useNotes`, `useCreateNote`, `useUpdateNote`, `useResortNote`, `useSetNotePhoto`, `useDeleteNote`, `useShopping`, `useAddShopping`, `useToggleBought`, `useDeleteShopping`, `useFinishPendingSorts`; the per-phone Gemini switch |

**Banner day:** a note without a date shows today (reminders, to-dos and returns). One with a date shows that many days early: gifts 14, returns 3, things to buy and packing 1, the rest (packages included) on the day. Never before today. A package without a delivery day has no banner of its own; it's in "On the way".

**Sorting order:** the rules sort the note before it's saved, so it's useful at once. Gemini's answer replaces that only while the note is still marked `pending`, so an edit you make in the meantime wins.
