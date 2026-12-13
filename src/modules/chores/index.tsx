import { Route, Routes } from 'react-router-dom'
import { ChoreFormScreen } from './ChoreForm'
import { ChoreLogScreen } from './ChoreLogScreen'
import { ChoresScreen } from './ChoresScreen'
import { ManageChores } from './ManageChores'

/** The Chores tab owns everything under /chores. */
export default function ChoresModule() {
  return (
    <Routes>
      <Route index element={<ChoresScreen />} />
      <Route path="log" element={<ChoreLogScreen />} />
      <Route path="manage" element={<ManageChores />} />
      <Route path="new" element={<ChoreFormScreen />} />
      <Route path=":taskId" element={<ChoreFormScreen />} />
    </Routes>
  )
}
