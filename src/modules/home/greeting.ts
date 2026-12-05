/** "Good morning" before noon, "Good afternoon" until 5 pm, then "Good evening". */
export function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** A little picture for the time of day: sunrise, sun, sunset, moon. */
export function greetingEmoji(now: Date): string {
  const hour = now.getHours()
  if (hour < 5 || hour >= 21) return '🌙'
  if (hour < 9) return '🌅'
  if (hour < 17) return '☀️'
  return '🌇'
}
