import { createContext, useContext, type ReactNode } from 'react'
import type { Membership } from './hooks'

const HouseholdContext = createContext<Membership | null>(null)

/**
 * Screens inside the app (past login and onboarding) always have a household.
 * The route guard puts it here so those screens can call useHousehold()
 * without handling the "not loaded / not joined" cases again.
 */
export function HouseholdProvider({ value, children }: { value: Membership; children: ReactNode }) {
  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>
}

export function useHousehold(): Membership {
  const value = useContext(HouseholdContext)
  if (!value) throw new Error('useHousehold must be used on a screen behind the household guard')
  return value
}
