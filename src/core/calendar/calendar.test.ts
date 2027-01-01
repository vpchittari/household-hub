import { describe, expect, it } from 'vitest'
import type { CalendarEvent, FinanceCard, MealSlot, Note, OfficeDay, OfficeUsual, TaskWithStatus } from '../../lib/database.types'
import { itemsBetween, occurrences, officeMode, remindersFor, weekday, weekStart, yearsLabel } from './calendar'
import { parseIcs } from './ics'

const ev = (o: Partial<CalendarEvent>): CalendarEvent => ({ id: 'e', household_id: 'h', title: 'x', emoji: null, kind: 'event', starts_on: '2027-01-08', start_time: null, minutes: null, who: [], repeat: 'none', repeat_until: null, year: null, remind: 'day', place: null, note: null, uid: null, created_at: '', created_by: null, ...o })

describe('repeating events', () => {
  it('finds each day an event happens', () => {
    expect(occurrences(ev({}), '2027-01-01', '2027-01-31')).toEqual(['2027-01-08'])
    expect(occurrences(ev({ repeat: 'weekly', starts_on: '2026-12-29' }), '2027-01-01', '2027-01-20')).toEqual(['2027-01-05', '2027-01-12', '2027-01-19'])
    expect(occurrences(ev({ repeat: 'monthly', starts_on: '2026-10-31' }), '2027-01-01', '2027-03-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
    expect(occurrences(ev({ repeat: 'yearly', starts_on: '1966-01-10' }), '2027-01-01', '2028-12-31')).toEqual(['2027-01-10', '2028-01-10'])
    expect(occurrences(ev({ repeat: 'weekly', starts_on: '2027-01-05', repeat_until: '2027-01-12' }), '2027-01-01', '2027-01-31')).toEqual(['2027-01-05', '2027-01-12'])
    expect(occurrences(ev({ repeat: 'yearly', starts_on: '2028-03-02' }), '2027-01-01', '2027-12-31')).toEqual([])
  })

  it('counts birthdays and anniversaries', () => {
    expect(yearsLabel({ kind: 'birthday', year: 1966 }, '2027-01-10')).toBe('turns 61')
    expect(yearsLabel({ kind: 'anniversary', year: 2026 }, '2027-06-01')).toBe('1 year')
    expect(yearsLabel({ kind: 'birthday', year: null }, '2027-01-10')).toBe('')
  })

  it('reminds on the day, or the day before', () => {
    const list = [ev({ id: 'a', starts_on: '2027-01-08' }), ev({ id: 'b', starts_on: '2027-01-09', remind: 'day_before' }), ev({ id: 'c', starts_on: '2027-01-09' }), ev({ id: 'd', starts_on: '2027-01-08', remind: 'none' })]
    expect(remindersFor(list, '2027-01-08').map((r) => r.ev.id)).toEqual(['a', 'b'])
  })

  it('knows the weekday and the Sunday a week starts on', () => {
    expect(weekday('2027-01-08')).toBe(5)
    expect(weekday('2027-01-10')).toBe(7)
    expect(weekStart('2027-01-08')).toBe('2027-01-03')
    expect(weekStart('2027-01-03')).toBe('2027-01-03')
  })
})

describe('office days', () => {
  const usual: OfficeUsual[] = [{ household_id: 'h', member_id: 'sam', weekday: 2, mode: 'train' }, { household_id: 'h', member_id: 'sam', weekday: 4, mode: 'train' }]
  const days: OfficeDay[] = [{ household_id: 'h', member_id: 'sam', day: '2027-01-07', mode: 'drive', updated_at: '' }, { household_id: 'h', member_id: 'sam', day: '2027-01-12', mode: 'home', updated_at: '' }]
  it('uses the day set, then the usual week, then home', () => {
    expect(officeMode('sam', '2027-01-05', days, usual)).toBe('train')
    expect(officeMode('sam', '2027-01-07', days, usual)).toBe('drive')
    expect(officeMode('sam', '2027-01-12', days, usual)).toBe('home')
    expect(officeMode('sam', '2027-01-08', days, usual)).toBe('home')
    expect(officeMode('alex', '2027-01-05', days, usual)).toBe('home')
  })
})

describe('everything on the calendar', () => {
  const task = (o: Partial<TaskWithStatus>) => ({ id: 't', household_id: 'h', title: 'Trash', icon: '🗑️', area: 'chores', interval_value: 3, interval_unit: 'days', interval_max: null, last_done_at: null, active: true, ...o }) as TaskWithStatus
  const note = (o: Partial<Note>) => ({ id: 'n', household_id: 'h', author_id: 'u', text: 'Amazon order', title: null, icon: null, kind: 'package', visibility: 'everyone', remind_on: null, event_on: null, done_at: null, place: null, ...o }) as Note
  const slot = (o: Partial<MealSlot>) => ({ id: 's', household_id: 'h', day: '2027-01-08', slot: 'dinner', kind: 'meal', items: [{ meal_id: null, name: 'Chicken curry', icon: '🍛', for: null }], cooked_by: [], place: null, cost: null, paid_by: null, split: false, ...o }) as MealSlot
  const card: FinanceCard = { id: 'c', household_id: 'h', name: 'Reserve', owner_id: null, due_day: 13, autopay: false, created_at: '' }

  it('brings in events, chores, cat care (not medicine), dinners, notes and what’s due', () => {
    const items = itemsBetween(
      {
        events: [ev({ id: 'dinner', title: 'Dinner at Priya’s', start_time: '19:00:00', minutes: 120 }), ev({ id: 'mom', title: 'Mom’s birthday', kind: 'birthday', starts_on: '1966-01-10', repeat: 'yearly', year: 1966 })],
        tasks: [
          task({ id: 'trash', last_done_at: '2027-01-08T13:00:00Z' }), // done today, next in 3 days
          task({ id: 'plants', title: 'Water plants', interval_value: 1, interval_unit: 'weeks', last_done_at: '2026-12-30T15:00:00Z' }), // 2 days late
          task({ id: 'scoop', title: 'Scoop', area: 'cats', interval_value: 1, last_done_at: '2027-01-07T15:00:00Z' }),
          task({ id: 'meds', title: 'Gabapentin', area: 'meds', interval_value: 12, interval_unit: 'hours', last_done_at: '2027-01-08T13:00:00Z' }),
        ],
        slots: [slot({}), slot({ id: 's2', day: '2027-01-09', kind: 'delivery', items: [], place: 'Thai Basil' }), slot({ id: 's3', slot: 'lunch' })],
        notes: [note({ event_on: '2027-01-08', place: 'UPS' }), note({ id: 'r', kind: 'return', text: 'Phone case', event_on: '2027-01-10', remind_on: '2027-01-09' }), note({ id: 'done', event_on: '2027-01-08', done_at: 'x' })],
        cards: [card],
        bills: [{ id: 'net', household_id: 'h', name: 'Internet', emoji: '🛜', amount: 90, due_day: 9, created_at: '' }],
        paid: [],
        statements: [],
      },
      '2027-01-08',
      '2027-01-14',
      '2027-01-08',
    )
    expect(items.map((i) => [i.date, i.kind, i.title, i.done ?? i.late ?? i.time ?? i.sub ?? ''])).toEqual([
      ['2027-01-08', 'chore', 'Trash', true],
      ['2027-01-08', 'chore', 'Water plants', 2],
      ['2027-01-08', 'cat', 'Scoop', ''],
      ['2027-01-08', 'meal', 'Chicken curry', 'Dinner'],
      ['2027-01-08', 'note', 'Amazon order', 'arriving · UPS'],
      ['2027-01-08', 'event', 'Dinner at Priya’s', '19:00'],
      ['2027-01-09', 'meal', 'Thai Basil', 'Dinner'],
      ['2027-01-09', 'money', 'Internet due', '$90'],
      ['2027-01-09', 'note', 'Phone case', 'reminder'],
      ['2027-01-10', 'event', 'Mom’s birthday', 'turns 61'],
      ['2027-01-10', 'note', 'Phone case', 'return by'],
      ['2027-01-11', 'chore', 'Trash', ''],
      ['2027-01-13', 'money', 'Reserve due', ''],
    ])
  })
})

describe('invite files', () => {
  it('reads timed, all-day and repeating events, and unfolds long lines', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:abc123@google.com',
      'SUMMARY:Dentist\\, cleaning',
      'DTSTART;TZID=America/New_York:20270111T090000',
      'DTEND;TZID=America/New_York:20270111T100000',
      'LOCATION:Main St Dental',
      'DESCRIPTION:Bring the insurance card.\\nArrive 10',
      '  min early.',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'SUMMARY:Mom’s birthday',
      'DTSTART;VALUE=DATE:19660110',
      'DTEND;VALUE=DATE:19660111',
      'RRULE:FREQ=YEARLY',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'SUMMARY:Standup',
      'DTSTART:20270111T140000Z',
      'DURATION:PT30M',
      'RRULE:FREQ=WEEKLY;UNTIL=20270301T000000Z',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    const [dentist, mom, standup] = parseIcs(ics)
    expect(dentist).toEqual({ uid: 'abc123@google.com', title: 'Dentist, cleaning', starts_on: '2027-01-11', start_time: '09:00', minutes: 60, repeat: 'none', repeat_until: null, place: 'Main St Dental', note: 'Bring the insurance card.\nArrive 10 min early.' })
    expect(mom).toMatchObject({ title: 'Mom’s birthday', starts_on: '1966-01-10', start_time: null, minutes: null, repeat: 'yearly' })
    expect(standup).toMatchObject({ minutes: 30, repeat: 'weekly', repeat_until: '2027-03-01' })
    expect(standup.start_time).toMatch(/^\d{2}:00$/) // 14:00 UTC in this computer's time
    expect(parseIcs('not a calendar')).toEqual([])
  })
})
