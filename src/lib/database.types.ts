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

type TaskRow = {
  id: string
  household_id: string
  title: string
  icon: string | null
  area: TaskArea
  interval_value: number
  interval_unit: IntervalUnit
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
