# Changelog

One entry per weekly release, newest first.

## 0.17.0: Calendar (2027-01-08)

**New tab: 📅 Calendar** (Kitchen moves to its Home card, like Meals).
- **Everything in one place:** events you add, plus what the app already knows: chores and cat care due (tick them off right there), dinners, packages arriving and returns due, note reminders, and cards and bills due. Chips show or hide each kind. Pay days and cat medicine aren't on it.
- **Phone:** Month (a dot per kind on each day; tap a day for its list), Week, and List (what's coming, day by day). ＋ adds an event: only a title is needed; a time or all day, who it's for, repeats (weekly, monthly, yearly) and a reminder on Home.
- **From an invite file:** an email invite or an event shared from Apple or Google Calendar (.ics): save it to Files and pick it, and the event fills in. Adding the same invite again updates it.
- **🎂 Dates to remember:** birthdays, anniversaries and other yearly dates, with "turns 61" when the year is known and how many days away. They show on the calendar and on Home (the day before too, if you like).
- **🏢 Office days:** each person sets home, 🚗 drive or 🚆 train, day by day, with a usual week to start from. Last-minute changes show for everyone right away: on the calendar, and on Home ("Sam's in the office today · 🚆 train").
- **iPad and computer:** the tabs become a side bar and the calendar opens as a dashboard: the week (or month, or a day) with times, and on the right today's jobs, 💊 cat meds as icons to tick, tonight's dinner, money this week (what's due, groceries and food delivery budgets) and what's coming up.

**Database:** run `supabase/migrations/20270108000001_calendar.sql` (safe to run twice).

## 0.16.0: Finance and dark mode (2027-01-01)

**New tab: 💰 Finance** (Settings moves to the ⚙️ on Home to make room).
- **🏦 Joint checking:** type today's balance once, and each person's pay (every week or every other week). It keeps an estimate: plus pay, plus or minus one-off money in or out, less what you mark paid. Monthly bills (rent, internet) and the joint part of each card have **Mark paid** for the month. Shows what's still to pay this month and what's left after.
- **💳 Cards:** whose, the day payment is due, autopay. The amount comes from the Money app (**📤 Send to Household Hub** in Pay your cards): the statement total split into 👪 from joint and 🔒 personal. **Mark paid** (all of it, only the joint part, or another amount) can take the joint part off checking. Cards due in the next 5 days show on Home.
- **📊 Budget:** starts with Groceries $400, Food delivery $250 and Eating out $300, each counted from a Money category from both Macs' uploads, with who spent what. Add, change or remove lines; look back or ahead a month.
- **🫙 Joint savings:** separate from checking and starting at $0. Make jars with a goal; 🪙 put money in (a coin drops in and the gold rises) or take it out. Each jar shows how much of its goal is saved.

**Dark mode:** Settings → Appearance: Light, Dark, or Like my phone (the default). Every screen, each phone remembering its own.

**Database:** run `supabase/migrations/20270101000001_finance.sql` (safe to run twice).

## 0.15.1: Money: hide cards, updated memos, quicker tags (2026-12-31)

- **Pay your cards:** ✕ hides a card you don't use; **Show hidden** brings it back. Remembered on each Mac.
- **Import a file again with memos:** if a statement you already imported now has memos (what each purchase was), the import offers to update them. Categories, notes, tags and splits stay.
- **Tags save right away** when you add (Enter, a comma, or clicking away) or remove one.
- **Save is always in view:** the fix panel scrolls on its own, with the save buttons pinned at the bottom.

## 0.15.0: Money: returns to track, new tiles, pay your cards (2026-12-31)

- **↩️ Returning this** on any purchase: all of it or how much. In a split purchase, tick ↩️ on the items going back (one item from an Amazon order). That part waits in Returns, not counted as spending, and the refund cancels it out when it comes.
- **Owed to me → Returns:** everything going back, how much, when it was refunded, and what's still waiting. **Mark refunded** for store credit or a gift card.
- **Overview tiles:** Total spending · Personal spending · Income · Investments · Not sorted.
- **💳 Pay your cards** at the bottom of Overview: set each card's closing day once, pick a statement (the last six, or the one still open), and see the total split into what to pay from the joint account (family) and from yours (personal), plus owed to you, returns and not sorted.
- Transactions can be filtered to a statement's dates (from Pay your cards).

## 0.14.0: Money: Venmo statements (2026-12-31)

- **Import Venmo's monthly CSV.** The bank only says "VENMO PAYMENT" or "VENMO CASHOUT"; Venmo's file now adds a note to those bank lines saying who and what for:
  - a payment from the bank: "Venmo to Jake: moving" (same amount, a few days before);
  - money moved into the bank: matched to the Venmo transfer of the same amount a few days before, with the payments it was made of, since the previous transfer or until they add up: "Venmo $1,000.00: Dec 10 Sister $300.00 “tickets” · Dec 9 Friend $700.00". If they don't add up exactly, it says so.
- Works whichever file you import first. Notes are ordinary notes you can edit; a note you wrote is never replaced. Notes can now be longer.
- Nothing is counted twice: the bank line counts, and Venmo's own lines for the same money are skipped. Payments made from your Venmo balance (never on the bank) are sorted from Venmo.

## 0.13.1: Money: save once or always (2026-12-29)

- Fixing a transaction now has two buttons: **Save just this one** changes only that purchase; **Save + always: Store → Category** also saves a rule to the shared store list and says how many others it changes. "Always" is no longer ticked for you.
- When Save is greyed out, it says why (pick a category).

## 0.13.0: Money: who pays what, and money owed to you (2026-12-29)

- **Filters:** Transactions can be filtered by whose (family or personal), tag and store, along with month, category, card and search. **Clear filters** resets them.
- **Who pays:** a bar adds up what's shown: 👪 Family (pay from the joint account), 🔒 Personal (from your own) and 🤝 Owed to you.
- **🤝 Someone owes me for this:** mark a purchase, or part of one, as owed by someone. That part isn't your spending or uploaded.
- **💵 Paid back:** mark money in (a Zelle or Venmo) as paid back by someone. It's put towards what they owe, oldest first, and you can change the amounts.
- **New tab: 🤝 Owed to me.** Each person, what they owe, what's been paid and when, and what's left (not paid, partly paid, paid). **Mark paid** for cash.

## 0.12.3: Money: Credits category, sort by amount (2026-12-27)

- **🎟️ Credits:** the card's own credits and offers (Peloton credit, Dining credit, "Offer:…") now go in their own category, which takes them off the family total. Each still shows the purchase it's for. A store's refund still comes off that purchase's category.
- **Sort transactions** by **Amount** or **Date**: click the column name, and again to flip.

## 0.12.2: Money: returns (2026-12-27)

- **↩️ Returns:** a new category for things you're sending back. It isn't counted in the budget, since the money comes back. Writing "return" in the Chase memo puts a purchase there by itself. The refund is matched to the return first and cancels it out, and the Overview shows how much in returns hasn't been refunded yet.

## 0.12.1: Money: credits, fees, split purchases, more cards (2026-12-27)

- **Money back** (statement credits, offers, refunds) is matched to the purchase it's for, on the same card in the two months before: Peloton credit → the Peloton charge, Dining credit → a recent dining purchase. It comes off that category. Guesses say "(guessed)"; open one to pick another purchase, or none.
- **Fees:** a new category. Annual membership fees, interest and late fees go there by themselves.
- **Amazon Prime** membership counts as Subscriptions, not Amazon shopping.
- **Split a purchase into items**, each with its own category and amount ("trash bags · Household · $11"); Chase's memo fills in the names. The rest stays in the purchase's category.
- **More cards:** Chase Sapphire, and Mastercard files (Debit and Credit columns).
- Tidier names for odd lines ("al.Nord*Product" → Al Nord Product, "Offer:New York Magazine" → New York Magazine).
- Fixed: "duplicate key … money_stores_name_once" the first time the app opened.

## 0.12.0: Money, a spending app for your Mac (2026-12-27)

**New: Money** 💸, a separate page that runs on each of your Macs (`npm run money`, see docs/money.md).
- **Import** Chase, Amex and bank CSVs, a whole year at once. Overlapping files are fine; lines already in are skipped. Card payments are skipped, the bank's credit card payments are ignored (already counted from the cards), Target card payments count as Target, and paychecks stay local.
- **Sorting** by your shared store list (TJMaxx and its many spellings, DoorDash and Toast purchases, PayPal…). **To sort** shows the rest; tick **Always** once and every past and future match is sorted, on both Macs. Venmo, Zelle, PayPal and Wawa are always asked.
- **Personal** purchases stay out of the family budget, and **tags** (#Mom, #gift) total what went to whom.
- **Overview:** by month and category, family / personal / both, and the stores you watch (TJMaxx, HomeGoods). **Stores** and **Tags** screens too.
- **Upload** sends one total per category per month to the Household Hub, all new or changed months at once. Transactions, notes, personal spending, tags and income never leave the Mac. **Back up** and **Restore** on the Import screen.

**Database:** run `supabase/migrations/20261227000001_money.sql` (safe to run twice).

**Behind the scenes:** 234 tests, including reading all three statement formats, sorting, totals, and the new tables' privacy.

## 0.11.0: Receipt scanner (2026-12-23)

**New: 📷 Scan a receipt** after shopping: in **Going shopping → ✓ Done shopping**, **Kitchen → Just shopped → From a receipt**, or **Food spending → Add a grocery trip**.
- Take or choose a photo (up to 3 for a long receipt). Gemini reads the store, day, total, tax and every line, turned into plain names ("ORG BABY SPINACH 5OZ" → Baby spinach). Card numbers are skipped.
- **Check it:** fix the store, day or total; a green ✓ says when the lines add up. Each line shows where it goes: **on list**, **restock**, **kitchen**, **cats: bought** or **skip**. Tap a line to fix its name, what it is, or where it's kept (fridge, freezer…). Untick anything you don't want put away.
- **One save does it all:** the trip goes into food spending, food goes into the Kitchen (restocking what you have), the shopping list is ticked off, and cat litter or food is counted in Cats. **Undo** puts it all back.
- **Food spending** marks scanned trips with 🧾 and the number of items; tap one to see the receipt photo and what went on groceries, household, cats and tax. Photos are private to your household.
- **Delivery and eating out:** **Scan receipt** on the meal fills in where from and the cost with tip.
- Typing the total yourself still works. With Gemini off (now **Settings → Gemini**, which covers notes and receipts), the scan buttons are hidden.

**Database:** run `supabase/migrations/20261223000001_receipts.sql` (safe to run twice), and add the `read-receipt` edge function (docs/setup.md step 9).

**Behind the scenes:** 219 tests, including reading and checking receipts, matching lines to the list, kitchen and cat supplies, the function, and the new columns' and photos' privacy.

## 0.10.0: Meal planning and food spending (2026-12-14)

**New: Meals** 🍽️, in Kitchen (now **Food · Meals · Recipes** at the top)
- **Plan the week:** breakfast, lunch, dinner and snacks for each day, each with as many things as you like (French toast + kale smoothie). Each thing is for both of you or just one. When you each eat something different, it shows as 👥 **Own meals**. Move between weeks with the arrows; **Copy last week** fills in what you had (not who cooked or costs) around anything already planned.
- **Instead of cooking:** 🛵 Delivery or 🍽️ Eating out (where from, the cost, who paid or split), ♻️ Leftovers, 👥 Own meals, or Skipped.
- **Who cooked:** tap one face or both. The bar at the top of Meals counts this week or month. Cooking together counts for both; delivery, eating out and leftovers don't.
- **Meal log:** the last 7 dinners at a glance, then day by day with who cooked or paid. Filter by person; tap a meal to fix it.
- **Recipes:** every meal, most eaten first. Only the name is needed ("Cereal" is fine). Cook time, effort, ingredients (✓ if it's in the kitchen now), notes or a link are optional. **Meal prep:** a recipe that makes 3 meals offers to put the leftovers in the next free lunches and dinners.
- Typing a new meal when planning saves it to Recipes, with a picture guessed from its name.

**New on Home**
- **Today's meals**, with the next one highlighted. Tap to change it or say who cooked.
- **Food spending** this month: groceries, delivery and eating out. Tap for every trip and order, or to add a grocery trip. Limits come later.

**Going shopping:** **✓ Done shopping** at the bottom asks for the receipt total and store, both optional (Skip saves nothing).

**Database:** run `supabase/migrations/20261216000001_meals.sql` (safe to run twice).

**Behind the scenes:** 202 tests, including who cooked, spending, copying a week, meal-prep leftovers, and the new tables' rules and privacy.

## 0.9.0: Cycle tracking (2026-12-14)

**New: Cycle** 🌙, at the bottom of Home
- **The card** says how many days until the next period (or which day of the period it is), the chance of ovulation today, and a **Today** tip on what to do and eat.
- **Its look follows the cycle:** cozy night during the period 🌙, fresh spring after it 🌱, bright sun around ovulation ☀️, flirty pink before the next one 💗. It turns slightly red when the period is late.
- **Quick buttons:** 🩸 period started, 🥚 ovulation, ❤️ sex, 🤕 symptoms. Tap for today; hold to pick another day. During a period they become symptom buttons (cramps, back ache, leg ache, headache, tired, ＋ for more, including mood). After 🩸 there's an Undo.
- **Cycle page** (**Details ›**): this cycle's days as a strip, average cycle, average period and next period, a day log (move day by day to fill in anything missed), and past cycles. Tap a past cycle to change its dates or mark the start as an estimate.
- **It learns:** predictions use the last 6 cycles, newer ones weighing more, so a change in rhythm shows up within a cycle or two. Estimated starts and missed months are shown but left out of the averages. Logged ovulations are used too.
- Cycle data is never sent to the AI.

**Database:** run `supabase/migrations/20261215000001_cycle.sql` (safe to run twice).

**Behind the scenes:** 184 tests, including predictions checked against a real year of history, and the new tables' rules and privacy in the database.

## 0.8.0: Chore board, three shopping lists, fixes (2026-12-14)

**New: Chores**
- **Who's done what** at the top of Chores: a bar split by person, in your colours, counting this week's chores (or this month's), with effort points underneath. Cat care chores count; medicine doses don't.
- **Chore log** 📋 (the button under it): the last 4 weeks as bars, then every chore logged, grouped by day, with who did it. Filter by person. Tap an entry to change who did it or undo it. **Show 4 more weeks** goes further back.
- **Task board** replaces Suggested / Coming up: every chore, most urgent first, showing minutes and effort. Filters **⏱️ I have 15 minutes** and **🪶 Easy only** (effort 3 or less) are remembered on your phone, and a line underneath says what they hid. Chores with no time set are left out of "I have 15 minutes", so add a time under Manage to include them.

**New: Shopping**
- **Three shopping lists** under Notes → To buy:
  - 🛒 **Groceries**: the next shop.
  - ⚡ **Get soon**: shown on **Home** with a box to tick each one off.
  - ✨ **Wishlist**: would be nice, no rush.

  The ⇄ button moves something to another list.
- **Going shopping** (the green button on Groceries) shows groceries and get-soon items to tick off as they go in the cart. **Suggested** lists kitchen food that's out or running low, cat supplies on their last one, and things you've bought before. Tap **Add** to put one on the list. (More to come.)
- Notes pick the list from their words: "buy stamps today" or "batteries asap" → Get soon; "would be nice to get a plant stand" → Wishlist; anything else → Groceries. The quick note sheet says which list before you save.
- Home no longer lists every grocery item, only the get-soon ones.

**Fixes**
- **Number boxes** (like "Every 2 weeks" on a chore) are now plain number-keypad boxes, which iPhones handle reliably.
- **The app updates itself:** an iPhone home-screen app usually resumes instead of restarting, so it could keep running an old version for days after a fix. It now checks for a new version every time you come back to it, and reloads once it has one. (Check the version at the bottom of Settings → Bugs & ideas: it should say **v0.8.0**.)

**Database:** run `supabase/migrations/20261214000001_shopping_lists.sql` (safe to run twice). Everything already on the list becomes a grocery item.

**Behind the scenes:** 167 tests, including the three lists in the database, guessing a note's list, the shopping suggestions, counting chores per person and week, and the board filters.

## 0.7.1: Fixes (2026-12-12)

- **Set up cat care** failed with "null value in column time_of_day" (code 23502). When setup saved all the cat tasks at once, any detail a task didn't mention was sent as empty instead of its default. Fixed for cat tasks, supplies and kitchen items.
- **Automatic litter box:** it cleans itself, so it's left out of daily scooping and gets its own deep clean, **every month** (changeable in set up and Manage). The Cats tab says "Deep clean every 3–4 weeks · automatic every month".
- **Grooming cat by cat in set up:** nail trims and tooth brushing each have their own list of cats, so a cat with no teeth can be left out of brushing while still getting her nails done. (Manage → "Grooming, cat by cat" does the same later.)
- **Number boxes** (how often, minutes, supply counts) can be cleared and retyped: clearing "1" and typing "2" now gives 2, not 12. A number out of range is corrected when you leave the box.

No database changes.

## 0.7.0: Cats tab (2026-12-12)

**New**
- **Cats tab** 🐾 with your own pictures and a calm list: only ⏳ **Soon** and ⚠️ **Due** stand out; everything else is a quiet "in 5 days".
- **Daily scooping:** one task for all the boxes, shown like the medicine: who scooped, which day, for the last week. Tap an empty day to log it late.
- **Litter boxes:** deep cleans every 3–4 weeks for the gray, pink and automatic boxes.
- **Water, plates & feeder:** fountain every 2 weeks, plates weekly, automatic feeder refill weekly.
- **Grooming** (its own section): **nails** and **teeth** every 2 weeks for each cat, with the cat's picture on each row.
- **These are chores too:** they show on the Chores tab (and the Home chores card) as well, with their pictures.
- **Medicine:** today's morning and evening doses with the time and who gave them, so nobody doubles up; the last 7 days at a glance. **Time to order more** only appears 14 days after the last order.
- **Supplies:** litter boxes, dry food bags, wet food cases. **Opened a new one** counts down; the last one turns orange and goes on the shopping list. **Bought more** adds them back and ticks it off the list.
- **Home:** a banner for each dose that's due (one tap: ✓ Given), and a "Cats need" banner for a reorder or the last bag of food.
- **Photos for you and your cats:** Settings → You → **Add photo**, and Cats → **Change picture** → **Add photo** (camera or photo library, like the kitchen). **Retake** or **Remove photo** any time. They show everywhere your picture does: dose and scooping history, the Cats tab, grooming rows, members.
- **Set up** is filled in with your routine (daily scooping, 3 litter boxes, 4 boxes of litter, 4 bags of dry food, 6 cases of wet food, medicine twice a day). Cat chores from the Chores tab can show on the Cats tab too (an existing scooping chore is used instead of a new one). Everything can be changed under **Manage**, including **grooming cat by cat** (e.g. no tooth brushing for a cat without teeth).

**Database:** run `supabase/migrations/20261212000001_cat_care.sql`, then `supabase/migrations/20261213000001_profile_photos.sql` (both safe to run twice).

**Behind the scenes:** 145 tests, including private photo storage per household, including the 3–4 week window, dose and scooping history, when to show the reorder, which picture each task gets, supplies, and the set-up plan.

## 0.6.0: Packages, returns, links, bugs & ideas (2026-12-11)

**New**
- **Packages** 📦: paste a tracking number or link, or write "ordered cat food, arriving Thursday". UPS, USPS, FedEx and DHL numbers get a **Track** button. On the delivery day a banner on Home shows it with **Track** and **✓ Got it**; until then it's in an **On the way** banner. Shared with everyone, unless it sounds like a present.
- **Returns** ↩️: "return water bottle to Amazon at Whole Foods by Feb 1" becomes "Return water bottle to Amazon", due Feb 1, drop-off at Whole Foods, with a banner from Jan 29 until you tick **Returned**.
- **Links in any note:** they're tappable, the first one gets its own button, and you can add or change it under **Edit**. Only web links are allowed.
- **Settings → Bugs & ideas:** write down something that's wrong (and where) or an idea. Shared with the household; tick off when fixed. **Copy list** copies the open ones, ready to paste into a Claude session. Bugs note the app version and iOS version.
- The app version is shown at the bottom of Bugs & ideas.

**Database:** run `supabase/migrations/20261211000001_packages_links_feedback.sql` (safe to run twice).

**Gemini:** paste the new `supabase/functions/sort-note/index.ts` into the `sort-note` function and deploy, so Gemini knows about packages and returns. Until then, the app's own rules still spot them.

**Behind the scenes:** 122 tests, including tracking numbers by carrier, links that aren't web links being refused, and the return example.

## 0.5.0: Notes, reminder banners and the shopping list (2026-12-08)

**New**
- **Quick note** on Home (and **New** on the Notes tab): dump anything in one box. Chips show how it'll be sorted (kind, who sees it, which day it shows up); tap to change. Add a photo if you like.
- **Sorted for you:** reminders, to-dos, things to buy, gift ideas, money owed, packing and thoughts. Dates in plain words are understood ("this weekend", "next month", "Christmas", "Dec 20"). With Gemini on, each note also gets a short title, an icon and a checklist ("Buy bread", "Tell him to bring a controller").
- **Who sees it:** things to buy and home to-dos are for everyone; the rest is just you. Gift ideas are always private.
- **Banners on Home** for what's due, with **✓ Done** and **💤 Snooze** (tomorrow, this weekend, next week). Gift ideas show two weeks early; packing and shopping a day early.
- **Notes tab:** search everything (done notes too), filter by kind, Coming up or Done, grouped by day. Each note has its checklist, photo, snooze, edit and delete.
- **Shopping list** (one, shared): shared notes add their items to it; add more by hand; tick things off. A **To buy** banner on Home.
- **Settings → Notes:** turn Gemini sorting on or off for your phone, with what it means for privacy.

**Database:** run `supabase/migrations/20261208000001_notes_and_shopping.sql` (safe to run twice).

**Gemini (optional):** deploy the `sort-note` edge function and add the `GEMINI_API_KEY` secret. Steps in `docs/setup.md`, section 9. Without it, the app's own rules sort notes.

**Behind the scenes:** 107 tests, including the sorting rules on real examples, private notes and their photos staying private, and the edge function.

## 0.4.0: Kitchen inventory (2026-12-07)

**New**
- **Kitchen tab** with six places to tap into: Fridge, Freezer, Pantry, Spice rack, Fruits & veggies, Other. Each has a little drawing, a count, and a warning when something should be used soon.
- **Just shopped:** type each item and press return ("2 salmon" adds two), pick from suggestions, or paste a whole list. Icons, places and shelf life are filled in from about 200 common groceries; fish and meat get a Fridge / Freezer switch. Buying something you already have restocks it.
- **Photos** for any item, from the camera or library; retake any time. Shrunk to about 100 KB and private to your household.
- **Each item:** how much is left (Full, Half, Low, Out), packs (×2), "Finished one", freshness ("Use within 3 days", "Check it"), and editable details.
- **Use soon** on the Kitchen tab and on Home.

**Database:** run `supabase/migrations/20261207000001_kitchen.sql`, then `20261207000002_food_photos_storage.sql`. Both are safe to run twice.

**Behind the scenes:** 75 tests, including list parsing, restocking, freshness rules, and photo privacy between households.

## 0.3.0: Log chores, suggested chores, icons and pictures (2026-12-06)

**New**
- **Log a chore:** type part of a name ("clean pink" → "Clean pink litter box"), tap it, choose who did it and when (just now or earlier), then **Log it**. It only finds existing chores; new ones go under **Manage chores**.
- **Suggested chores** replace the starter list: chores due or overdue for how often they should be done, most overdue first. The rest are under **Coming up**.
- **Manage chores** page (A–Z) for adding, editing and removing chores.
- **Chore icons:** each chore has an emoji, guessed from its name until you pick one. Shown in a bubble coloured by status, and smaller on Home.
- **Pictures:** pick an emoji picture for yourself (Settings → You). Cats get a drawn face with their coat (tortie, calico, orange, black, gray, white, tuxedo, Siamese).
- **Home:** your picture, a time-of-day emoji, and the cats in the Household card.
- **A softer look:** rounded font, warm cream background, rounder cards, a pill on the active tab, a little bounce when you tick a chore.

**Removed:** the starter chores list.

**Database:** run `supabase/migrations/20261206000001_icons_and_avatars.sql`. It adds `tasks.icon`, `members.avatar` and `pets.avatar`, and rebuilds the `task_status` view to include the icon.

**Behind the scenes:** 48 tests, including search ("clean pink"), icon guessing, and saving icons and pictures in the database.

## 0.2.0: Home Screen app + chores (2026-12-05)

Week 2's app polish and week 3's chores. Weather moves later.

**New**
- **Installable app:** proper icon and name ("Household") on the iPhone Home Screen; opens full-screen without Safari's bars; the app's own files are cached, so it opens instantly.
- **Bottom tab bar:** Home · Chores · Settings, built from a module registry (`src/app/modules.ts`).
- **Chores tab:**
  - Every chore with how often, effort (1–10) and minutes.
  - Status ("Overdue by 3 days", "Due today", "Done today · Sam"), sorted by priority.
  - One-tap **Done** with **Undo**.
  - Add, edit and remove chores, and a starter list of 9 common chores.
- **Home:** a Chores card listing the top 3 to do now.

**Database:** run `supabase/migrations/20261205000001_tasks.sql`. It adds `tasks`, `task_completions`, `events` (written automatically when a chore is done or undone) and the `task_status` view.

**Behind the scenes**
- 41 tests: scheduling rules (including the plan's bedsheets example = priority 2.0), chores database rules, and households kept apart.
- Each tab loads only when first opened.

## 0.1.1: Week 1 fixes (2026-12-04)

- Database: new migration `20261204000002_table_grants.sql` grants logged-in users access to the week 1 tables. Newer Supabase projects don't do this automatically.
- Error messages from the database now show their real text instead of "[object Object]".
- Hosting moved to Cloudflare Workers static assets (`wrangler.jsonc`).

## 0.1.0: Week 1 (2026-12-04)

**New**
- Log in with email and password; iPhone Keychain suggests and saves the password. (An emailed-code login was tried first and dropped the same day; see `docs/decisions/0003-login-with-password.md`.)
- Start a household, or join one with an 8-character invite code.
- Home: greeting, household members.
- Settings: rename household, invite code with Copy, members, add pets.
- Database: `households`, `members`, `pets`, with row-level security so each household only sees its own data.

**Behind the scenes**
- React + Vite + TypeScript + Tailwind; Supabase; Cloudflare Workers static hosting (`wrangler.jsonc`).
- 18 tests: login helpers, login screen, and database rules (create, join, wrong code, pets, a child without a login, households kept apart, logged-out visitors blocked).
- Docs: `docs/setup.md`, `docs/architecture.md`, decisions 0001 to 0003.
