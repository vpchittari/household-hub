import { Route, Routes } from 'react-router-dom'
import { ChoreFormScreen } from './ChoreForm'
import { ChoresScreen } from './ChoresScreen'
import { ManageChores } from './ManageChores'

/** The Chores tab owns everything under /chores. */
export default function ChoresModule() {
  return (
    <Routes>
      <Route index element={<ChoresScreen />} />
      <Route path="manage" element={<ManageChores />} />
      <Route path="new" element={<ChoreFormScreen />} />
      <Route path=":taskId" element={<ChoreFormScreen />} />
    </Routes>
  )
}
