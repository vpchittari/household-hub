/**
 * Money categories. Edit this list to add, rename or remove one: the Money
 * app and its uploads follow it.
 *
 * kind:
 *   spend   counts as spending (family unless a purchase is marked personal)
 *   income  money in, e.g. paychecks: shown on the Mac, never uploaded
 *   skip    not spending at all: card payments (already counted from the
 *           cards), returns, investments, transfers between your own accounts
 */
export type CategoryKind = 'spend' | 'income' | 'skip'
export type Category = { name: string; icon: string; kind: CategoryKind }

export const CATEGORIES: Category[] = [
  { name: 'Groceries', icon: '🛒', kind: 'spend' },
  { name: 'Food Delivery', icon: '🛵', kind: 'spend' },
  { name: 'Dining', icon: '🍽️', kind: 'spend' },
  { name: 'Thrifting', icon: '👗', kind: 'spend' },
  { name: 'Shopping', icon: '🛍️', kind: 'spend' },
  { name: 'Household', icon: '🧴', kind: 'spend' },
  { name: 'Cats', icon: '🐱', kind: 'spend' },
  { name: 'Target', icon: '🎯', kind: 'spend' },
  { name: 'Rent', icon: '🏠', kind: 'spend' },
  { name: 'Bills', icon: '🧾', kind: 'spend' },
  { name: 'Subscriptions', icon: '📺', kind: 'spend' },
  { name: 'Gas', icon: '⛽', kind: 'spend' },
  { name: 'Rides', icon: '🚕', kind: 'spend' },
  { name: 'Travel', icon: '✈️', kind: 'spend' },
  { name: 'Therapy', icon: '🧠', kind: 'spend' },
  { name: 'Health Care', icon: '🩺', kind: 'spend' },
  { name: 'Wellness', icon: '🧘', kind: 'spend' },
  { name: 'Entertainment', icon: '🎮', kind: 'spend' },
  { name: 'Gifts', icon: '🎁', kind: 'spend' },
  { name: 'Donations', icon: '💝', kind: 'spend' },
  { name: 'Fees', icon: '🏦', kind: 'spend' },
  // Statement credits and offers from a card (Peloton credit, Dining credit): minus amounts, so they take off the family total.
  { name: 'Credits', icon: '🎟️', kind: 'spend' },
  { name: 'Other', icon: '📦', kind: 'spend' },
  { name: 'Paycheck', icon: '💰', kind: 'income' },
  // Something you're sending back: not spending, since the money comes back. The refund is matched to it.
  { name: 'Returns', icon: '↩️', kind: 'skip' },
  // Someone owes you this (you paid for them), and their paying you back: neither is your spending. See the Owed tab.
  { name: 'Owed to me', icon: '🤝', kind: 'skip' },
  { name: 'Paid back', icon: '💵', kind: 'skip' },
  { name: 'Investment', icon: '📈', kind: 'skip' },
  { name: 'Credit Card Payment', icon: '💳', kind: 'skip' },
  { name: 'Skip', icon: '🚫', kind: 'skip' },
]

const BY_NAME = new Map(CATEGORIES.map((c) => [c.name.toLowerCase(), c]))

/** A category by name; unknown names (e.g. from an older list) count as spending. */
export function categoryOf(name: string | null | undefined): Category | null {
  if (!name) return null
  return BY_NAME.get(name.toLowerCase()) ?? { name, icon: '📦', kind: 'spend' }
}

export const iconOf = (name: string | null | undefined) => categoryOf(name)?.icon ?? '❓'
