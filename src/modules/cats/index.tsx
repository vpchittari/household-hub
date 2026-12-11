import { Route, Routes } from 'react-router-dom'
import { CareSetupScreen } from './CareSetup'
import { CatsScreen } from './CatsScreen'
import { CareTaskFormScreen, ManageCare, SupplyFormScreen } from './ManageCare'

/** The Cats tab owns everything under /cats. */
export default function CatsModule() {
  return (
    <Routes>
      <Route index element={<CatsScreen />} />
      <Route path="setup" element={<CareSetupScreen />} />
      <Route path="manage" element={<ManageCare />} />
      <Route path="task/:taskId" element={<CareTaskFormScreen />} />
      <Route path="supply/:supplyId" element={<SupplyFormScreen />} />
    </Routes>
  )
}
