/** A picture for a meal from its name ("French toast" → 🍞). The first match wins. */
const RULES: [RegExp, string][] = [
  [/smoothie|shake/, '🥤'],
  [/toast|bread|bagel/, '🍞'],
  [/pancake|crepe/, '🥞'],
  [/waffle/, '🧇'],
  [/cereal|oat|granola|porridge|muesli/, '🥣'],
  [/egg|omelet|frittata|shakshuka/, '🍳'],
  [/curry|dal|daal|tikka|masala/, '🍛'],
  [/mac|cheese/, '🧀'],
  [/pasta|spaghetti|lasagn|penne/, '🍝'],
  [/ramen|pho|noodle|udon|lo mein/, '🍜'],
  [/pizza/, '🍕'],
  [/burger/, '🍔'],
  [/taco|burrito|quesadilla|enchilada/, '🌮'],
  [/sandwich|wrap|panini/, '🥪'],
  [/salad|bowl/, '🥗'],
  [/soup|stew|chili/, '🍲'],
  [/sushi/, '🍣'],
  [/rice|biryani|risotto/, '🍚'],
  [/chicken|wings/, '🍗'],
  [/steak|beef|pork/, '🥩'],
  [/salmon|fish|tuna|shrimp/, '🐟'],
  [/yogurt|parfait/, '🥛'],
  [/apple/, '🍎'],
  [/banana/, '🍌'],
  [/berr|fruit/, '🍓'],
  [/nut|trail mix|almond/, '🥜'],
  [/chip|popcorn/, '🍿'],
  [/cookie|biscuit/, '🍪'],
  [/cake|brownie|dessert|ice cream/, '🍰'],
  [/coffee|latte/, '☕'],
  [/\btea\b/, '🍵'],
]

export function guessMealIcon(name: string): string {
  const n = name.toLowerCase()
  return RULES.find(([re]) => re.test(n))?.[1] ?? '🍽️'
}
