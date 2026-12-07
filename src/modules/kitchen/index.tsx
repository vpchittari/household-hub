import { Route, Routes } from 'react-router-dom'
import { FoodDetailScreen } from './FoodDetail'
import { JustShopped } from './JustShopped'
import { KitchenScreen } from './KitchenScreen'
import { PlaceScreen } from './PlaceScreen'

/** The Kitchen tab owns everything under /kitchen. */
export default function KitchenModule() {
  return (
    <Routes>
      <Route index element={<KitchenScreen />} />
      <Route path="add" element={<JustShopped />} />
      <Route path="item/:itemId" element={<FoodDetailScreen />} />
      <Route path=":place" element={<PlaceScreen />} />
    </Routes>
  )
}
