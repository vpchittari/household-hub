/** "Good morning" before noon, "Good afternoon" until 5 pm, then "Good evening". */
export function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
