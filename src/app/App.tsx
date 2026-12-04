import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { env } from '../lib/env'
import { AuthProvider } from '../core/auth/AuthProvider'
import { RequireHousehold, RequireLoggedOut, RequireNoHousehold } from './guards'
import { Layout } from './Layout'
import { LoginScreen } from './screens/LoginScreen'
import { OnboardingScreen } from './screens/OnboardingScreen'
import { SetupNeededScreen } from './screens/SetupNeededScreen'
import HomeScreen from '../modules/home'
import SettingsScreen from '../modules/settings'

const queryClient = new QueryClient({
  defaultOptions: {
    // Data is "fresh" for 30 s; switching back to the app refetches anything older.
    queries: { staleTime: 30_000, retry: 1 },
  },
})

/** Routes. Each module is one screen under the Layout. */
export function App() {
  if (!env.ok) return <SetupNeededScreen missing={env.missing} />

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<RequireLoggedOut />}>
              <Route path="/login" element={<LoginScreen />} />
            </Route>
            <Route element={<RequireNoHousehold />}>
              <Route path="/welcome" element={<OnboardingScreen />} />
            </Route>
            <Route element={<RequireHousehold />}>
              <Route element={<Layout />}>
                <Route index element={<HomeScreen />} />
                <Route path="/settings" element={<SettingsScreen />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
