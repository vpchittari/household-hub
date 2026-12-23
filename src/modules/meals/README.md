# Meals module

Meal planning, who cooked, and food spending. It has no tab: it lives inside **Kitchen** (Food · Meals · Recipes, see `src/modules/kitchen/KitchenTabs.tsx`), under `/kitchen/meals`. Its Home cards come right after Notes'.

| Screen | Path | File |
| --- | --- | --- |
| Home: today's meals, then food spending | (Home page) | `HomeCard.tsx` |
| Meals: who cooked, the week's plan, Copy last week | `/kitchen/meals` | `MealsScreen.tsx` |
| Meal log: last 7 dinners, then day by day | `/kitchen/meals/log` | `MealLog.tsx` |
| Recipes: every meal, most eaten first | `/kitchen/meals/recipes` | `Recipes.tsx` |
| One meal and its optional recipe | `/kitchen/meals/recipes/:mealId` (`new` to add) | `Recipes.tsx` |
| Food spending for a month | `/kitchen/meals/spending` | `SpendingScreen.tsx` |
| Scan a grocery receipt | `/kitchen/meals/receipt` (`state.back`: where Done goes) | `ReceiptScreen.tsx` |

Shared pieces: `SlotSheet.tsx` (plan or change one meal), `TripSheet.tsx` (a grocery trip's total and store, also used by Notes → Going shopping), `SpendingBar.tsx`, `shared.tsx` (the recent plan, avatars, day names).

**A day has four meals:** breakfast, lunch, dinner, snacks. Each holds one or more things from the meal library (French toast + kale smoothie). Each thing is for **Both** or just one person. When nobody shares anything (cereal for one, eggs for the other) it shows as 👥 **Own meals**. Instead of cooking, a meal can be 🛵 **Delivery** or 🍽️ **Eating out** (where from, cost, who paid or split), ♻️ **Leftovers**, or 👥 **Own meals**. **Skipped** is next to who cooked.

**Picking a meal:** your meals, most eaten in the last 12 weeks first. Type to search; a new name is added to the library (with a guessed emoji, `core/meals/icons.ts`).

**Who cooked:** tap one face or both. Cooking together counts for both. Delivery, eating out, leftovers and reheated meal prep don't count.

**Meal prep:** a recipe that "makes 3" offers to put its leftovers in the next free lunches and dinners (♻️).

**Copy last week** copies what was on (not who cooked or costs), skipping skipped meals and anything already planned.

**Recipes:** only the name is needed. Cook time, effort (1–10, like chores), ingredients (one per line; ✓ marks ones in the kitchen now), notes or a link, and "makes" are optional.

**Food spending** = grocery trips + delivery + eating out, for the month. Grocery totals come from **Done shopping** at the end of Going shopping (total and store both optional; Skip saves nothing) or **Add a grocery trip**. Limits come later.

**Receipts:** 📷 buttons in Done shopping (`TripSheet`), Kitchen → Just shopped, and Food spending → Add a grocery trip open `ReceiptScreen`: photos (up to 3) → the `read-receipt` function (Gemini) → check and fix each line → one save logs the trip with its lines, tax and photos, puts food away, ticks off the shopping list and counts cat supplies, with Undo. On a Delivery / Eating out meal, **Scan receipt** in `SlotSheet` fills in the place and cost. All of it hides when Gemini is off on the phone. The logic is in `src/core/receipts/` (see its README).

**Tables:** `meals`, `meal_slots`, `grocery_trips` (`supabase/migrations/20261216000001_meals.sql`; a trip's `tax`, `items` and `receipt_paths` come from `20261223000001_receipts.sql`). Logic with no React is in `src/core/meals/plan.ts`.

**Coming:** shopping list from the week's plan, suggestions from what's in the kitchen and what you cook often, food tags (for the cycle tips).
