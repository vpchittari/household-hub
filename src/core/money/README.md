# core/money

Logic for the local Money app (`money/`, see docs/money.md). No React and no network here, so it's all unit-tested (`money.test.ts`).

| File | What it does |
| --- | --- |
| `categories.ts` | The category list, each with an icon and kind: `spend` (family budget), `income` (stays local) or `skip` (not counted). |
| `csv.ts` | Reads a statement: finds the header row, tells Chase / Amex / Mastercard (Debit and Credit columns) / Venmo / bank apart by their columns, turns amounts into "money out" (purchases positive), skips card payments, and gives each line a stable id so re-importing never duplicates. |
| `stores.ts` | The default store list with spellings, matching (`matchStore`), payment apps (`splitVia`: DoorDash, Toast, Square, PayPal…) and `cleanName` for unknown stores. |
| `venmo.ts` | `venmoNotes` matches Venmo's statement to the bank's Venmo lines and writes who and what for: a payment by amount and date, a cash-out by its transfer and the payments since the previous one. `paidFromOutside` tells which Venmo payments are already on the bank or a card. |
| `statements.ts` | Card statements: `cycleEnding`/`recentCycles` work out the dates from a closing day, `breakdown` splits a statement into family, personal, owed, returns and not sorted. |
| `owed.ts` | Money people owe you: `people` adds up what each person owes (purchases marked owed), what they've paid (paid-back transactions and cash noted by hand) and what's left; `splitPayment` puts a payment towards their oldest debts first. |
| `sort.ts` | `sortTx` decides store, category and personal for one line (your fix → fees and Prime → bank rules → store → app → Chase's guess). `sortAll` also links money back on a card to the purchase it's for (`creditCandidates` guesses). `partsOf` breaks split purchases into their items for totals: `familyTotals` (what's uploaded), `totalsBy`, `monthsIn`. |

Database: `money_stores` (shared store list) and `budget_months` (each person's monthly family totals, written only through `replace_budget_month`). Migration `20261227000001_money.sql`, tests in `supabase/tests/money.test.ts`.
