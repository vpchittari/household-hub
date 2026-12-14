import type { Phase } from './predict'

/**
 * What each phase of the cycle looks and feels like on the Home card, the
 * "Today" tips, and the nutrients each phase calls for.
 *
 * `nutrients` are the tags kitchen foods will carry (a later update): during
 * the menstrual phase the tip will suggest foods you have that are tagged
 * "iron", and so on. Keep these keys in step with the food tags.
 */
export type PhaseInfo = {
  key: Phase
  label: string
  /** The big picture in the corner, plus small sparkles around it. */
  emoji: string
  sparkles: string[]
  /** Tailwind classes for the card (background, text) and its inner pieces. */
  card: string
  inner: string
  button: string
  nutrients: string[]
  /** A few tips; one is picked per day so they rotate. */
  tips: string[]
}

export const PHASES: Record<Phase, PhaseInfo> = {
  menstrual: {
    key: 'menstrual',
    label: 'menstrual phase',
    emoji: '🌙',
    sparkles: ['✦', '✦', '✦'],
    card: 'bg-gradient-to-br from-indigo-950 via-[#3b2a6b] to-[#5b3a6e] text-violet-50',
    inner: 'bg-white/10',
    button: 'bg-white/15',
    nutrients: ['iron', 'vitamin-c', 'warming'],
    tips: [
      'Take it easy today: rest, stay warm, and eat iron-rich foods like spinach, lentils and warm soups. 🍲',
      'Slow day. A heat pad, an early night, and something warm: soup, stew or ginger tea. 🫖',
      'Iron and vitamin C go well together: spinach with lemon, beans with peppers, or red meat with greens. 🥬',
      'Gentle movement can ease cramps: a short walk or some stretching, then rest. 🛋️',
    ],
  },
  follicular: {
    key: 'follicular',
    label: 'follicular phase',
    emoji: '🌱',
    sparkles: ['🍃', '🍃'],
    card: 'bg-gradient-to-br from-emerald-50 via-emerald-100 to-green-200 text-emerald-950',
    inner: 'bg-white/65',
    button: 'bg-white/80',
    nutrients: ['protein', 'fermented', 'fresh'],
    tips: [
      'Energy is coming back. A good time to start something new. Eat fresh: leafy greens, eggs, citrus and yogurt. 🥗',
      'Feeling lighter? Plan the week, try a new recipe, start that project. Fuel it with eggs, greens and kimchi or yogurt. 🥚',
      'Good days for a harder workout. Protein and fresh veggies help you bounce back. 🏃‍♀️',
    ],
  },
  ovulation: {
    key: 'ovulation',
    label: 'ovulation',
    emoji: '☀️',
    sparkles: ['✨', '✨'],
    card: 'bg-gradient-to-br from-yellow-100 via-amber-200 to-orange-300 text-orange-950',
    inner: 'bg-white/60',
    button: 'bg-white/80',
    nutrients: ['fiber', 'antioxidants', 'omega-3'],
    tips: [
      'Peak energy: get out and go! Great day for a workout or plans. Keep meals light and bright: salads, berries, quinoa, salmon. 🥑',
      'You might feel your most social today. Say yes to plans. Fresh fruit and fish keep you going. 🍓',
      'Big-energy day: tackle the hard stuff. Fiber-rich food like veggies and whole grains helps. 🌾',
    ],
  },
  luteal: {
    key: 'luteal',
    label: 'luteal phase',
    emoji: '💗',
    sparkles: ['💋', '✨'],
    card: 'bg-gradient-to-br from-rose-50 via-pink-100 to-pink-200 text-pink-950',
    inner: 'bg-white/60',
    button: 'bg-white/85',
    nutrients: ['magnesium', 'complex-carbs', 'b6'],
    tips: [
      'Feeling flirty? Enjoy it. Slow down as the week goes on. Comfort that helps: sweet potato, dark chocolate, nuts and bananas. 🍫',
      'Cravings are normal now. Complex carbs and magnesium help: oats, sweet potato, pumpkin seeds, a square of dark chocolate. 🍠',
      'Wind down a little earlier tonight. Bananas, nuts and warm milk are good friends this week. 🍌',
    ],
  },
}

/** First day of a period gets its own note. */
export const PERIOD_STARTED_TIP = 'Period started today. Take it easy today and eat more iron: spinach, lentils and warm soups. 🍲'
export const LATE_TIP = 'Cycles shift sometimes: stress, travel and sleep all play a part. Tap 🩸 when it starts.'

/** One tip per day, rotating, the same all day on both phones. */
export function tipFor(phase: Phase, today: string): string {
  const tips = PHASES[phase].tips
  const n = today.split('-').reduce((a, b) => a + Number(b), 0)
  return tips[n % tips.length]
}
