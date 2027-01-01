import { Route, Routes } from 'react-router-dom'
import { BudgetScreen } from './Budget'
import { CardsScreen } from './Cards'
import { CheckingScreen } from './Checking'
import { FinanceHome } from './FinanceHome'
import { SavingsScreen } from './Savings'

/** The Finance tab owns everything under /finance. */
export default function FinanceModule() {
  return (
    <Routes>
      <Route index element={<FinanceHome />} />
      <Route path="checking" element={<CheckingScreen />} />
      <Route path="cards" element={<CardsScreen />} />
      <Route path="budget" element={<BudgetScreen />} />
      <Route path="savings" element={<SavingsScreen />} />
    </Routes>
  )
}
