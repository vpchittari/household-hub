/**
 * Every chore has a little emoji icon. If you haven't picked one, the app
 * guesses from the chore's name: the first rule whose words appear wins.
 */

const RULES: [RegExp, string][] = [
  [/litter|scoop/, '🐾'],
  [/fountain/, '⛲'],
  [/feed|cat food|kibble/, '🥣'],
  [/dish/, '🍽️'],
  [/laundry|clothes|fold|wash.*(towel|clothes)/, '🧺'],
  [/sheet|bed\b|bedding|pillow/, '🛏️'],
  [/vacuum|sweep|broom|mop|floor/, '🧹'],
  [/bath|toilet|shower|tub|sink/, '🛁'],
  [/stove|oven|cook|microwave/, '🍳'],
  [/trash|garbage|recycl|compost/, '🗑️'],
  [/counter|wipe|scrub|sponge/, '🧽'],
  [/fridge|freezer/, '🧊'],
  [/plant|garden|lawn|yard|weed/, '🪴'],
  [/window|mirror|glass/, '🪟'],
  [/dust/, '🪶'],
  [/groc|shop/, '🛒'],
  [/mail|package/, '📬'],
  [/bill|pay/, '💸'],
  [/filter|hvac|air/, '🌬️'],
  [/car\b|car /, '🚗'],
  [/iron/, '👕'],
  [/towel|paper/, '🧻'],
  [/vet|med|pill|prescription/, '💊'],
  [/cat|kitty/, '🐱'],
  [/water/, '💧'],
  [/tidy|declutter|organi[sz]e/, '📦'],
]

export const DEFAULT_CHORE_ICON = '✨'

export function guessChoreIcon(title: string): string {
  const t = title.toLowerCase()
  return RULES.find(([pattern]) => pattern.test(t))?.[1] ?? DEFAULT_CHORE_ICON
}

/** The icon to show: the one you picked, or a guess from the name. */
export function choreIcon(task: { icon: string | null; title: string }): string {
  return task.icon || guessChoreIcon(task.title)
}

/** Shown in the chore form's icon picker. */
export const CHORE_ICON_CHOICES = [
  '🐾', '🐱', '⛲', '🥣', '🍽️', '🧺', '🛏️', '🧹', '🛁', '🍳', '🗑️', '🧽', '🧊', '🪴', '🪟', '🪶',
  '🛒', '📬', '💸', '🌬️', '🚗', '👕', '🧻', '💊', '💧', '📦', '🔧', '🪣', '🧼', '🕯️', '🎁', '✨',
]
