# Money: the local spending app

A separate web page that runs on your own Mac. It reads your bank and card statements (CSV files), sorts every purchase into a category, shows where the money went, and uploads **one total per category per month** to the Household Hub for budgeting.

**What stays on the Mac:** every transaction, store names, notes, personal spending, tags and income. They're kept in the browser (IndexedDB) and are never uploaded or committed to git.
**What's shared** (in the household database): the store list (spellings and usual category, so both Macs sort the same way) and each person's monthly family totals.

## One-time setup (each Mac)

1. In Supabase, run `supabase/migrations/20261227000001_money.sql` once (SQL Editor → New query → paste → Run). Safe to run twice.
2. Install [Node.js](https://nodejs.org) 22 or newer (the LTS installer).
3. Get the code: `git clone https://github.com/vpchittari/household-hub.git`, or download it from GitHub as a ZIP and unzip it.
4. In Terminal:

```bash
cd household-hub
npm install
```

5. Make a file called `.env.local` in the `household-hub` folder with the same two values the Household Hub uses (docs/setup.md step 4):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Never put the secret or service_role key here.

## Each time

```bash
cd household-hub
npm run money
```

Open http://localhost:4300 and log in with your Household Hub email and password. Press Ctrl+C in Terminal to stop it. To get updates: `git pull`, then `npm install`.

## How to use it

1. **Import:** drop in CSV files. Chase (Transaction Date, Post Date, Description, Category, Type, Amount, Memo), Amex (Date, Description, Amount), Mastercard (Transaction Date, Posted Date, Card No., Description, Category, Debit, Credit) and the bank export (summary lines at the top are skipped) are recognized by their columns. For Chase, pick Prime, Reserve or Sapphire once; it's remembered by the card's last 4 digits in the file name. A whole year at once is fine, and overlapping files are fine: lines already imported are skipped. Downloaded a file again after writing memos (what each purchase was) in Chase? Import it again: it offers to **update the memo** on the ones already here, leaving your categories, notes, tags and splits alone.
   - **Venmo** (Me → Settings → Statements → a month → Download CSV): the bank only says "VENMO PAYMENT" or "VENMO CASHOUT", so Venmo's file adds a note to those bank lines saying who and what for. A payment from the bank gets "Venmo to Jake: moving". Money moved into the bank is matched to the Venmo transfer of the same amount a few days before, and the payments it was made of (since the previous transfer, or until they add up) are listed: "Venmo $1,000.00: Dec 10 Sister $300.00 “tickets” · Dec 9 Friend $700.00". It works whichever file you import first. The notes are ordinary notes you can edit, and a note you wrote is never replaced. The bank line is what counts; Venmo's own lines for the same money are skipped ("counted on the bank"). Payments made from your Venmo balance never reach the bank, so those are sorted from Venmo.
   - Card payments on the cards themselves are skipped. On the bank, credit card payments are **ignored** (already counted from the cards), Target card payments count as **Target**, and paychecks are **income** (never uploaded).
2. **To sort:** anything the app can't place. Pick a category, then **Save just this one** (only this purchase) or **Save + always** (saves a rule to the shared store list, which also sorts every past and future match there, on both Macs). Stores like Venmo, Zelle, PayPal and Wawa are **always asked**.
3. **Money back:** statement credits, offers and refunds on a card are matched to the purchase they're for: on the same card, up to two months before, by a word in common or the same amount. The card's own credits ("PELOTON CREDIT", "DINING CREDIT", "Offer:New York Magazine") go in **🎟️ Credits**, which takes them off the family total; a store's refund comes off the purchase's own category. Either way it counts as personal if the purchase was. The guess says "(guessed)"; open the credit to pick a different purchase, or none and a category.
4. **Returns:** tick **↩️ Returning this** on a purchase (all of it, or type how much), or split it into items and tick ↩️ on the ones going back. That part is in **Returns**, not counted in the budget, until the refund comes; the refund on the card is matched to it and cancels it out. Writing "return" in the Chase memo marks the whole thing. **Owed to me → Returns** shows what's still waiting for its money; **Mark refunded** notes a refund that isn't on the card (store credit, a gift card).
5. **Fees and Prime:** annual membership fees, interest and late fees sort into **Fees** on their own; the Amazon Prime membership ("AMAZON PRIME*…") into **Subscriptions**.
6. **Split a purchase** (Amazon orders, say): open it, **✂️ Split into items**, and give items their own category and amount ("trash bags · Household · $11"). Chase's memo fills in the item names. Whatever's left stays in the purchase's category. Totals and uploads use the items.
7. **Personal and tags:** in any transaction, choose **🔒 Personal** to keep it out of the family budget, and add tags like `#Mom` to see what went to whom (**Tags**).
8. **Transactions:** filter by month, category, card, whose (family or personal), tag or store, or search. The bar above the list adds up what's shown: **👪 Family** (pay it from the joint account), **🔒 Personal** (from your own) and **🤝 Owed to you**. Click **Date** or **Amount** at the top of the list to sort by it; click again to flip.
9. **Owed to me:** when you pay for someone, open the purchase and tick **🤝 Someone owes me for this**: who, and how much (all of it, or part, like half a dinner). That part isn't your spending. When they pay you back (a Zelle or Venmo in), pick **💵 Paid back** and who sent it: it's put towards what they owe, oldest first, and you can change the amounts. The **🤝 Owed to me** tab shows each person: what they owe, what's been paid and when, and what's left. **Mark paid** notes money given back another way, like cash.
10. **Overview:** month or year, family / personal / both, by month and by category, and the stores you're watching (TJMaxx, HomeGoods). Click a category to see its purchases.
   - Tiles: total spending (family and personal), personal, income, investments, and what's not sorted yet.
   - **💳 Pay your cards** (at the bottom): type each card's closing day once (it's on the statement: 22 for "11/23 – 12/22"). **✕** hides a card you don't use (**Show hidden** brings it back). For the last statement, any of the last six, or the one still open, it shows the total split into **👪 from joint** (family), **🔒 from yours** (personal), **🤝 owed to you**, **↩️ returns** and **❓ not sorted** (click to sort those). The parts add up to the statement total. **📤 Send to Household Hub** sends each shown card's last three closed statements (totals and the split only) so the phones' Finance tab shows what's due.
11. **Upload:** each month's family totals. **Upload all** does every new or changed month at once. Uploading a month again replaces it. Unsorted purchases count as **Other** until sorted.
12. **Back up** (Import screen) now and then: clearing the browser's data deletes the transactions. **Restore** brings a backup back.

Sorting order: your fix → "return" in the memo → fees and Prime → bank rules → the store list (spellings) → the store's category → the app it was paid through (DoorDash → Food Delivery, Toast → Dining) → Chase's own category → To sort. Money back then follows the purchase it's for.

Code: `money/` (the page) and `src/core/money/` (reading files and sorting, tested).
