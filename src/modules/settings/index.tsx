import { useState, type FormEvent } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useAddPet, useHouseholdMembers, usePets, useRenameHousehold } from '../../core/household/hooks'
import { signOut } from '../../core/auth/emailCode'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MemberChip } from '../../ui/MemberChip'
import { TextField } from '../../ui/TextField'

/** Household name, invite code, members, pets, and log out. */
export default function SettingsScreen() {
  const { household } = useHousehold()
  return (
    <>
      <h1 className="pt-2 text-2xl font-bold">Settings</h1>
      <HouseholdCard householdId={household.id} name={household.name} inviteCode={household.invite_code} />
      <MembersCard householdId={household.id} />
      <PetsCard householdId={household.id} />
      <Button variant="secondary" className="w-full" onClick={() => signOut()}>
        Log out
      </Button>
    </>
  )
}

function HouseholdCard({ householdId, name, inviteCode }: { householdId: string; name: string; inviteCode: string }) {
  const [draft, setDraft] = useState(name)
  const [copied, setCopied] = useState(false)
  const rename = useRenameHousehold(householdId)

  async function copyCode() {
    await navigator.clipboard?.writeText(inviteCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card title="Household">
      <form
        className="flex items-end gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          rename.mutate(draft)
        }}
      >
        <TextField label="Name" className="flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} />
        <Button type="submit" variant="secondary" busy={rename.isPending} disabled={draft.trim() === name}>
          Save
        </Button>
      </form>
      <ErrorText error={rename.error} />

      <div className="mt-4">
        <p className="text-sm font-medium text-stone-700">Invite code</p>
        <div className="mt-1 flex items-center gap-2">
          <code className="rounded-lg bg-stone-100 px-3 py-2 font-mono text-lg tracking-widest">{inviteCode}</code>
          <Button type="button" variant="ghost" onClick={copyCode}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="mt-1 text-sm text-stone-500">Your partner types this after their first login to join.</p>
      </div>
    </Card>
  )
}

function MembersCard({ householdId }: { householdId: string }) {
  const members = useHouseholdMembers(householdId)
  return (
    <Card title="Members">
      <div className="flex flex-wrap gap-2">
        {members.data?.map((m) => <MemberChip key={m.id} member={m} />)}
      </div>
      <ErrorText error={members.error} />
    </Card>
  )
}

function PetsCard({ householdId }: { householdId: string }) {
  const pets = usePets(householdId)
  const addPet = useAddPet(householdId)
  const [name, setName] = useState('')

  return (
    <Card title="Pets">
      {pets.data?.length ? (
        <ul className="mb-3 divide-y divide-stone-100">
          {pets.data.map((p) => (
            <li key={p.id} className="py-2">
              {p.name} <span className="text-sm text-stone-500">({p.species})</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-stone-500">No pets yet. Add your cats here.</p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          addPet.mutate({ name }, { onSuccess: () => setName('') })
        }}
      >
        <TextField label="Cat's name" className="flex-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <Button type="submit" busy={addPet.isPending} disabled={!name.trim()}>
          Add
        </Button>
      </form>
      <ErrorText error={addPet.error ?? pets.error} />
    </Card>
  )
}
