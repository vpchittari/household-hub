/** Symptoms and moods you can tap. Keys are saved in cycle_days.symptom; anything else is your own words. */
export type SymptomInfo = { key: string; label: string; icon: string; mood?: boolean }

export const SYMPTOMS: SymptomInfo[] = [
  { key: 'cramps', label: 'Cramps', icon: '😖' },
  { key: 'back-ache', label: 'Back ache', icon: '🦴' },
  { key: 'leg-ache', label: 'Leg ache', icon: '🦵' },
  { key: 'headache', label: 'Headache', icon: '🤯' },
  { key: 'bloating', label: 'Bloating', icon: '🎈' },
  { key: 'tired', label: 'Tired', icon: '😴' },
  { key: 'breast-tenderness', label: 'Breast tenderness', icon: '💢' },
  { key: 'nausea', label: 'Nausea', icon: '🤢' },
  { key: 'acne', label: 'Acne', icon: '🔴' },
  { key: 'cravings', label: 'Cravings', icon: '🍫' },
  { key: 'mood-good', label: 'Good', icon: '😊', mood: true },
  { key: 'mood-meh', label: 'Meh', icon: '😐', mood: true },
  { key: 'mood-low', label: 'Low', icon: '😢', mood: true },
  { key: 'mood-irritable', label: 'Irritable', icon: '😤', mood: true },
  { key: 'mood-anxious', label: 'Anxious', icon: '😰', mood: true },
]

/** The quick ones on the Home card during a period. */
export const PERIOD_QUICK = ['cramps', 'back-ache', 'leg-ache', 'headache', 'tired']

export function symptomInfo(key: string): SymptomInfo {
  return SYMPTOMS.find((s) => s.key === key) ?? { key, label: key, icon: '📝' }
}
