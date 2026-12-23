import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Camera, ChevronLeft, ClipboardList, Minus, Plus, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { FOOD_CATALOG, categoryOf, foodDefaults, isFridgeOrFreezer, keepsDays } from '../../core/kitchen/foods'
import { useFoodItems, usePutAway } from '../../core/kitchen/hooks'
import { levelOf } from '../../core/kitchen/levels'
import { aiSortingOn } from '../../core/notes/hooks'
import { parseGroceryLine, parseGroceryList } from '../../core/kitchen/parse'
import { isPlace, PLACES, placeOf, type PlaceKey } from '../../core/kitchen/places'
import { sameFood, type GroceryDraft } from '../../core/kitchen/putAway'
import { searchByWords } from '../../lib/search'
import type { FoodItem } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { foodIcon } from './FoodTile'
import { PhotoPicker } from '../../ui/PhotoPicker'

/** A line on this screen: a GroceryDraft plus the catalog's shelf life, so changing place can recalculate it. */
type Draft = GroceryDraft & { catalogKeeps?: number }

type Suggestion = { name: string; icon: string; place: PlaceKey; have?: FoodItem }

/** Unsaved lines survive the app being closed (photos don't; add those after). */
const STORAGE_KEY = 'kitchen.just-shopped.v1'

/**
 * /kitchen/add: type what you bought, one per line, and Return adds the
 * next. Or paste a whole list. Then check where each thing goes, add photos
 * if you like, and put it all away in one tap.
 */
export function JustShopped() {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const forcedPlace = isPlace(params.get('place')) ? (params.get('place') as PlaceKey) : undefined
  const food = useFoodItems(household.id)
  const putAway = usePutAway(household.id)
  const existing = useMemo(() => food.data ?? [], [food.data])

  const [drafts, setDrafts] = useState<Draft[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Draft[]
    } catch {
      return []
    }
  })
  const [query, setQuery] = useState('')
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [boughtOn, setBoughtOn] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts.map(({ photo: _photo, ...rest }) => rest)))
  }, [drafts])

  // Things you've had before come first (so buying milk again restocks your milk), then the catalog.
  const pool: Suggestion[] = useMemo(
    () => [
      ...existing.map((e) => ({ name: e.name, icon: foodIcon(e), place: e.place, have: e })),
      ...FOOD_CATALOG.filter((f) => !existing.some((e) => e.name.toLowerCase() === f.name.toLowerCase())).map((f) => ({
        name: f.name,
        icon: f.icon,
        place: categoryOf(f.category).place,
      })),
    ],
    [existing],
  )
  const typed = parseGroceryLine(query)
  const suggestions = typed ? searchByWords(typed.name, pool, (s) => s.name, 6) : []

  function makeDraft(name: string, count: number, have?: FoodItem): Draft {
    if (have) {
      return { id: crypto.randomUUID(), name: have.name, place: have.place, category: have.category, icon: foodIcon(have), count, keepsDays: have.keeps_days }
    }
    const d = foodDefaults(name)
    const place = forcedPlace ?? d.place
    return { id: crypto.randomUUID(), name: d.name, place, category: d.category, icon: d.icon, count, catalogKeeps: d.keeps, keepsDays: keepsDays(d.category, place, d.keeps) }
  }

  /** Add lines; the same food twice just bumps the count (2 packs = ×2). */
  function add(lines: Draft[]) {
    setDrafts((current) => {
      let next = current
      for (const line of lines) {
        const twin = next.find((d) => sameFood(d, line))
        next = twin
          ? next.map((d) => (d === twin ? { ...d, count: Math.min(99, d.count + line.count) } : d))
          : [line, ...next]
      }
      return next
    })
  }

  function addTyped(e: FormEvent) {
    e.preventDefault()
    if (!typed) return
    // An exact match uses what we know about it; otherwise add it as typed.
    const exact = suggestions.find((s) => s.name.toLowerCase() === typed.name.toLowerCase())
    add([makeDraft(exact?.name ?? typed.name, typed.count, exact?.have)])
    setQuery('')
  }

  function update(id: string, patch: Partial<Draft>) {
    setDrafts((ds) =>
      ds.map((d) => {
        if (d.id !== id) return d
        const next = { ...d, ...patch }
        if (patch.place) next.keepsDays = keepsDays(next.category, patch.place, next.catalogKeeps)
        return next
      }),
    )
  }

  function save() {
    putAway.mutate(
      { drafts, existing, boughtOn },
      {
        onSuccess: ({ added, restocked }) => {
          setDrafts([])
          localStorage.removeItem(STORAGE_KEY)
          const parts = [added && `${added} added`, restocked && `${restocked} restocked`].filter(Boolean).join(', ')
          navigate(forcedPlace ? `/kitchen/${forcedPlace}` : '/kitchen', { state: { message: `Put away! ${parts} 🧺` } })
        },
      },
    )
  }

  const total = drafts.reduce((n, d) => n + d.count, 0)

  return (
    <>
      <Link to={forcedPlace ? `/kitchen/${forcedPlace}` : '/kitchen'} className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> {forcedPlace ? placeOf(forcedPlace).label : 'Kitchen'}
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Just shopped 🛒</h1>
        <p className="text-sm text-stone-500">Type each thing and press return. "2 salmon" adds two.</p>
      </div>
      {aiSortingOn() && (
        <Link
          to="/kitchen/meals/receipt"
          state={{ back: '/kitchen' }}
          className="flex items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-emerald-500 bg-emerald-50 py-3 font-extrabold text-emerald-800"
        >
          <Camera aria-hidden className="size-5" /> From a receipt
        </Link>
      )}

      <Card>
        <form onSubmit={addTyped} role="search">
          <label htmlFor="grocery" className="sr-only">
            Add an item
          </label>
          <div className="flex gap-2">
            <input
              id="grocery"
              ref={input}
              type="text"
              enterKeyHint="next"
              autoComplete="off"
              autoCapitalize="sentences"
              placeholder="e.g. salmon, eggs, cumin"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="block min-h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-base placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <Button type="submit" className="shrink-0 px-3" disabled={!typed} aria-label="Add">
              <Plus aria-hidden className="size-5" />
            </Button>
          </div>
        </form>

        {suggestions.length > 0 && (
          <ul aria-label="Suggestions" className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={`${s.name}-${s.place}`}>
                <button
                  type="button"
                  // Keep the keyboard up on iPhone: don't let the tap take focus from the text box.
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    add([makeDraft(s.name, typed?.count ?? 1, s.have)])
                    setQuery('')
                    input.current?.focus()
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand-50 px-3 text-sm font-semibold text-brand-800 ring-1 ring-brand-100"
                >
                  <span aria-hidden>{s.icon}</span>
                  {s.name}
                  {s.have && <span className="font-normal text-brand-700">· {s.have.level === 'out' ? 'restock' : placeOf(s.have.place).label}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setPasting((p) => !p)} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
            <ClipboardList aria-hidden className="size-4" /> {pasting ? 'Hide paste box' : 'Paste a list'}
          </button>
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Bought
            <input
              type="date"
              value={boughtOn}
              max={format(new Date(), 'yyyy-MM-dd')}
              onChange={(e) => e.target.value && setBoughtOn(e.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-base"
            />
          </label>
        </div>

        {pasting && (
          <div className="mt-3 space-y-2">
            <label htmlFor="pasted" className="block text-sm font-medium text-stone-700">
              One item per line (or separated by commas)
            </label>
            <textarea
              id="pasted"
              rows={6}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={'2 salmon\nchicken thighs\neggs, milk, bread\ncumin'}
              className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={!pasted.trim()}
              onClick={() => {
                const items = parseGroceryList(pasted)
                add(
                  items.map(({ name, count }) => {
                    const have = existing.find((e) => e.name.toLowerCase() === name.toLowerCase())
                    return makeDraft(name, count, have)
                  }),
                )
                setPasted('')
                setPasting(false)
              }}
            >
              Add {parseGroceryList(pasted).length || ''} from the list
            </Button>
          </div>
        )}
      </Card>

      {drafts.length > 0 ? (
        <section aria-label="To put away" className="space-y-2">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-sm font-bold tracking-wide text-stone-500 uppercase">To put away · {total}</h2>
            <button
              type="button"
              className="text-sm text-stone-500 underline"
              onClick={() => confirm('Clear the whole list?') && setDrafts([])}
            >
              Clear
            </button>
          </div>
          <ul className="space-y-2">
            {drafts.map((d) => (
              <DraftRow
                key={d.id}
                draft={d}
                have={existing.find((e) => sameFood(e, d))}
                onChange={(patch) => update(d.id, patch)}
                onRemove={() => setDrafts((ds) => ds.filter((x) => x.id !== d.id))}
              />
            ))}
          </ul>
          <div className="h-16" />
        </section>
      ) : (
        <p className="py-6 text-center text-stone-500">
          <span className="block text-4xl" aria-hidden>
            🛍️
          </span>
          Nothing added yet.
        </p>
      )}

      {drafts.length > 0 && (
        <div className="fixed inset-x-4 z-10 mx-auto max-w-md" style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}>
          <ErrorText error={putAway.error} />
          <Button type="button" className="w-full shadow-lg" busy={putAway.isPending} onClick={save}>
            Put away {total} {total === 1 ? 'item' : 'items'} 🧺
          </Button>
        </div>
      )}
    </>
  )
}

function DraftRow({
  draft,
  have,
  onChange,
  onRemove,
}: {
  draft: Draft
  have?: FoodItem
  onChange: (patch: Partial<Draft>) => void
  onRemove: () => void
}) {
  const photoUrl = useMemo(() => (draft.photo ? URL.createObjectURL(draft.photo) : null), [draft.photo])
  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl])
  const meatOrFish = isFridgeOrFreezer(draft.category)

  const pill = (active: boolean) =>
    `min-h-8 rounded-full px-2.5 text-xs font-semibold ring-1 ${active ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-600 ring-stone-200'}`

  return (
    <li className="flex items-center gap-3 rounded-3xl bg-white p-2.5 shadow-soft ring-1 ring-stone-900/5">
      <PhotoPicker
        label={`${draft.photo ? 'Change' : 'Add'} photo of ${draft.name}`}
        onPick={(photo) => onChange({ photo })}
        className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-stone-100"
      >
        {photoUrl ? (
          <img src={photoUrl} alt="" className="size-full object-cover" />
        ) : (
          <span aria-hidden className="flex size-full items-center justify-center text-3xl">
            {draft.icon}
          </span>
        )}
        <span aria-hidden className="absolute right-0.5 bottom-0.5 rounded-full bg-white/90 p-0.5 text-stone-600">
          <Camera className="size-3" />
        </span>
      </PhotoPicker>

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{draft.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {meatOrFish ? (
            (['fridge', 'freezer'] as const).map((p) => (
              <button key={p} type="button" aria-pressed={draft.place === p} onClick={() => onChange({ place: p })} className={pill(draft.place === p)}>
                {placeOf(p).emoji} {placeOf(p).label}
              </button>
            ))
          ) : (
            <select
              aria-label={`Where ${draft.name} goes`}
              value={draft.place}
              onChange={(e) => onChange({ place: e.target.value as PlaceKey })}
              className="min-h-8 rounded-full bg-stone-100 px-2.5 text-xs font-semibold text-stone-700"
            >
              {PLACES.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.emoji} {p.label}
                </option>
              ))}
            </select>
          )}
          {have && (
            <span className="text-xs text-stone-500">
              {have.level === 'out' ? 'Restocks it' : `Have ${have.count > 1 ? `×${have.count}` : levelOf(have.level).label.toLowerCase()}, adds to it`}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-center">
        <div className="flex items-center rounded-full bg-stone-100">
          <button
            type="button"
            aria-label={`One fewer ${draft.name}`}
            onClick={() => (draft.count > 1 ? onChange({ count: draft.count - 1 }) : onRemove())}
            className="flex size-8 items-center justify-center rounded-full text-stone-600"
          >
            {draft.count > 1 ? <Minus aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
          </button>
          <span className="w-6 text-center text-sm font-bold" aria-label={`${draft.count} of ${draft.name}`}>
            ×{draft.count}
          </span>
          <button
            type="button"
            aria-label={`One more ${draft.name}`}
            onClick={() => onChange({ count: Math.min(99, draft.count + 1) })}
            className="flex size-8 items-center justify-center rounded-full text-stone-600"
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
      </div>
    </li>
  )
}
