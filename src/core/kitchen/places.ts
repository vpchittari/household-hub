/** Where food lives. The keys are saved in food_items.place. */
export const PLACES = [
  { key: 'fridge', label: 'Fridge', emoji: '🧊', tint: 'bg-sky-50' },
  { key: 'freezer', label: 'Freezer', emoji: '❄️', tint: 'bg-indigo-50' },
  { key: 'pantry', label: 'Pantry', emoji: '🥫', tint: 'bg-amber-50' },
  { key: 'spices', label: 'Spice rack', emoji: '🌶️', tint: 'bg-orange-50' },
  { key: 'produce', label: 'Fruits & veggies', emoji: '🥕', tint: 'bg-lime-50' },
  { key: 'other', label: 'Other', emoji: '🧺', tint: 'bg-stone-100' },
] as const

export type PlaceKey = (typeof PLACES)[number]['key']
export type Place = (typeof PLACES)[number]

export function placeOf(key: string): Place {
  return PLACES.find((p) => p.key === key) ?? PLACES[PLACES.length - 1]
}

export function isPlace(key: string | null | undefined): key is PlaceKey {
  return PLACES.some((p) => p.key === key)
}
