import type { TaskInput } from '../../core/tasks/hooks'

/**
 * Suggestions offered when the chore list is empty. All of them are editable
 * after adding. Effort scores follow the examples in the plan where given
 * (litter 1, laundry 2, bedsheets 2, stove top 6); the rest are guesses.
 */
export const STARTER_CHORES: TaskInput[] = [
  { title: 'Scoop litter boxes', interval_value: 1, interval_unit: 'days', effort: 1, est_minutes: 5, time_of_day: 'any', show_banner: true, notes: null },
  { title: 'Empty dishwasher', interval_value: 1, interval_unit: 'days', effort: 2, est_minutes: 10, time_of_day: 'any', show_banner: true, notes: null },
  { title: 'Wipe kitchen counters', interval_value: 1, interval_unit: 'days', effort: 1, est_minutes: 5, time_of_day: 'evening', show_banner: false, notes: null },
  { title: 'Take out trash and recycling', interval_value: 3, interval_unit: 'days', effort: 2, est_minutes: 5, time_of_day: 'any', show_banner: false, notes: null },
  { title: 'Laundry (wash, dry, put away)', interval_value: 1, interval_unit: 'weeks', effort: 2, est_minutes: 30, time_of_day: 'any', show_banner: false, notes: null },
  { title: 'Wash bedsheets', interval_value: 2, interval_unit: 'weeks', effort: 2, est_minutes: 20, time_of_day: 'any', show_banner: false, notes: null },
  { title: 'Vacuum', interval_value: 1, interval_unit: 'weeks', effort: 4, est_minutes: 30, time_of_day: 'any', show_banner: false, notes: null },
  { title: 'Clean bathroom', interval_value: 1, interval_unit: 'weeks', effort: 5, est_minutes: 30, time_of_day: 'any', show_banner: false, notes: null },
  { title: 'Clean stove top', interval_value: 1, interval_unit: 'weeks', effort: 6, est_minutes: 20, time_of_day: 'any', show_banner: false, notes: null },
]
