import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../core/auth/AuthProvider'
import { useMembership } from '../core/household/hooks'
import { HouseholdProvider } from '../core/household/HouseholdContext'
import { ErrorText } from '../ui/ErrorText'
import { LoadingScreen } from './screens/LoadingScreen'

/**
 * Route guards decide which screen you can be on:
 *   logged out                     -> /login
 *   logged in, no household yet    -> /welcome
 *   logged in with a household     -> the app
 */

export function RequireLoggedOut() {
  const { loading, user } = useAuth()
  if (loading) return <LoadingScreen />
  return user ? <Navigate to="/" replace /> : <Outlet />
}

export function RequireNoHousehold() {
  const { loading, user } = useAuth()
  const membership = useMembership()
  if (loading || (user && membership.isPending)) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (membership.error) return <ErrorText error={membership.error} />
  return membership.data ? <Navigate to="/" replace /> : <Outlet />
}

export function RequireHousehold() {
  const { loading, user } = useAuth()
  const membership = useMembership()
  if (loading || (user && membership.isPending)) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (membership.error) return <ErrorText error={membership.error} />
  if (!membership.data) return <Navigate to="/welcome" replace />
  return (
    <HouseholdProvider value={membership.data}>
      <Outlet />
    </HouseholdProvider>
  )
}
