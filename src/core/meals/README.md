# core/meals

Data and rules for meal planning. The screens are in `src/modules/meals`.

- `hooks.ts`: the meal library, the plan for a date range, saving a meal slot (upsert; an empty slot is deleted), planning many at once (copy a week, meal-prep leftovers), grocery trips.
- `plan.ts`: no React. Weeks (Monday first), the next meal by the clock, what a slot says, "own meals", who cooked (`cookTally`), food spending, money parsing, copying a week, meal-prep targets, matching ingredients to food in stock.
- `icons.ts`: a guessed emoji from a meal's name.

Slots store their items as JSON (`MealItem` in `src/lib/database.types.ts`): the meal's id and name (kept if the meal is deleted), icon, who it's for, and whether it's meal-prep leftovers.
