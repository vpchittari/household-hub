import { Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { enabledModules } from '../../app/modules'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers, usePets } from '../../core/household/hooks'
import { MemberAvatar, PetAvatar } from '../../ui/Avatars'
import { Card } from '../../ui/Card'
import { MemberChip } from '../../ui/MemberChip'
import { greeting, greetingEmoji } from './greeting'

/**
 * The daily landing page: a greeting, then each module's banners (see
 * `HomeBanner` in module.ts; Notes puts the quick-note button and due
 * reminders there), then one card per module that offers one (`HomeCard`),
 * then the household and the cats, then any `HomeFooter` (the cycle card).
 */
export default function HomeScreen() {
  const { member, household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const pets = usePets(household.id)
  const now = new Date()
  const otherAdults = members.data?.filter((m) => m.role === 'adult' && m.id !== member.id) ?? []

  return (
    <>
      <div className="flex items-center gap-3 pt-2">
        <MemberAvatar member={member} size="lg" />
        <div className="min-w-0">
          <p className="text-sm text-stone-500">
            {household.name} {greetingEmoji(now)}
          </p>
          <h1 className="text-2xl leading-tight font-bold">
            {greeting(now)}, {member.display_name}
          </h1>
        </div>
        <Link to="/settings" aria-label="Settings" className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-stone-600 shadow-soft ring-1 ring-stone-900/5">
          <Settings aria-hidden className="size-5" strokeWidth={1.75} />
        </Link>
      </div>

      {enabledModules.map(({ id, HomeBanner }) =>
        HomeBanner ? (
          <Suspense key={id} fallback={null}>
            <HomeBanner />
          </Suspense>
        ) : null,
      )}

      {enabledModules.map(({ id, HomeCard }) =>
        HomeCard ? (
          <Suspense key={id} fallback={null}>
            <HomeCard />
          </Suspense>
        ) : null,
      )}

      <Card title="Household 🏡">
        <div className="flex flex-wrap gap-2">
          {members.data?.map((m) => <MemberChip key={m.id} member={m} />)}
        </div>
        {pets.data && pets.data.length > 0 && (
          <ul aria-label="Cats" className="mt-4 flex flex-wrap gap-4">
            {pets.data.map((p) => (
              <li key={p.id} className="flex flex-col items-center gap-1 text-sm font-medium">
                <PetAvatar pet={p} size={52} />
                {p.name}
              </li>
            ))}
          </ul>
        )}
        {members.isSuccess && otherAdults.length === 0 && (
          <p className="mt-3 text-sm text-stone-600">
            Just you so far. Share the invite code from{' '}
            <Link to="/settings" className="font-semibold text-brand-700 underline">
              Settings
            </Link>{' '}
            so your partner can join.
          </p>
        )}
      </Card>

      {enabledModules.map(({ id, HomeFooter }) =>
        HomeFooter ? (
          <Suspense key={id} fallback={null}>
            <HomeFooter />
          </Suspense>
        ) : null,
      )}
    </>
  )
}
