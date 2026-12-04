import { Route, Routes } from 'react-router-dom'
import { ChoreList } from './ChoreList'
import { ChoreFormScreen } from './ChoreForm'
import { StarterScreen } from './StarterScreen'

/** The Chores tab owns everything under /chores. */
export default function ChoresModule() {
  return (
    <Routes>
      <Route index element={<ChoreList />} />
      <Route path="new" element={<ChoreFormScreen />} />
      <Route path="starter" element={<StarterScreen />} />
      <Route path=":taskId" element={<ChoreFormScreen />} />
    </Routes>
  )
}
