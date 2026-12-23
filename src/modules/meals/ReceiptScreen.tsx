import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Camera, ChevronLeft, X } from 'lucide-react'
import { useSupplies } from '../../core/cats/hooks'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useFoodItems } from '../../core/kitchen/hooks'
import { PLACES } from '../../core/kitchen/places'
import { dollars, parseMoney, ymd } from '../../core/meals/plan'
import { aiSortingOn, useShopping } from '../../core/notes/hooks'
import { useSaveReceipt, useUndoReceipt } from '../../core/receipts/hooks'
import { readReceipt, sumCheck, type Receipt } from '../../core/receipts/read'
import { lineIcon, routeLines, routeTag, type Routed } from '../../core/receipts/route'
import type { SavedReceipt } from '../../core/receipts/save'
import type { FoodPlace, ReceiptLine, ReceiptLineKind } from '../../lib/database.types'
import { shrinkReceipt } from '../../lib/photos'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { NumberField } from '../../ui/NumberField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { chip } from './SlotSheet'

const MAX_PHOTOS = 3
const TONE: Record<ReturnType<typeof routeTag>['tone'], string> = {
  list: 'bg-amber-100 text-amber-800',
  restock: 'bg-emerald-100 text-emerald-800',
  kitchen: 'bg-emerald-100 text-emerald-800',
  cats: 'bg-purple-100 text-purple-800',
  none: 'bg-stone-100 text-stone-500',
  skip: 'bg-stone-100 text-stone-400',
}
const KIND_LABEL: Record<ReceiptLineKind, string> = { food: '🥬 Food', household: '🧴 Household', cat: '🐱 Cats', other: '🛍️ Other' }

/**
 * /kitchen/meals/receipt: scan a grocery receipt. Photos → Gemini reads them
 * → you check and fix anything → one save logs the trip (with the photos),
 * puts food away, ticks off the shopping list and counts cat supplies.
 * `state.back` is where Done goes (e.g. back to the shopping list).
 */
export function ReceiptScreen() {
  const { household, member } = useHousehold()
  const navigate = useNavigate()
  const back = (useLocation().state as { back?: string } | null)?.back ?? '/kitchen/meals/spending'
  const food = useFoodItems(household.id)
  const shopping = useShopping(household.id)
  const supplies = useSupplies(household.id)
  const save = useSaveReceipt()
  const undo = useUndoReceipt()

  const [photos, setPhotos] = useState<Blob[]>([])
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [lines, setLines] = useState<ReceiptLine[]>([])
  const [on, setOn] = useState<boolean[]>([])
  const [places, setPlaces] = useState<Record<number, FoodPlace>>({})
  const [totalText, setTotalText] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [saved, setSaved] = useState<SavedReceipt | null>(null)
  const [undone, setUndone] = useState(false)

  const routed: Routed[] = useMemo(
    () => routeLines(lines, { food: food.data ?? [], shopping: shopping.data ?? [], supplies: supplies.data ?? [] }).map((r, i) => ({ ...r, on: on[i] ?? true, place: places[i] ?? r.place })),
    [lines, on, places, food.data, shopping.data, supplies.data],
  )
  const total = parseMoney(totalText)
  const totalInvalid = Number.isNaN(total)
  const check = receipt ? sumCheck({ ...receipt, items: lines, total: totalInvalid ? null : total }) : null
  const toKitchen = routed.filter((r) => r.on && r.line.kind === 'food').length

  const read = async () => {
    setReading(true)
    setProblem(null)
    try {
      const r = await readReceipt(photos)
      setReceipt(r)
      setLines(r.items)
      setOn(r.items.map(() => true))
      setPlaces({})
      setTotalText(r.total != null ? r.total.toFixed(2) : '')
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e))
    } finally {
      setReading(false)
    }
  }

  const submit = () => {
    if (!receipt || totalInvalid) return
    save.mutate(
      { householdId: household.id, memberId: member.id, receipt: { ...receipt, total }, routed, photos, food: food.data ?? [] },
      { onSuccess: (s) => (setSaved(s), setUndone(false)) },
    )
  }

  // ---- Saved ----
  if (saved) {
    const k = saved.kitchen
    return (
      <>
        <div className="pt-6 text-center">
          <p aria-hidden className="text-5xl">
            ✅
          </p>
          <h1 className="text-2xl font-bold">All done</h1>
        </div>
        <Card>
          <ul className="divide-y divide-stone-100 text-sm" aria-label="What was saved">
            <Done icon="💸" title={`${saved.total != null ? dollars(saved.total) : 'A trip'}${saved.store ? ` at ${saved.store}` : ''}`} detail="added to food spending" />
            {k.added.length + k.restocked.length > 0 && (
              <Done
                icon="🥬"
                title={`${k.added.length + k.restocked.length} ${k.added.length + k.restocked.length === 1 ? 'thing' : 'things'} put in the kitchen`}
                detail={[k.restocked.length && `${k.restocked.join(', ')} restocked`, k.added.length && k.added.join(', ')].filter(Boolean).join(' · ')}
              />
            )}
            {saved.ticked.length > 0 && <Done icon="☑️" title={`${saved.ticked.length} ticked off the list`} detail={saved.ticked.join(', ')} />}
            {saved.supplies.map((s) => (
              <Done key={s.name} icon="🐱" title={`${s.name}: bought`} detail={`now ${s.count}`} />
            ))}
            {saved.photos > 0 && <Done icon="🧾" title="Receipt photo kept" detail="private to your household · on the trip in Food spending" />}
          </ul>
        </Card>
        <ErrorText error={undo.error} />
        <Button className="w-full" onClick={() => navigate(back)}>
          Done
        </Button>
        <button
          type="button"
          disabled={undo.isPending}
          onClick={() => undo.mutate(saved.undo, { onSuccess: () => (setSaved(null), setUndone(true)) })}
          className="block w-full text-center text-sm font-semibold text-brand-700"
        >
          {undo.isPending ? 'Undoing…' : 'Undo'}
        </button>
      </>
    )
  }

  // ---- Check it ----
  if (receipt) {
    return (
      <>
        <button type="button" onClick={() => setReceipt(null)} className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
          <ChevronLeft aria-hidden className="size-4" /> Photos
        </button>
        <h1 className="text-2xl font-bold">Receipt ✨</h1>
        {undone && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">Undone: nothing was saved. Fix anything and save again, or go back.</p>}
        <div className="grid grid-cols-[1.3fr_1fr] gap-3">
          <TextField label="Store" value={receipt.store ?? ''} maxLength={80} onChange={(e) => setReceipt({ ...receipt, store: e.target.value })} />
          <div>
            <label htmlFor="receipt-day" className="mb-1 block text-sm font-medium text-stone-700">
              Day
            </label>
            <input id="receipt-day" type="date" max={ymd(new Date())} value={receipt.date} onChange={(e) => e.target.value && setReceipt({ ...receipt, date: e.target.value })} className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-2 text-base" />
          </div>
        </div>
        <MoneyField label="Total" value={totalText} onChange={setTotalText} invalid={totalInvalid} />
        {check && (
          <p className={`px-1 text-xs font-semibold ${check.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
            {check.ok
              ? `✓ Lines add up to the total${receipt.tax ? ` (with ${dollars(receipt.tax)} tax)` : ''}`
              : `Lines add up to ${dollars(check.lines)}${receipt.tax ? ` + ${dollars(receipt.tax)} tax` : ''}, but the total says ${dollars(total ?? 0)}. Check the total or a price.`}
          </p>
        )}

        {lines.length > 0 ? (
          <ul className="divide-y divide-stone-100 rounded-3xl bg-white px-3 shadow-soft ring-1 ring-stone-900/5" aria-label="Receipt lines">
            {routed.map((r, i) => {
              const tag = routeTag(r)
              return (
                <li key={i} className={`flex items-center gap-2.5 py-2 ${r.on ? '' : 'opacity-50'}`}>
                  <input type="checkbox" checked={r.on} aria-label={`Include ${r.line.name}`} onChange={(e) => setOn(on.map((v, j) => (j === i ? e.target.checked : v)))} className="size-5 shrink-0 accent-brand-700" />
                  <button type="button" onClick={() => setEditing(i)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`Fix ${r.line.name}`}>
                    <span aria-hidden className="text-lg">
                      {lineIcon(r)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {r.line.name}
                        {r.line.quantity > 1 && <span className="font-normal text-stone-500"> ×{r.line.quantity}</span>}
                        {r.on && r.line.kind === 'food' && r.place !== (r.food?.place ?? r.place) && <span className="font-normal text-stone-500"> · {r.place}</span>}
                      </span>
                      {r.line.raw && r.line.raw.toLowerCase() !== r.line.name.toLowerCase() && <span className="block truncate font-mono text-[10.5px] text-stone-400">{r.line.raw}</span>}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${TONE[tag.tone]}`}>{tag.text}</span>
                    <span className="w-12 shrink-0 text-right text-sm font-bold">{r.line.price != null ? r.line.price.toFixed(2) : '–'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-1 text-sm text-stone-500">No lines read. You can still save the total.</p>
        )}
        <p className="px-1 text-xs text-stone-500">Tap an item to fix its name or where it goes. Unticked items change nothing (they still count in the total).</p>
        <ErrorText error={save.error} />
        <Button className="w-full" busy={save.isPending} disabled={totalInvalid || (total === null && !receipt.store?.trim())} onClick={submit}>
          {toKitchen ? `Save · put ${toKitchen} away` : 'Save'}
        </Button>
        {editing !== null && (
          <EditLine
            line={lines[editing]}
            place={routed[editing].place}
            onClose={() => setEditing(null)}
            onSave={(line, place) => {
              setLines(lines.map((l, j) => (j === editing ? line : l)))
              if (place) setPlaces({ ...places, [editing]: place })
              setEditing(null)
            }}
            onRemove={() => {
              setLines(lines.filter((_, j) => j !== editing))
              setOn(on.filter((_, j) => j !== editing))
              setPlaces(Object.fromEntries(Object.entries(places).filter(([k]) => Number(k) !== editing).map(([k, v]) => [Number(k) > editing ? Number(k) - 1 : Number(k), v])))
              setEditing(null)
            }}
          />
        )}
      </>
    )
  }

  // ---- Photos and reading ----
  return (
    <>
      <Link to={back} className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Back
      </Link>
      <h1 className="text-2xl font-bold">Scan receipt 📷</h1>
      {!aiSortingOn() ? (
        <Card>
          <p className="text-sm text-stone-600">
            Scanning uses Gemini, which is switched off on this phone. Turn it on in{' '}
            <Link to="/settings" className="font-semibold text-brand-700 underline">
              Settings → Gemini
            </Link>
            , or type the total in instead.
          </p>
        </Card>
      ) : (
        <>
          <PhotoStrip photos={photos} onRemove={(i) => setPhotos(photos.filter((_, j) => j !== i))} />
          {photos.length < MAX_PHOTOS && !reading && (
            <AddPhotos count={photos.length} onAdd={(more) => setPhotos([...photos, ...more].slice(0, MAX_PHOTOS))} />
          )}
          {photos.length > 0 && !reading && (
            <Button className="w-full" onClick={() => void read()}>
              ✨ Read the receipt
            </Button>
          )}
          {reading && (
            <div className="py-4 text-center" role="status">
              <span aria-hidden className="mx-auto block size-12 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-500" />
              <p className="mt-3 font-bold">Reading the receipt… ✨</p>
              <p className="text-xs text-stone-500">Usually 5–10 seconds. Card numbers are ignored.</p>
            </div>
          )}
          {problem && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">{problem}</p>}
          <p className="px-1 text-xs text-stone-500">
            Long receipt? Take up to 3 photos, top to bottom. The photos go to Google's Gemini to be read (see Settings → Gemini), and are kept with the trip, private to your household.
          </p>
        </>
      )}
    </>
  )
}

function Done({ icon, title, detail }: { icon: string; title: string; detail: string }) {
  return (
    <li className="flex gap-3 py-2.5">
      <span aria-hidden>{icon}</span>
      <span>
        <b className="block">{title}</b>
        {detail && <span className="block text-xs text-stone-500">{detail}</span>}
      </span>
    </li>
  )
}

function PhotoStrip({ photos, onRemove }: { photos: Blob[]; onRemove: (i: number) => void }) {
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  if (!photos.length) return null
  return (
    <ul className="flex gap-3" aria-label="Receipt photos">
      {urls.map((u, i) => (
        <li key={u} className="relative">
          <img src={u} alt={`Receipt photo ${i + 1}`} className="h-40 w-24 rounded-xl object-cover object-top shadow-soft ring-1 ring-stone-900/10" />
          <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onRemove(i)} className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-white text-stone-600 shadow ring-1 ring-stone-200">
            <X aria-hidden className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Take or choose photos (the iPhone offers both). They're shrunk before anything else. */
function AddPhotos({ count, onAdd }: { count: number; onAdd: (photos: Blob[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        disabled={working}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-emerald-500 bg-emerald-50 py-4 font-extrabold text-emerald-800"
      >
        <Camera aria-hidden className="size-5" /> {working ? 'Getting the photo…' : count ? 'Add another photo' : 'Take or choose a photo'}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Receipt photo"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - count)
          e.target.value = ''
          if (!files.length) return
          setWorking(true)
          setProblem(null)
          try {
            onAdd(await Promise.all(files.map((f) => shrinkReceipt(f))))
          } catch {
            setProblem("Couldn't open that photo. Try another one.")
          } finally {
            setWorking(false)
          }
        }}
      />
      {problem && <p className="text-sm text-rose-700">{problem}</p>}
    </>
  )
}

/** Fix one line: its name, what kind of thing it is, where food goes, quantity and price. */
function EditLine({ line, place, onClose, onSave, onRemove }: { line: ReceiptLine; place: FoodPlace; onClose: () => void; onSave: (line: ReceiptLine, place: FoodPlace | null) => void; onRemove: () => void }) {
  const [name, setName] = useState(line.name)
  const [kind, setKind] = useState(line.kind)
  const [where, setWhere] = useState<FoodPlace>(place)
  const [quantity, setQuantity] = useState<number | null>(line.quantity)
  const [priceText, setPriceText] = useState(line.price != null ? line.price.toFixed(2) : '')
  const price = parseMoney(priceText)
  return (
    <Sheet title={line.raw || line.name} onClose={onClose}>
      <TextField label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="What it is">
        {(Object.keys(KIND_LABEL) as ReceiptLineKind[]).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {kind === 'food' && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Where it goes">
          {PLACES.map((p) => (
            <button key={p.key} type="button" aria-pressed={where === p.key} onClick={() => setWhere(p.key as FoodPlace)} className={chip(where === p.key)}>
              {p.emoji} {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="How many" value={quantity} onChange={setQuantity} min={1} max={99} />
        <MoneyField label="Price" value={priceText} onChange={setPriceText} invalid={Number.isNaN(price)} />
      </div>
      <Button
        className="w-full"
        disabled={!name.trim() || Number.isNaN(price)}
        onClick={() => onSave({ ...line, name: name.trim(), kind, quantity: quantity ?? 1, price }, kind === 'food' ? where : null)}
      >
        Done
      </Button>
      <button type="button" onClick={onRemove} className="block w-full text-center text-sm font-semibold text-rose-700 underline">
        Not on this receipt: remove
      </button>
    </Sheet>
  )
}
