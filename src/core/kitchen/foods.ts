import type { PlaceKey } from './places'

/**
 * What the app knows about food: food groups (with an icon, where they usually
 * go and roughly how long they keep), and a list of common groceries for
 * autocomplete.
 *
 * Shelf lives are rough guides for an UNOPENED item, in days, per place.
 * They follow the household's rules (fruit and veg 1 week, milk 2 weeks,
 * eggs 3 weeks, pantry staples 2 years) and USDA FoodKeeper guidance for raw
 * fish and meat. Every item's "keeps for" can be changed in the app.
 */

type Keeps = Partial<Record<PlaceKey, number>>

export type Category = {
  key: string
  label: string
  icon: string
  /** Where it goes when you don't say. */
  place: PlaceKey
  keeps: Keeps
}

const RAW_MEAT_FREEZER = { fridge: 2 }

export const CATEGORIES: Category[] = [
  { key: 'fish', label: 'Fish', icon: '🐟', place: 'freezer', keeps: { ...RAW_MEAT_FREEZER, freezer: 180 } },
  { key: 'seafood', label: 'Seafood', icon: '🦐', place: 'freezer', keeps: { ...RAW_MEAT_FREEZER, freezer: 180 } },
  { key: 'poultry', label: 'Chicken & poultry', icon: '🍗', place: 'freezer', keeps: { ...RAW_MEAT_FREEZER, freezer: 270 } },
  { key: 'meat', label: 'Meat', icon: '🥩', place: 'freezer', keeps: { fridge: 3, freezer: 180 } },
  { key: 'dairy', label: 'Dairy', icon: '🥛', place: 'fridge', keeps: { fridge: 14, freezer: 90 } },
  { key: 'eggs', label: 'Eggs', icon: '🥚', place: 'fridge', keeps: { fridge: 21 } },
  { key: 'produce', label: 'Fruits & veggies', icon: '🥬', place: 'produce', keeps: { produce: 7, fridge: 7, freezer: 240 } },
  { key: 'bakery', label: 'Bread & bakery', icon: '🍞', place: 'pantry', keeps: { pantry: 7, fridge: 14, freezer: 90, other: 7 } },
  { key: 'snacks', label: 'Snacks', icon: '🍿', place: 'pantry', keeps: { pantry: 60, other: 60 } },
  { key: 'drinks', label: 'Drinks', icon: '🧃', place: 'pantry', keeps: { pantry: 180, fridge: 10 } },
  { key: 'tea', label: 'Tea & coffee', icon: '🍵', place: 'pantry', keeps: { pantry: 730 } },
  { key: 'spices', label: 'Spices', icon: '🌶️', place: 'spices', keeps: { spices: 730, pantry: 730 } },
  { key: 'staples', label: 'Rice, flour & dry goods', icon: '🍚', place: 'pantry', keeps: { pantry: 730 } },
  { key: 'canned', label: 'Cans & jars', icon: '🥫', place: 'pantry', keeps: { pantry: 730, fridge: 30 } },
  { key: 'condiments', label: 'Sauces & condiments', icon: '🫙', place: 'fridge', keeps: { fridge: 180, pantry: 365 } },
  { key: 'frozen', label: 'Frozen foods', icon: '🧊', place: 'freezer', keeps: { freezer: 240 } },
  { key: 'leftovers', label: 'Leftovers', icon: '🍱', place: 'fridge', keeps: { fridge: 4, freezer: 90 } },
  { key: 'other', label: 'Other', icon: '🧺', place: 'other', keeps: {} },
]

export function categoryOf(key: string): Category {
  return CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1]
}

/**
 * Roughly how many days something keeps in a place, or null if we don't know.
 * A catalog item's own number (e.g. bananas: 5) only applies in its group's
 * usual place; salmon keeps 90 days frozen but still only 2 in the fridge.
 */
export function keepsDays(category: string, place: PlaceKey, catalogKeeps?: number): number | null {
  const group = categoryOf(category)
  if (catalogKeeps && place === group.place) return catalogKeeps
  return group.keeps[place] ?? null
}

/**
 * Common groceries: "Name | category | icon (optional) | keeps days (optional)".
 * Add a line to teach the app a new food.
 */
const CATALOG_TEXT = `
Salmon | fish | | 90
Salmon fillets | fish | | 90
Tilapia | fish
Cod | fish
Tuna steaks | fish | | 90
Mahi mahi | fish
Swai | fish
Catfish | fish
Pomfret | fish
Kingfish | fish | | 90
Mackerel | fish | | 90
Sardines | fish | | 90
Trout | fish | | 90
Halibut | fish
Sea bass | fish
Pollock | fish
Haddock | fish
Snapper | fish
Shrimp | seafood | 🦐
Prawns | seafood | 🦐
Scallops | seafood | 🐚
Crab | seafood | 🦀
Lobster | seafood | 🦞
Squid | seafood | 🦑
Mussels | seafood | 🦪
Chicken breast | poultry
Chicken thighs | poultry
Boneless chicken thighs | poultry
Chicken drumsticks | poultry
Chicken wings | poultry
Chicken legs | poultry
Chicken tenders | poultry
Whole chicken | poultry | 🐔 | 365
Ground chicken | poultry | | 120
Chicken curry cut | poultry
Ground turkey | poultry | | 120
Turkey | poultry | 🦃
Ground beef | meat | | 120
Steak | meat
Lamb | meat
Goat meat | meat
Pork chops | meat
Bacon | meat | 🥓 | 30
Sausages | meat | 🌭 | 60
Ham | meat | 🍖
Milk | dairy | 🥛 | 14
Oat milk | dairy | 🥛 | 10
Almond milk | dairy | 🥛 | 10
Yogurt | dairy | 🥣 | 14
Greek yogurt | dairy | 🥣 | 14
Curd | dairy | 🥣 | 10
Butter | dairy | 🧈 | 60
Ghee | dairy | 🧈 | 180
Cheese | dairy | 🧀 | 30
Shredded cheese | dairy | 🧀 | 21
Cream cheese | dairy | 🧀 | 21
Paneer | dairy | 🧀 | 7
Heavy cream | dairy | 🥛 | 10
Sour cream | dairy | 🥛 | 14
Eggs | eggs | 🥚
Apples | produce | 🍎 | 21
Bananas | produce | 🍌 | 5
Oranges | produce | 🍊 | 14
Lemons | produce | 🍋 | 21
Limes | produce | 🍋 | 21
Grapes | produce | 🍇
Strawberries | produce | 🍓 | 4
Blueberries | produce | 🫐
Mangoes | produce | 🥭
Pineapple | produce | 🍍 | 4
Watermelon | produce | 🍉
Avocados | produce | 🥑 | 5
Tomatoes | produce | 🍅
Potatoes | produce | 🥔 | 21
Sweet potatoes | produce | 🍠 | 21
Onions | produce | 🧅 | 30
Red onions | produce | 🧅 | 30
Garlic | produce | 🧄 | 60
Ginger | produce | 🫚 | 21
Carrots | produce | 🥕 | 21
Broccoli | produce | 🥦 | 5
Cauliflower | produce | 🥦
Spinach | produce | 🥬 | 5
Lettuce | produce | 🥬 | 5
Cilantro | produce | 🌿 | 5
Mint | produce | 🌿 | 5
Green chillies | produce | 🌶️ | 10
Bell peppers | produce | 🫑
Cucumbers | produce | 🥒
Zucchini | produce | 🥒
Eggplant | produce | 🍆
Okra | produce | 🫛 | 4
Green beans | produce | 🫛
Corn | produce | 🌽 | 3
Mushrooms | produce | 🍄 | 5
Celery | produce | 🥬 | 14
Bread | bakery | 🍞
Sandwich bread | bakery | 🍞
Bagels | bakery | 🥯
Tortillas | bakery | 🫓 | 14
Pita | bakery | 🫓
Naan | bakery | 🫓
Croissants | bakery | 🥐 | 3
Baguette | bakery | 🥖 | 2
Chips | snacks | 🥔
Tortilla chips | snacks | 🌮
Popcorn | snacks | 🍿
Crackers | snacks | 🍘 | 180
Cookies | snacks | 🍪
Chocolate | snacks | 🍫 | 365
Nuts | snacks | 🥜 | 180
Granola bars | snacks | 🍫 | 180
Pretzels | snacks | 🥨
Juice | drinks | 🧃
Orange juice | drinks | 🧃
Soda | drinks | 🥤 | 270
Sparkling water | drinks | 💧 | 365
Coconut water | drinks | 🥥
Tea | tea | 🍵
Green tea | tea | 🍵
Chai | tea | 🍵
Coffee | tea | ☕ | 180
Coffee beans | tea | ☕ | 180
Cumin | spices | 🌰
Cumin seeds | spices | 🌰
Turmeric | spices | 🟡
Chili powder | spices | 🌶️
Red chili flakes | spices | 🌶️
Kashmiri chili powder | spices | 🌶️
Paprika | spices | 🌶️
Coriander powder | spices | 🌿
Garam masala | spices | 🫙
Curry powder | spices | 🫙
Black pepper | spices | ⚫
Cinnamon | spices | 🪵
Cardamom | spices | 🟢
Cloves | spices | 🌰
Mustard seeds | spices | 🟡
Fenugreek | spices | 🌿
Bay leaves | spices | 🍃
Oregano | spices | 🌿
Basil | spices | 🌿
Thyme | spices | 🌿
Garlic powder | spices | 🧄
Onion powder | spices | 🧅
Ginger powder | spices | 🫚
Salt | spices | 🧂 | 3650
Rice | staples | 🍚
Basmati rice | staples | 🍚
Flour | staples | 🌾
Atta | staples | 🌾
Sugar | staples | 🍬
Lentils | staples | 🫘
Dal | staples | 🫘
Chickpeas | staples | 🫘
Pasta | staples | 🍝
Noodles | staples | 🍜
Oats | staples | 🥣 | 365
Cereal | staples | 🥣 | 180
Cooking oil | staples | 🫒 | 365
Olive oil | staples | 🫒 | 365
Honey | staples | 🍯 | 3650
Peanut butter | staples | 🥜 | 180
Canned tomatoes | canned | 🥫
Coconut milk | canned | 🥥
Beans | canned | 🫘
Tuna can | canned | 🐟
Jam | condiments | 🍓
Ketchup | condiments | 🍅
Mayonnaise | condiments | 🫙 | 60
Mustard | condiments | 🫙
Soy sauce | condiments | 🫙 | 365
Hot sauce | condiments | 🌶️
Pickle | condiments | 🫙
Frozen peas | frozen | 🫛
Frozen vegetables | frozen | 🥦
Frozen berries | frozen | 🫐
Ice cream | frozen | 🍨 | 60
Frozen pizza | frozen | 🍕
Dumplings | frozen | 🥟
Parathas | frozen | 🫓
Leftovers | leftovers | 🍱
`

export type Food = { name: string; category: string; icon: string; keeps?: number }

export const FOOD_CATALOG: Food[] = CATALOG_TEXT.trim()
  .split('\n')
  .map((line) => {
    const [name, category, icon, keeps] = line.split('|').map((s) => s.trim())
    return { name, category, icon: icon || categoryOf(category).icon, keeps: keeps ? Number(keeps) : undefined }
  })

/** Words that give away a food group, for names that aren't in the catalog. */
const CATEGORY_RULES: [RegExp, string][] = [
  [/shrimp|prawn|crab|lobster|scallop|squid|clam|mussel|oyster/, 'seafood'],
  [/fish|salmon|tilapia|cod\b|tuna|mahi|swai|catfish|pomfret|kingfish|mackerel|sardine|trout|halibut|bass|pollock|haddock|snapper|rohu|hilsa|anchov/, 'fish'],
  [/chicken|turkey|duck|drumstick|wing|thigh/, 'poultry'],
  [/beef|steak|pork|lamb|goat|mutton|bacon|sausage|ham\b|mince/, 'meat'],
  [/egg/, 'eggs'],
  [/milk|yogh?urt|curd|cheese|butter|ghee|cream|paneer|kefir/, 'dairy'],
  [/frozen|ice cream/, 'frozen'],
  [/bread|bagel|bun|roll|tortilla|pita|naan|croissant|muffin|baguette/, 'bakery'],
  [/\bchips?\b|crisp|cracker|cookie|biscuit|chocolate|candy|popcorn|pretzel|\bnuts?\b|\bbars?\b/, 'snacks'],
  [/tea|coffee|chai/, 'tea'],
  [/juice|soda|water|cola|kombucha|drink/, 'drinks'],
  [/powder|masala|seed|spice|pepper|cumin|turmeric|cinnamon|clove|cardamom|paprika|oregano|thyme|basil|salt|leaves/, 'spices'],
  [/rice|flour|atta|sugar|lentil|dal|bean|pasta|noodle|oat|cereal|oil|quinoa|semolina|rava/, 'staples'],
  [/can\b|canned|tin\b/, 'canned'],
  [/sauce|ketchup|mayo|mustard|jam|pickle|chutney|dressing|vinegar/, 'condiments'],
  [/apple|banana|orange|lemon|lime|grape|berr|mango|melon|pineapple|avocado|tomato|potato|onion|garlic|ginger|carrot|broccoli|spinach|lettuce|kale|cilantro|herb|chilli|chili|pepper|cucumber|zucchini|squash|eggplant|okra|corn|mushroom|celery|cabbage|fruit|veg/, 'produce'],
  [/leftover/, 'leftovers'],
]

export function guessCategory(name: string): string {
  const n = name.toLowerCase()
  return CATEGORY_RULES.find(([re]) => re.test(n))?.[1] ?? 'other'
}

/** Everything the app can fill in from a name: catalog first, then a guess. */
export function foodDefaults(name: string): { name: string; category: string; icon: string; place: PlaceKey; keeps?: number } {
  const trimmed = name.trim()
  const known = FOOD_CATALOG.find((f) => f.name.toLowerCase() === trimmed.toLowerCase())
  if (known) return { ...known, place: categoryOf(known.category).place }
  const category = categoryOf(guessCategory(trimmed))
  return { name: trimmed, category: category.key, icon: category.icon, place: category.place }
}

/** Raw fish and meat: the ones where fridge vs freezer matters most. */
export function isFridgeOrFreezer(category: string): boolean {
  return ['fish', 'seafood', 'poultry', 'meat'].includes(category)
}
