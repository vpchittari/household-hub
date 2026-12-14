import { lazy } from 'react'
import { UtensilsCrossed } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

/**
 * Meal planning. No tab of its own: it lives inside Kitchen (Food · Meals ·
 * Recipes), and its Home cards are today's meals and food spending.
 */
const meals: AppModule = {
  id: 'meals',
  label: 'Meals',
  path: '/kitchen/meals',
  icon: UtensilsCrossed,
  Screen: lazy(() => import('./index')),
  HomeCard: lazy(() => import('./HomeCard')),
  tab: false,
  enabled: true,
}
export default meals
