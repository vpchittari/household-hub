import { Route, Routes } from 'react-router-dom'
import { CycleScreen } from './CycleScreen'

/** The Cycle module owns everything under /cycle. */
export default function CycleModule() {
  return (
    <Routes>
      <Route index element={<CycleScreen />} />
    </Routes>
  )
}
