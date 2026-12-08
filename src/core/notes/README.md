# core/notes

Notes logic, kept free of screens so it can be tested on its own (`notes.test.ts`).

| File | What |
| --- | --- |
| `kinds.ts` | The seven kinds (reminder, to-do, to buy, gift, money, packing, thought), each with an icon, who sees it by default, and how many days early its banner shows; the `NoteSort` shape |
| `dates.ts` | `findDate(text, today)`: "tomorrow", "this weekend", "next month", "Friday", "Dec 20", "12/20", "Christmas" |
| `rules.ts` | `sortWithRules(text, today)`: the phone's own guess, used straight away and whenever Gemini can't help |
| `normalize.ts` | `normalizeSort`: checks Gemini's answer field by field, falls back to the rules for anything odd, and enforces the privacy rules (gifts are private; private notes never add to the shared list) |
| `hooks.ts` | Data: `useNotes`, `useCreateNote`, `useUpdateNote`, `useResortNote`, `useSetNotePhoto`, `useDeleteNote`, `useShopping`, `useAddShopping`, `useToggleBought`, `useDeleteShopping`, `useFinishPendingSorts`; the per-phone Gemini switch |

**Banner day:** a note without a date shows today (reminders and to-dos). One with a date shows that many days early: gifts 14, things to buy and packing 1, the rest on the day. Never before today.

**Sorting order:** the rules sort the note before it's saved, so it's useful at once. Gemini's answer replaces that only while the note is still marked `pending`, so an edit you make in the meantime wins.
