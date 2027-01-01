import { useState, type FormEvent } from 'react'
import { Camera } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import {
  useAddPet,
  useHouseholdMembers,
  usePets,
  useRenameHousehold,
  useUpdateMember,
  useUpdatePet,
} from '../../core/household/hooks'
import { useSetProfilePhoto } from '../../core/household/photos'
import { signOut } from '../../core/auth/login'
import { savedTheme, setTheme, type Theme } from '../../core/theme'
import { aiSortingOn, setAiSorting } from '../../core/notes/hooks'
import type { Pet } from '../../lib/database.types'
import { MEMBER_AVATAR_CHOICES, MemberAvatar, PetAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { CatFace, PATTERNS, type PatternKey } from '../../ui/CatFace'
import { EmojiPicker } from '../../ui/EmojiPicker'
import { ErrorText } from '../../ui/ErrorText'
import { MemberChip } from '../../ui/MemberChip'
import { PhotoPicker } from '../../ui/PhotoPicker'
import { TextField } from '../../ui/TextField'
import { FeedbackCard } from './FeedbackCard'

const PATTERN_KEYS = Object.keys(PATTERNS) as PatternKey[]

/** Light, dark, or like the phone. Each phone remembers its own. */
function AppearanceCard() {
  const [theme, set] = useState<Theme>(savedTheme)
  const options: [Theme, string][] = [
    ['light', '☀️ Light'],
    ['dark', '🌙 Dark'],
    ['system', '📱 Like my phone'],
  ]
  return (
    <Card title="Appearance">
      <div role="group" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1">
        {options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={theme === value}
            onClick={() => {
              setTheme(value)
              set(value)
            }}
            className={`min-h-11 rounded-xl px-1 text-sm font-semibold ${theme === value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-stone-500">Just for this phone.</p>
    </Card>
  )
}

/** Your picture, cats, notes, bugs & ideas, the household, members, and log out. */
export default function SettingsScreen() {
  const { household } = useHousehold()
  return (
    <>
      <h1 className="pt-2 text-2xl font-bold">Settings ⚙️</h1>
      <YouCard />
      <AppearanceCard />
      <CatsCard householdId={household.id} />
      <NotesCard />
      <FeedbackCard />
      <HouseholdCard householdId={household.id} name={household.name} inviteCode={household.invite_code} />
      <MembersCard householdId={household.id} />
      <Button variant="secondary" className="w-full" onClick={() => signOut()}>
        Log out
      </Button>
    </>
  )
}

function YouCard() {
  const { member, household } = useHousehold()
  const update = useUpdateMember(household.id)
  // Show the new pick straight away, before the save round-trips.
  const avatar = update.isPending ? update.variables?.avatar : member.avatar

  return (
    <Card title="You">
      <div className="mb-4 flex items-center gap-3">
        <MemberAvatar member={{ ...member, avatar: avatar ?? null }} size="lg" />
        <div className="min-w-0">
          <p className="text-lg font-semibold">{member.display_name}</p>
          <PhotoButtons who={{ table: 'members', id: member.id, photo_path: member.photo_path }} name="your" />
        </div>
      </div>
      <p className="mb-1 text-sm text-stone-500">{member.photo_path ? 'Or an emoji (shown if you remove the photo)' : 'Or pick an emoji'}</p>
      <EmojiPicker
        label="Your picture"
        choices={MEMBER_AVATAR_CHOICES}
        value={avatar}
        onChange={(choice) => update.mutate({ id: member.id, avatar: choice })}
      />
      <ErrorText error={update.error} />
    </Card>
  )
}

function CatsCard({ householdId }: { householdId: string }) {
  const pets = usePets(householdId)
  const addPet = useAddPet(householdId)
  const [name, setName] = useState('')
  const [pattern, setPattern] = useState<PatternKey>('tortie')

  return (
    <Card title="Cats 🐾">
      {pets.data?.length ? (
        <ul className="mb-4 space-y-3">
          {pets.data.map((p) => (
            <PetRow key={p.id} pet={p} householdId={householdId} />
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-stone-500">No cats yet. Add yours below.</p>
      )}

      <form
        className="space-y-3 rounded-2xl bg-stone-50 p-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          addPet.mutate({ name, avatar: pattern }, { onSuccess: () => setName('') })
        }}
      >
        <TextField label="Add a cat" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <CoatPicker value={pattern} onChange={setPattern} />
        <Button type="submit" className="w-full" busy={addPet.isPending} disabled={!name.trim()}>
          Add cat
        </Button>
      </form>
      <ErrorText error={addPet.error ?? pets.error} />
    </Card>
  )
}

function PetRow({ pet, householdId }: { pet: Pet; householdId: string }) {
  const update = useUpdatePet(householdId)
  const [editing, setEditing] = useState(false)
  const avatar = update.isPending ? (update.variables?.avatar ?? pet.avatar) : pet.avatar

  return (
    <li>
      <div className="flex items-center gap-3">
        <PetAvatar pet={{ ...pet, avatar }} size={48} />
        <span className="flex-1 font-semibold">{pet.name}</span>
        <Button type="button" variant="ghost" className="text-sm" onClick={() => setEditing((v) => !v)}>
          {editing ? 'Done' : 'Change picture'}
        </Button>
      </div>
      {editing && (
        <div className="mt-2 space-y-2">
          <PhotoButtons who={{ table: 'pets', id: pet.id, photo_path: pet.photo_path }} name={`${pet.name}'s`} />
          <p className="text-sm text-stone-500">{pet.photo_path ? 'Or a drawn face (shown if you remove the photo)' : 'Or a drawn face'}</p>
          <CoatPicker value={avatar} onChange={(p) => update.mutate({ id: pet.id, avatar: p })} />
          <ErrorText error={update.error} />
        </div>
      )}
    </li>
  )
}

/**
 * "📷 Add photo" (camera or photo library, like the kitchen), then "Retake"
 * and "Remove photo". Photos are cropped square and shrunk on the phone.
 */
function PhotoButtons({ who, name }: { who: { table: 'members' | 'pets'; id: string; photo_path: string | null }; name: string }) {
  const { household } = useHousehold()
  const setPhoto = useSetProfilePhoto(household.id)
  const has = !!who.photo_path
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <PhotoPicker
          square
          label={has ? `Retake ${name} photo` : `Add ${name} photo`}
          onPick={(photo) => setPhoto.mutate({ who, photo })}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-stone-800 ring-1 ring-stone-200"
        >
          <Camera aria-hidden className="size-4" /> {setPhoto.isPending ? 'Saving…' : has ? 'Retake' : 'Add photo'}
        </PhotoPicker>
        {has && (
          <button
            type="button"
            disabled={setPhoto.isPending}
            onClick={() => setPhoto.mutate({ who, photo: null })}
            className="min-h-10 px-1 text-sm font-semibold text-rose-700"
          >
            Remove photo
          </button>
        )}
      </div>
      <ErrorText error={setPhoto.error} />
    </div>
  )
}

function CoatPicker({ value, onChange }: { value: string | null; onChange: (p: PatternKey) => void }) {
  return (
    <EmojiPicker
      label="Coat"
      choices={PATTERN_KEYS}
      value={value}
      onChange={onChange}
      render={(key) => <CatFace pattern={key} size={30} />}
      nameOf={(key) => PATTERNS[key].label}
    />
  )
}

/** The per-phone switch for Gemini: sorting notes and reading receipts. */
function NotesCard() {
  const [on, setOn] = useState(aiSortingOn)
  return (
    <Card title="Gemini ✨">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setAiSorting(e.target.checked)
            setOn(e.target.checked)
          }}
          className="mt-1 size-5 shrink-0 accent-brand-700"
        />
        <span>
          <span className="block font-medium">Use Gemini for notes and receipts</span>
          <span className="block text-sm text-stone-500">
            Smarter sorting of messy notes, and reading receipt photos. The note's text and the receipt photos are sent to
            Google. On Gemini's free tier, Google may use them to improve its products and people there may read them, so
            switch this off if you'd rather keep them on your phone and in your database only. Off, your phone sorts notes
            itself and you type receipt totals in. Cycle tracking is never sent. This setting is just for this phone.
          </span>
        </span>
      </label>
    </Card>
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
    <Card title="Household 🏡">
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
