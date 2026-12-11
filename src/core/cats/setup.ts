import type { Database, Pet, TaskCare } from '../../lib/database.types'

type TaskInsert = Omit<Database['public']['Tables']['tasks']['Insert'], 'household_id'>
type SupplyInsert = Omit<Database['public']['Tables']['pet_supplies']['Insert'], 'household_id'>

/** What the "Set up cat care" form asks for. Defaults are this household's routine. */
export type CareSetup = {
  /** One daily "Scoop litter boxes" task (the boxes are scooped together; an automatic box isn't scooped). */
  scoopDaily: boolean
  litterBoxes: string[]
  /** Regular boxes: deep clean every `litterEvery[0]`–`litterEvery[1]` weeks. */
  litterEvery: [number, number]
  /** Automatic (self-cleaning) boxes, any with "auto" in the name: deep clean every this many months. */
  autoLitterMonths: number
  fountainWeeks: number | null
  platesWeeks: number | null
  feederWeeks: number | null
  nailsWeeks: number | null
  teethWeeks: number | null
  /** Which cats get nail trims, and which get tooth brushing (a cat with no teeth doesn't). */
  nailsPetIds: string[]
  teethPetIds: string[]
  supplies: { name: string; icon: string; unit: string; unit_note: string | null; count: number; lasts_days: number | null }[]
  medicine: { petId: string | null; name: string; morning: boolean; evening: boolean; reorderWeeks: [number, number]; orderedToday: boolean } | null
}

export const DEFAULT_SETUP: CareSetup = {
  scoopDaily: true,
  litterBoxes: ['Gray litter box', 'Pink litter box', 'Automatic litter box'],
  litterEvery: [3, 4],
  autoLitterMonths: 1,
  fountainWeeks: 2,
  platesWeeks: 1,
  feederWeeks: 1,
  nailsWeeks: 2,
  teethWeeks: 2,
  nailsPetIds: [],
  teethPetIds: [],
  supplies: [
    { name: 'Cat litter', icon: '🪣', unit: 'box', unit_note: null, count: 4, lasts_days: 30 },
    { name: 'Dry cat food', icon: '🥣', unit: 'bag', unit_note: null, count: 4, lasts_days: null },
    { name: 'Wet cat food', icon: '🥫', unit: 'case', unit_note: '12 cans', count: 6, lasts_days: null },
  ],
  medicine: { petId: null, name: '', morning: true, evening: true, reorderWeeks: [2, 3], orderedToday: true },
}

const weekly = (title: string, care: TaskCare, weeks: number, extra: Partial<TaskInsert> = {}): TaskInsert => ({
  title,
  care,
  area: 'cats',
  time_of_day: 'any',
  show_banner: false,
  interval_value: weeks,
  interval_unit: 'weeks',
  effort: 3,
  ...extra,
})

/** The tasks and supplies to create, from the form. `reorder` is the reorder task, if "ordered today" should log it. */
export function planCareSetup(setup: CareSetup, pets: Pick<Pet, 'id' | 'name'>[]) {
  const tasks: TaskInsert[] = []
  if (setup.scoopDaily) {
    tasks.push({ title: 'Scoop litter boxes', care: 'scoop', area: 'cats', interval_value: 1, interval_unit: 'days', icon: '🐾', effort: 2, time_of_day: 'any', show_banner: false })
  }
  for (const name of setup.litterBoxes.map((n) => n.trim()).filter(Boolean)) {
    tasks.push(
      isAutomaticBox(name)
        ? weekly(name, 'litter', setup.autoLitterMonths, { interval_unit: 'months', interval_max: null, icon: '🤖', effort: 5 })
        : weekly(name, 'litter', setup.litterEvery[0], { interval_max: setup.litterEvery[1] > setup.litterEvery[0] ? setup.litterEvery[1] : null, icon: '🧽', effort: 5 }),
    )
  }
  if (setup.fountainWeeks) tasks.push(weekly('Water fountain deep clean', 'fountain', setup.fountainWeeks, { icon: '⛲' }))
  if (setup.platesWeeks) tasks.push(weekly('Clean cat plates', 'plates', setup.platesWeeks, { icon: '🍽️', effort: 2 }))
  if (setup.feederWeeks) tasks.push(weekly('Refill automatic feeder', 'feeder', setup.feederWeeks, { icon: '🥣', effort: 1 }))
  for (const pet of pets) {
    if (setup.nailsWeeks && setup.nailsPetIds.includes(pet.id)) tasks.push(weekly(`Nail trim · ${pet.name}`, 'nails', setup.nailsWeeks, { pet_id: pet.id, icon: '✂️' }))
    if (setup.teethWeeks && setup.teethPetIds.includes(pet.id)) tasks.push(weekly(`Brush teeth · ${pet.name}`, 'teeth', setup.teethWeeks, { pet_id: pet.id, icon: '🪥' }))
  }

  let reorder: TaskInsert | null = null
  const med = setup.medicine
  if (med && med.name.trim()) {
    const name = med.name.trim()
    const dose = (time: 'morning' | 'evening'): TaskInsert => ({
      title: name,
      care: 'dose',
      area: 'meds',
      interval_value: 1,
      interval_unit: 'days',
      time_of_day: time,
      pet_id: med.petId,
      icon: '💊',
      effort: 1,
      show_banner: true,
    })
    if (med.morning) tasks.push(dose('morning'))
    if (med.evening) tasks.push(dose('evening'))
    reorder = {
      title: `Reorder ${name}`,
      care: 'reorder',
      area: 'meds',
      interval_value: med.reorderWeeks[0],
      interval_max: med.reorderWeeks[1] > med.reorderWeeks[0] ? med.reorderWeeks[1] : null,
      interval_unit: 'weeks',
      pet_id: med.petId,
      icon: '🔁',
      effort: 1,
      show_banner: true,
      time_of_day: 'any',
    }
    tasks.push(reorder)
  }

  const supplies: SupplyInsert[] = setup.supplies
    .filter((s) => s.name.trim())
    .map((s) => ({ name: s.name.trim(), icon: s.icon, unit: s.unit, unit_note: s.unit_note, count: s.count, low_at: 1, lasts_days: s.lasts_days, opened_at: new Date().toISOString() }))

  return { tasks, supplies, logReorderNow: !!reorder && !!med?.orderedToday }
}

/** A self-cleaning box ("Automatic litter box", "Litter-Robot"): no daily scooping, a monthly deep clean. */
export const isAutomaticBox = (name: string) => /auto|robot/i.test(name)

/** Chores that look like cat care ("Clean pink litter box"), to offer showing them on the Cats tab too. */
export function looksLikeCatCare(title: string, petNames: string[] = []): boolean {
  if (/\b(litter|scoop(ing)?|cats?|kitty|kitten|fountain|feeder|nails?|teeth|tooth|kibble|catnip|scratch(er|ing)?|cat food|food bowls?|water bowls?|cat plates?)\b/i.test(title)) return true
  return petNames.some((n) => n && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(title))
}

/** Which kind of cat care a moved chore is. */
export function guessCare(title: string): TaskCare {
  const t = title.toLowerCase()
  if (/scoop/.test(t)) return 'scoop'
  if (/feeder/.test(t)) return 'feeder'
  if (/litter/.test(t)) return 'litter'
  if (/fountain|water bowl/.test(t)) return 'fountain'
  if (/plate|bowl|dish/.test(t)) return 'plates'
  if (/nail|claw/.test(t)) return 'nails'
  if (/teeth|tooth/.test(t)) return 'teeth'
  return 'other'
}

/** Kinds a household has just one of: a moved chore of this kind replaces the one setup would add. */
export const ONE_OF_A_KIND: TaskCare[] = ['scoop', 'fountain', 'plates', 'feeder']
