import { Suspense } from 'react'
import { Link } from 'react-router-dom'
import { enabledModules } from '../../app/modules'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { Card } from '../../ui/Card'
import { MemberChip } from '../../ui/MemberChip'
import { greeting } from './greeting'

/**
 * The daily landing page: a greeting, then one card per module that offers
 * one (see `HomeCard` in each module's module.ts), then the household.
 * Coming: weather, overdue banners (week 5), cat banners (week 6).
 */
export default function HomeScreen() {
  const { member, household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const otherAdults = members.data?.filter((m) => m.role === 'adult' && m.id !== member.id) ?? []

  return (
    <>
      <div className="pt-2">
        <p className="text-sm text-stone-500">{household.name}</p>
        <h1 className="text-2xl font-bold">
          {greeting(new Date())}, {member.display_name}
        </h1>
      </div>

      {enabledModules.map(({ id, HomeCard }) =>
        HomeCard ? (
          <Suspense key={id} fallback={null}>
            <HomeCard />
          </Suspense>
        ) : null,
      )}

      <Card title="Household">
        <div className="flex flex-wrap gap-2">
          {members.data?.map((m) => <MemberChip key={m.id} member={m} />)}
        </div>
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
    </>
  )
}
