/**
 * TypeScript shapes of the database tables, so a typo in a column name is a
 * compile error instead of a runtime bug.
 *
 * Written by hand for week 1. Once your Supabase project exists you can
 * regenerate it exactly from the live schema (see docs/setup.md):
 *   npx supabase gen types typescript --project-id <your-project-ref> > src/lib/database.types.ts
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      households: {
        Row: {
          id: string
          name: string
          timezone: string
          city: string
          latitude: number
          longitude: number
          invite_code: string
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          name: string
          timezone?: string
          city?: string
          latitude?: number
          longitude?: number
          invite_code: string
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['households']['Insert']>
        Relationships: []
      }
      members: {
        Row: {
          id: string
          household_id: string
          auth_user_id: string | null
          display_name: string
          color: string
          avatar: string | null
          photo_path: string | null
          role: 'adult' | 'child'
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          household_id: string
          auth_user_id?: string | null
          display_name: string
          color?: string
          avatar?: string | null
          photo_path?: string | null
          role?: 'adult' | 'child'
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['members']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'members_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      }
      pets: {
        Row: {
          id: string
          household_id: string
          name: string
          species: string
          avatar: string | null
          photo_path: string | null
          birthday: string | null
          vet: string | null
          notes: string | null
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          species?: string
          avatar?: string | null
          photo_path?: string | null
          birthday?: string | null
          vet?: string | null
          notes?: string | null
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['pets']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'pets_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      }
      tasks: {
        Row: TaskRow
        Insert: {
          id?: string
          household_id: string
          title: string
          icon?: string | null
          area?: TaskArea
          interval_value?: number
          interval_unit?: IntervalUnit
          interval_max?: number | null
          care?: TaskCare | null
          effort?: number
          est_minutes?: number | null
          time_of_day?: TimeOfDay
          show_banner?: boolean
          pet_id?: string | null
          notes?: string | null
          active?: boolean
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['tasks']['Insert']>
        Relationships: []
      }
      pet_supplies: {
        Row: PetSupplyRow
        Insert: Partial<PetSupplyRow> & { household_id: string; name: string }
        Update: Partial<PetSupplyRow>
        Relationships: []
      }
      food_items: {
        Row: FoodItemRow
        Insert: {
          id?: string
          household_id: string
          name: string
          place?: FoodPlace
          category?: string
          icon?: string | null
          level?: FoodLevel
          count?: number
          bought_on?: string
          keeps_days?: number | null
          photo_path?: string | null
          notes?: string | null
          updated_at?: string
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['food_items']['Insert']>
        Relationships: []
      }
      notes: {
        Row: NoteRow
        Insert: Partial<NoteRow> & { household_id: string; text: string }
        Update: Partial<NoteRow>
        Relationships: []
      }
      feedback: {
        Row: FeedbackRow
        Insert: Partial<FeedbackRow> & { household_id: string; text: string }
        Update: Partial<FeedbackRow>
        Relationships: []
      }
      cycle_periods: {
        Row: CyclePeriodRow
        Insert: Partial<CyclePeriodRow> & { household_id: string; start_on: string }
        Update: Partial<CyclePeriodRow>
        Relationships: []
      }
      cycle_days: {
        Row: CycleDayRow
        Insert: Partial<CycleDayRow> & { household_id: string; day: string; kind: CycleDayKind }
        Update: Partial<CycleDayRow>
        Relationships: []
      }
      meals: {
        Row: MealRow
        Insert: Partial<MealRow> & { household_id: string; name: string }
        Update: Partial<MealRow>
        Relationships: []
      }
      meal_slots: {
        Row: MealSlotRow
        Insert: Partial<MealSlotRow> & { household_id: string; day: string; slot: MealSlotKey }
        Update: Partial<MealSlotRow>
        Relationships: []
      }
      grocery_trips: {
        Row: GroceryTripRow
        Insert: Partial<GroceryTripRow> & { household_id: string }
        Update: Partial<GroceryTripRow>
        Relationships: []
      }
      finance_checking: {
        Row: FinanceCheckingRow
        Insert: Partial<FinanceCheckingRow> & { household_id: string; balance: number; balance_on: string }
        Update: Partial<FinanceCheckingRow>
        Relationships: []
      }
      finance_pay: {
        Row: FinancePayRow
        Insert: Partial<FinancePayRow> & { household_id: string; member_id: string; amount: number; every_days: number; pay_on: string }
        Update: Partial<FinancePayRow>
        Relationships: []
      }
      finance_bills: {
        Row: FinanceBillRow
        Insert: Partial<FinanceBillRow> & { household_id: string; name: string; amount: number; due_day: number }
        Update: Partial<FinanceBillRow>
        Relationships: []
      }
      finance_cards: {
        Row: FinanceCardRow
        Insert: Partial<FinanceCardRow> & { household_id: string; name: string; due_day: number }
        Update: Partial<FinanceCardRow>
        Relationships: []
      }
      card_statements: {
        Row: CardStatementRow
        Insert: Partial<CardStatementRow> & { household_id: string; card_name: string; period_from: string; period_to: string; total: number }
        Update: Partial<CardStatementRow>
        Relationships: []
      }
      finance_paid: {
        Row: FinancePaidRow
        Insert: Partial<FinancePaidRow> & { household_id: string; kind: 'card' | 'bill'; ref_id: string; month: string; amount: number }
        Update: Partial<FinancePaidRow>
        Relationships: []
      }
      savings_jars: {
        Row: SavingsJarRow
        Insert: Partial<SavingsJarRow> & { household_id: string; name: string }
        Update: Partial<SavingsJarRow>
        Relationships: []
      }
      finance_moves: {
        Row: FinanceMoveRow
        Insert: Partial<FinanceMoveRow> & { household_id: string; account: 'checking' | 'savings'; amount: number }
        Update: Partial<FinanceMoveRow>
        Relationships: []
      }
      budget_lines: {
        Row: BudgetLineRow
        Insert: Partial<BudgetLineRow> & { household_id: string; name: string; money_category: string; amount: number }
        Update: Partial<BudgetLineRow>
        Relationships: []
      }
      calendar_events: {
        Row: CalendarEventRow
        Insert: Partial<CalendarEventRow> & { household_id: string; title: string; starts_on: string }
        Update: Partial<CalendarEventRow>
        Relationships: []
      }
      office_days: {
        Row: OfficeDayRow
        Insert: Partial<OfficeDayRow> & { household_id: string; member_id: string; day: string; mode: OfficeMode }
        Update: Partial<OfficeDayRow>
        Relationships: []
      }
      office_usual: {
        Row: OfficeUsualRow
        Insert: Partial<OfficeUsualRow> & { household_id: string; member_id: string; weekday: number; mode: OfficeMode }
        Update: Partial<OfficeUsualRow>
        Relationships: []
      }
      money_stores: {
        Row: MoneyStoreRow
        Insert: Partial<MoneyStoreRow> & { household_id: string; name: string }
        Update: Partial<MoneyStoreRow>
        Relationships: []
      }
      budget_months: {
        Row: BudgetMonthRow
        Insert: Partial<BudgetMonthRow> & { household_id: string; member_id: string; month: string; category: string; amount: number }
        Update: Partial<BudgetMonthRow>
        Relationships: []
      }
      shopping_items: {
        Row: ShoppingItemRow
        Insert: Partial<ShoppingItemRow> & { household_id: string; name: string }
        Update: Partial<ShoppingItemRow>
        Relationships: []
      }
      task_completions: {
        Row: {
          id: string
          household_id: string
          task_id: string
          member_id: string
          done_at: string
          minutes: number | null
          note: string | null
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          household_id: string
          task_id: string
          member_id: string
          done_at?: string
          minutes?: number | null
          note?: string | null
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['task_completions']['Insert']>
        Relationships: []
      }
      events: {
        Row: {
          id: string
          household_id: string
          member_id: string | null
          type: string
          subject_type: string
          subject_id: string | null
          quantity: number | null
          occurred_at: string
          data: Json
          created_at: string
          created_by: string | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
    }
    Views: {
      task_status: {
        Row: TaskRow & { last_done_at: string | null; last_done_by: string | null }
        Relationships: []
      }
    }
    Functions: {
      replace_budget_month: {
        Args: { p_member: string; p_month: string; p_totals: Record<string, number> }
        Returns: undefined
      }
      create_household: {
        Args: { p_household_name: string; p_display_name: string }
        Returns: string
      }
      join_household: {
        Args: { p_invite_code: string; p_display_name: string }
        Returns: string
      }
      my_household_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export type NoteKind = 'buy' | 'todo' | 'reminder' | 'gift' | 'money' | 'packing' | 'package' | 'return' | 'thought'
export type NoteVisibility = 'me' | 'everyone'
export type NoteSortedBy = 'pending' | 'rules' | 'ai' | 'you'
export type ChecklistItem = { text: string; done: boolean }

type NoteRow = {
  id: string
  household_id: string
  author_id: string
  text: string
  title: string | null
  icon: string | null
  kind: NoteKind
  visibility: NoteVisibility
  /** 'YYYY-MM-DD': show a banner on Home from this day. */
  remind_on: string | null
  /** 'YYYY-MM-DD': when the thing happens. */
  event_on: string | null
  amount: number | null
  person: string | null
  /** A link: tracking page, product, anything (http/https only). */
  url: string | null
  /** Where: a return's drop-off, or the store or carrier a package comes from. */
  place: string | null
  checklist: ChecklistItem[]
  photo_path: string | null
  sorted_by: NoteSortedBy
  done_at: string | null
  done_by: string | null
  updated_at: string
  created_at: string
}

export type FeedbackKind = 'bug' | 'idea'

type FeedbackRow = {
  id: string
  household_id: string
  kind: FeedbackKind
  text: string
  context: string | null
  done_at: string | null
  created_at: string
  created_by: string | null
}

type CyclePeriodRow = {
  id: string
  household_id: string
  /** 'YYYY-MM-DD' */
  start_on: string
  /** 'YYYY-MM-DD', or null: assume the usual length. */
  end_on: string | null
  /** The start date is a guess: shown, but not used for averages. */
  estimated: boolean
  created_at: string
  created_by: string | null
}

export type CycleDayKind = 'ovulation' | 'sex' | 'symptom'

type CycleDayRow = {
  id: string
  household_id: string
  /** 'YYYY-MM-DD' */
  day: string
  kind: CycleDayKind
  /** For symptoms: a key from core/cycle/symptoms.ts or your own words. '' otherwise. */
  symptom: string
  created_at: string
  created_by: string | null
}

export type MealSlotKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks'
/** meal: items from the library · own: everyone fends for themselves. */
export type MealSlotKind = 'meal' | 'delivery' | 'out' | 'leftovers' | 'own' | 'skipped'
/** One thing on a plate: a meal from the library (or just a name). */
export type MealItem = {
  meal_id: string | null
  name: string
  icon: string | null
  /** A member id when only they eat it; null = everyone. */
  for: string | null
  /** Leftovers of a meal-prep recipe cooked earlier. */
  prep?: boolean
}

type MealRow = {
  id: string
  household_id: string
  name: string
  icon: string | null
  cook_minutes: number | null
  /** 1–10, like chores. */
  effort: number | null
  /** One ingredient per line. */
  ingredients: string
  notes: string
  /** How many meals one cook makes (meal prep). */
  makes: number
  created_at: string
  created_by: string | null
}

type MealSlotRow = {
  id: string
  household_id: string
  /** 'YYYY-MM-DD' */
  day: string
  slot: MealSlotKey
  kind: MealSlotKind
  items: MealItem[]
  /** Member ids. */
  cooked_by: string[]
  place: string | null
  /** Delivery and eating out only. numeric comes back as a number or a string. */
  cost: number | string | null
  paid_by: string | null
  split: boolean
  updated_at: string
  updated_by: string | null
}

export type ReceiptLineKind = 'food' | 'household' | 'cat' | 'other'
/** One line of a scanned receipt. */
export type ReceiptLine = {
  /** A clean name, e.g. "Baby spinach". */
  name: string
  /** The receipt's own text, e.g. "ORG BABY SPINACH 5OZ". */
  raw: string
  quantity: number
  price: number | null
  kind: ReceiptLineKind
}

/** The Money app's shared store list (see src/core/money/stores.ts). */
type MoneyStoreRow = {
  id: string
  household_id: string
  name: string
  aliases: string[]
  category: string | null
  ask: boolean
  watch: boolean
  updated_at: string
  created_by: string | null
}

/** One person's family spending for a category in a month, uploaded from the Money app. */
type BudgetMonthRow = {
  household_id: string
  member_id: string
  /** 'YYYY-MM-01' */
  month: string
  category: string
  amount: number | string
  uploaded_at: string
}

type GroceryTripRow = {
  id: string
  household_id: string
  /** 'YYYY-MM-DD' */
  shopped_on: string
  total: number | string | null
  store: string | null
  tax: number | string | null
  /** From a scanned receipt; empty otherwise. */
  items: ReceiptLine[]
  /** Photos in the private "receipts" bucket. */
  receipt_paths: string[]
  created_at: string
  created_by: string | null
}

export type ShoppingListKey = 'grocery' | 'urgent' | 'wishlist'

type ShoppingItemRow = {
  id: string
  household_id: string
  name: string
  /** Which of the three lists it's on. */
  list: ShoppingListKey
  note_id: string | null
  bought_at: string | null
  bought_by: string | null
  created_at: string
  created_by: string | null
}

export type FoodPlace = 'fridge' | 'freezer' | 'pantry' | 'spices' | 'produce' | 'other'
export type FoodLevel = 'full' | 'half' | 'low' | 'out'

type FoodItemRow = {
  id: string
  household_id: string
  name: string
  place: FoodPlace
  category: string
  icon: string | null
  level: FoodLevel
  count: number
  /** 'YYYY-MM-DD', the oldest pack's purchase date. */
  bought_on: string
  keeps_days: number | null
  photo_path: string | null
  notes: string | null
  updated_at: string
  created_at: string
  created_by: string | null
}

export type TaskArea = 'chores' | 'cats' | 'upkeep' | 'meds'
export type IntervalUnit = 'hours' | 'days' | 'weeks' | 'months' | 'years'
export type TimeOfDay = 'any' | 'morning' | 'evening'
export type TaskCare = 'scoop' | 'litter' | 'fountain' | 'plates' | 'feeder' | 'nails' | 'teeth' | 'dose' | 'reorder' | 'other'

type PetSupplyRow = {
  id: string
  household_id: string
  name: string
  icon: string | null
  /** What one of them is: 'box', 'bag', 'case'. */
  unit: string
  /** e.g. "12 cans". */
  unit_note: string | null
  /** How many you have, counting the one in use. */
  count: number
  /** Low (time to buy) at this many or fewer. */
  low_at: number
  /** Roughly how long one lasts. */
  lasts_days: number | null
  /** When the one in use was opened. */
  opened_at: string | null
  active: boolean
  updated_at: string
  updated_by: string | null
  created_at: string
  created_by: string | null
}

type TaskRow = {
  id: string
  household_id: string
  title: string
  icon: string | null
  area: TaskArea
  interval_value: number
  interval_unit: IntervalUnit
  /** Upper end of "every 3–4 weeks" (same unit), or null for an exact interval. */
  interval_max: number | null
  /** What kind of cat care this is (null for ordinary chores). */
  care: TaskCare | null
  effort: number
  est_minutes: number | null
  time_of_day: TimeOfDay
  show_banner: boolean
  pet_id: string | null
  notes: string | null
  active: boolean
  created_at: string
  created_by: string | null
}

export type Household = Database['public']['Tables']['households']['Row']
export type Member = Database['public']['Tables']['members']['Row']
export type Pet = Database['public']['Tables']['pets']['Row']
export type Task = Database['public']['Tables']['tasks']['Row']
export type TaskWithStatus = Database['public']['Views']['task_status']['Row']
export type TaskCompletion = Database['public']['Tables']['task_completions']['Row']
export type FoodItem = Database['public']['Tables']['food_items']['Row']
export type Note = Database['public']['Tables']['notes']['Row']
export type ShoppingItem = Database['public']['Tables']['shopping_items']['Row']
export type Feedback = Database['public']['Tables']['feedback']['Row']
export type PetSupply = Database['public']['Tables']['pet_supplies']['Row']
export type CyclePeriod = Database['public']['Tables']['cycle_periods']['Row']
export type CycleDay = Database['public']['Tables']['cycle_days']['Row']
export type Meal = Database['public']['Tables']['meals']['Row']
export type MealSlot = Database['public']['Tables']['meal_slots']['Row']
export type GroceryTrip = Database['public']['Tables']['grocery_trips']['Row']
export type MoneyStore = MoneyStoreRow
export type BudgetMonth = BudgetMonthRow

// ---------------------------------------------------------------------------
// Finance (week 13). Amounts come back from Postgres as numbers or numeric strings; use Number().
// ---------------------------------------------------------------------------
type FinanceCheckingRow = { household_id: string; balance: number; balance_on: string; updated_at: string }
type FinancePayRow = { id: string; household_id: string; member_id: string; amount: number; every_days: 7 | 14; pay_on: string }
type FinanceBillRow = { id: string; household_id: string; name: string; emoji: string | null; amount: number; due_day: number; created_at: string }
type FinanceCardRow = { id: string; household_id: string; name: string; owner_id: string | null; due_day: number; autopay: boolean; created_at: string }
type CardStatementRow = {
  household_id: string
  card_name: string
  period_from: string
  period_to: string
  total: number
  family: number
  personal: number
  owed: number
  returns: number
  unsorted: number
  uploaded_by: string | null
  uploaded_at: string
}
type FinancePaidRow = { id: string; household_id: string; kind: 'card' | 'bill'; ref_id: string; month: string; amount: number; from_joint: number; paid_on: string; created_at: string; created_by: string | null }
type SavingsJarRow = { id: string; household_id: string; name: string; emoji: string | null; goal: number | null; created_at: string }
type FinanceMoveRow = { id: string; household_id: string; account: 'checking' | 'savings'; jar_id: string | null; amount: number; note: string | null; moved_on: string; created_at: string; created_by: string | null }
type BudgetLineRow = { id: string; household_id: string; name: string; emoji: string | null; money_category: string; amount: number; created_at: string }

export type FinanceChecking = FinanceCheckingRow
export type FinancePay = FinancePayRow
export type FinanceBill = FinanceBillRow
export type FinanceCard = FinanceCardRow
export type CardStatement = CardStatementRow
export type FinancePaid = FinancePaidRow
export type SavingsJar = SavingsJarRow
export type FinanceMove = FinanceMoveRow
export type BudgetLine = BudgetLineRow

// ---------------------------------------------------------------------------
// Calendar (week 14)
// ---------------------------------------------------------------------------
export type OfficeMode = 'home' | 'drive' | 'train'
export type CalendarEventKind = 'event' | 'birthday' | 'anniversary' | 'yearly'
export type CalendarRepeat = 'none' | 'weekly' | 'monthly' | 'yearly'
type CalendarEventRow = {
  id: string
  household_id: string
  title: string
  emoji: string | null
  kind: CalendarEventKind
  starts_on: string
  /** 'HH:MM:SS', or null for all day. */
  start_time: string | null
  minutes: number | null
  /** Member ids it's for; empty = everyone. */
  who: string[]
  repeat: CalendarRepeat
  repeat_until: string | null
  year: number | null
  remind: 'none' | 'day' | 'day_before'
  place: string | null
  note: string | null
  uid: string | null
  created_at: string
  created_by: string | null
}
type OfficeDayRow = { household_id: string; member_id: string; day: string; mode: OfficeMode; updated_at: string }
type OfficeUsualRow = { household_id: string; member_id: string; weekday: number; mode: OfficeMode }
export type CalendarEvent = CalendarEventRow
export type OfficeDay = OfficeDayRow
export type OfficeUsual = OfficeUsualRow
