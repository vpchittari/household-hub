import { Route, Routes } from 'react-router-dom'
import { MealLog } from './MealLog'
import { MealsScreen } from './MealsScreen'
import { ReceiptScreen } from './ReceiptScreen'
import { RecipeForm, RecipesScreen } from './Recipes'
import { SpendingScreen } from './SpendingScreen'

/** Meals owns everything under /kitchen/meals (shown inside the Kitchen tab). */
export default function MealsModule() {
  return (
    <Routes>
      <Route index element={<MealsScreen />} />
      <Route path="log" element={<MealLog />} />
      <Route path="recipes" element={<RecipesScreen />} />
      <Route path="recipes/:mealId" element={<RecipeForm />} />
      <Route path="spending" element={<SpendingScreen />} />
      <Route path="receipt" element={<ReceiptScreen />} />
    </Routes>
  )
}
