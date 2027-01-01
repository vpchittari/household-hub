import type { CalendarRepeat } from '../../lib/database.types'

/**
 * Reading an invite file (.ics): what email invites and "share event" from
 * Apple or Google Calendar send. Only what the calendar needs is kept.
 * Times in UTC ("…Z") are turned into this device's time; times with a time
 * zone are taken as written (it's almost always your own).
 */

export type InviteEvent = {
  uid: string | null
  title: string
  starts_on: string
  /** 'HH:MM', or null for all day. */
  start_time: string | null
  minutes: number | null
  repeat: CalendarRepeat
  repeat_until: string | null
  place: string | null
  note: string | null
}

const unescape = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim()
const pad = (n: number) => String(n).padStart(2, '0')

/** A DTSTART/DTEND value → the day and 'HH:MM' (null when it's a date). */
function when(value: string, params: string): { day: string; time: string | null; ms: number } | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!m) return null
  const [, y, mo, d, h, mi, , z] = m
  if (!h || /VALUE=DATE(?!-)/i.test(params)) return { day: `${y}-${mo}-${d}`, time: null, ms: Date.UTC(+y, +mo - 1, +d) }
  if (z) {
    const at = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi))
    return { day: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`, time: `${pad(at.getHours())}:${pad(at.getMinutes())}`, ms: at.getTime() }
  }
  return { day: `${y}-${mo}-${d}`, time: `${h}:${mi}`, ms: Date.UTC(+y, +mo - 1, +d, +h, +mi) }
}

/** "PT1H30M", "P1D" → minutes. */
function duration(v: string): number | null {
  const m = v.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/)
  if (!m) return null
  return (+(m[1] ?? 0) * 7 + +(m[2] ?? 0)) * 1440 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0)
}

/** Every event in an invite file, or [] if there are none. */
export function parseIcs(text: string): InviteEvent[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const out: InviteEvent[] = []
  let cur: Record<string, { value: string; params: string }> | null = null
  for (const line of lines) {
    if (/^BEGIN:VEVENT/i.test(line)) cur = {}
    else if (/^END:VEVENT/i.test(line) && cur) {
      const start = cur.DTSTART && when(cur.DTSTART.value, cur.DTSTART.params)
      if (start && cur.SUMMARY) {
        const end = cur.DTEND && when(cur.DTEND.value, cur.DTEND.params)
        const mins = start.time ? (end ? Math.round((end.ms - start.ms) / 60000) : cur.DURATION ? duration(cur.DURATION.value) : null) : null
        const rule = cur.RRULE?.value ?? ''
        const freq = rule.match(/FREQ=(\w+)/i)?.[1]?.toUpperCase()
        const until = rule.match(/UNTIL=(\d{8})/i)?.[1]
        out.push({
          uid: cur.UID ? unescape(cur.UID.value).slice(0, 300) : null,
          title: unescape(cur.SUMMARY.value).slice(0, 120),
          starts_on: start.day,
          start_time: start.time,
          minutes: mins && mins > 0 && mins <= 1440 ? mins : null,
          repeat: freq === 'WEEKLY' ? 'weekly' : freq === 'MONTHLY' ? 'monthly' : freq === 'YEARLY' ? 'yearly' : 'none',
          repeat_until: until ? `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` : null,
          place: cur.LOCATION ? unescape(cur.LOCATION.value).slice(0, 200) || null : null,
          note: cur.DESCRIPTION ? unescape(cur.DESCRIPTION.value).slice(0, 2000) || null : null,
        })
      }
      cur = null
    } else if (cur) {
      const i = line.indexOf(':')
      if (i < 0) continue
      const [name, ...params] = line.slice(0, i).split(';')
      const key = name.toUpperCase()
      if (!(key in cur)) cur[key] = { value: line.slice(i + 1), params: params.join(';') }
    }
  }
  return out
}
