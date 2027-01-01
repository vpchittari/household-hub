# core/finance

The Finance tab's data and sums (`src/modules/finance` is the screens).

| File | What it does |
| --- | --- |
| `finance.ts` | No React, no network, all tested (`finance.test.ts`): pay days (`payDates`, `nextPayDay`), the joint checking estimate (`estimateChecking`: the balance you set, plus pay since, plus or minus one-off amounts, less what's marked paid from it; on the day you set it, only what you add afterwards counts), when each card or bill is due this month and whether it's paid (`dueThisMonth`, `cardsDue`), which Money statement a payment is for (`statementFor`), what's still to pay from joint (`stillToPay`), budget spending from everyone's Money uploads (`budgetUse`), and savings jar totals (`jarTotals`). |
| `hooks.ts` | `useFinance` loads every finance table at once (they're small) and adds the starter budget (Groceries $400, Food delivery $250, Eating out $300) the first time. `useFinanceChange` runs a change and reloads. `parseAmount` and `dollars` for money in and out. |

Tables (migration `20270101000001_finance.sql`, tests `supabase/tests/finance.test.ts`): `finance_checking`, `finance_pay`, `finance_bills`, `finance_cards`, `card_statements` (sent from the Money app's Pay your cards: totals only), `finance_paid`, `savings_jars`, `finance_moves` (checking one-offs and money into or out of jars), `budget_lines`. Joint savings is separate from joint checking: jars never change the checking estimate.
