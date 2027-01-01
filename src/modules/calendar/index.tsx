import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Dashboard } from './Dashboard'
import { DatesScreen } from './Dates'
import { OfficeDays } from './OfficeDays'
import { PhoneCalendar } from './PhoneCalendar'

/** Wide screens (iPad landscape, computer) get the dashboard. */
function useWide() {
  const query = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/** The Calendar tab owns everything under /calendar. */
export default function CalendarModule() {
  const wide = useWide()
  return (
    <Routes>
      <Route index element={wide ? <Dashboard /> : <PhoneCalendar />} />
      <Route path="office" element={<div className="mx-auto max-w-md space-y-4"><OfficeDays /></div>} />
      <Route path="dates" element={<div className="mx-auto max-w-md space-y-4"><DatesScreen /></div>} />
    </Routes>
  )
}
