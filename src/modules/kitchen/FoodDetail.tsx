import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Camera, ChevronLeft, Minus, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { CATEGORIES } from '../../core/kitchen/foods'
import { describeFreshness, getFreshness } from '../../core/kitchen/freshness'
import { useDeleteFood, useFoodItems, usePhotoUrls, useSetFoodPhoto, useUpdateFood } from '../../core/kitchen/hooks'
import { finishOne, LEVELS } from '../../core/kitchen/levels'
import { PLACES, placeOf, type PlaceKey } from '../../core/kitchen/places'
import type { FoodItem } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { SelectField } from '../../ui/SelectField'
import { TextField } from '../../ui/TextField'
import { FoodPicture, freshnessColor } from './FoodTile'
import { PhotoPicker } from '../../ui/PhotoPicker'

/** /kitchen/item/:id: one item's photo, how much is left, packs, and details. */
export function FoodDetailScreen() {
  const { itemId } = useParams()
  const { household } = useHousehold()
  const food = useFoodItems(household.id)
  if (food.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const item = food.data?.find((i) => i.id === itemId)
  if (!item) {
    return (
      <Card title="Not found">
        <Link to="/kitchen" className="font-semibold text-brand-700 underline">
          Back to the kitchen
        </Link>
      </Card>
    )
  }
  return <FoodDetail key={item.id} item={item} />
}

function FoodDetail({ item }: { item: FoodItem }) {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const update = useUpdateFood(household.id)
  const setPhoto = useSetFoodPhoto(household.id)
  const remove = useDeleteFood(household.id)
  const photos = usePhotoUrls([item.photo_path])
  const [editing, setEditing] = useState(false)

  const place = placeOf(item.place)
  const fresh = getFreshness(item, new Date())
  const out = item.level === 'out'
  const change = (patch: Parameters<typeof update.mutate>[0]['patch']) => update.mutate({ id: item.id, patch })

  return (
    <>
      <Link to={`/kitchen/${item.place}`} className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> {place.label}
      </Link>

      <div className="relative overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5">
        <div className={`aspect-[4/3] ${out ? 'opacity-60 grayscale' : ''}`}>
          <FoodPicture item={item} photoUrl={item.photo_path ? photos.data?.[item.photo_path] : undefined} className="text-7xl" />
        </div>
        <PhotoPicker
          label={item.photo_path ? 'Retake photo' : 'Add photo'}
          onPick={(photo) => setPhoto.mutate({ item, photo })}
          className="absolute right-3 bottom-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/95 px-3 text-sm font-semibold text-stone-800 shadow"
        >
          <Camera aria-hidden className="size-4" /> {setPhoto.isPending ? 'Saving…' : item.photo_path ? 'Retake' : 'Add photo'}
        </PhotoPicker>
      </div>
      <ErrorText error={setPhoto.error ?? photos.error} />

      <div>
        <h1 className="text-2xl leading-tight font-bold">{item.name}</h1>
        <p className="text-sm text-stone-500">
          {place.emoji} {place.label}
          {item.count > 1 && !out ? ` · ×${item.count} packs` : ''}
        </p>
        {!out && <p className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-sm ${freshnessColor(fresh)}`}>{describeFreshness(fresh)}</p>}
      </div>

      {out ? (
        <Card className="text-center">
          <p className="mb-3 text-stone-600">This ran out. It stays here with its photo for next time.</p>
          <Button
            className="w-full"
            busy={update.isPending}
            onClick={() => change({ level: 'full', count: 1, bought_on: format(new Date(), 'yyyy-MM-dd') })}
          >
            Bought more today 🛒
          </Button>
        </Card>
      ) : (
        <Card title="How much is left?">
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="How much is left">
            {LEVELS.map((l) => {
              const active = item.level === l.key
              return (
                <button
                  key={l.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => change({ level: l.key })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl py-2.5 text-sm font-semibold ring-1 transition-colors ${
                    active ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-600 ring-stone-200'
                  }`}
                >
                  {/* A little jar, filled to the level */}
                  <span aria-hidden className="relative block h-7 w-5 overflow-hidden rounded-md bg-stone-100 ring-1 ring-stone-300">
                    <span className="absolute inset-x-0 bottom-0 bg-brand-600/70" style={{ height: `${l.fill * 100}%` }} />
                  </span>
                  {l.label}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-stone-700">Packs</p>
              <div className="mt-1 flex items-center rounded-full bg-stone-100">
                <button
                  type="button"
                  aria-label="One fewer pack"
                  disabled={item.count <= 1}
                  onClick={() => change({ count: item.count - 1 })}
                  className="flex size-10 items-center justify-center rounded-full text-stone-600 disabled:opacity-30"
                >
                  <Minus aria-hidden className="size-4" />
                </button>
                <span className="w-8 text-center font-bold">×{item.count}</span>
                <button
                  type="button"
                  aria-label="One more pack"
                  onClick={() => change({ count: Math.min(99, item.count + 1) })}
                  className="flex size-10 items-center justify-center rounded-full text-stone-600"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
            </div>
            <Button variant="secondary" onClick={() => change(finishOne(item))}>
              {item.count > 1 ? 'Finished one' : 'Used it up'}
            </Button>
          </div>
          <ErrorText error={update.error} />
        </Card>
      )}

      {editing ? (
        <DetailsForm item={item} onDone={() => setEditing(false)} />
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => setEditing(true)}>
          Edit name, place, dates…
        </Button>
      )}
      {item.notes && !editing && <p className="px-1 text-sm whitespace-pre-line text-stone-600">📝 {item.notes}</p>}

      <Button
        variant="ghost"
        className="w-full text-rose-700 hover:bg-rose-50"
        busy={remove.isPending}
        onClick={() => {
          if (confirm(`Delete "${item.name}" and its photo for good? (To keep it for next time, mark it Out instead.)`)) {
            remove.mutate(item, { onSuccess: () => navigate(`/kitchen/${item.place}`) })
          }
        }}
      >
        Delete for good
      </Button>
      <ErrorText error={remove.error} />
    </>
  )
}

function DetailsForm({ item, onDone }: { item: FoodItem; onDone: () => void }) {
  const { household } = useHousehold()
  const update = useUpdateFood(household.id)
  const [name, setName] = useState(item.name)
  const [place, setPlace] = useState<PlaceKey>(item.place)
  const [category, setCategory] = useState(item.category)
  const [boughtOn, setBoughtOn] = useState(item.bought_on)
  const [keeps, setKeeps] = useState(item.keeps_days?.toString() ?? '')
  const [notes, setNotes] = useState(item.notes ?? '')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    update.mutate(
      {
        id: item.id,
        patch: {
          name: name.trim(),
          place,
          category,
          bought_on: boughtOn,
          keeps_days: keeps ? Math.max(1, Math.min(3650, Number(keeps))) : null,
          notes: notes.trim() || null,
        },
      },
      { onSuccess: onDone },
    )
  }

  return (
    <Card title="Details">
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        <SelectField
          label="Where it lives"
          options={PLACES.map((p) => ({ value: p.key, label: `${p.emoji} ${p.label}` }))}
          value={place}
          onChange={(e) => setPlace(e.target.value as PlaceKey)}
        />
        <SelectField
          label="Food group"
          options={CATEGORIES.map((c) => ({ value: c.key, label: `${c.icon} ${c.label}` }))}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <TextField label="Bought on (oldest pack)" type="date" value={boughtOn} onChange={(e) => e.target.value && setBoughtOn(e.target.value)} />
        <TextField
          label="Keeps for about (days)"
          hint="Leave empty for no freshness warning."
          type="number"
          inputMode="numeric"
          min={1}
          max={3650}
          value={keeps}
          onChange={(e) => setKeeps(e.target.value)}
        />
        <div>
          <label htmlFor="food-notes" className="mb-1 block text-sm font-medium text-stone-700">
            Notes
          </label>
          <textarea
            id="food-notes"
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" busy={update.isPending} disabled={!name.trim()}>
            Save
          </Button>
        </div>
        <ErrorText error={update.error} />
      </form>
    </Card>
  )
}
