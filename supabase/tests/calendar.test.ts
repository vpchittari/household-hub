// @vitest-environment node
/**
 * Calendar: events belong to the household; office days are seen by the
 * household but set only by each person for themselves.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('calendar', () => {
  let db: PGlite
  let home: string
  let alex: string
  let sam: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
    const ids = (await db.query<{ id: string; display_name: string }>(`select id, display_name from public.members`)).rows
    alex = ids.find((m) => m.display_name === 'Alex')!.id
    sam = ids.find((m) => m.display_name === 'Sam')!.id
  })

  it('shares events with the household only, and adds an invite once', async () => {
    await asUser(db, ALEX, async () => {
      await db.query(`insert into public.calendar_events (household_id, title, kind, starts_on, repeat, year) values ($1, 'Mom''s birthday', 'birthday', '1966-01-10', 'yearly', 1966)`, [home])
      await db.query(`insert into public.calendar_events (household_id, title, starts_on, start_time, minutes, uid) values ($1, 'Dentist', '2027-01-11', '09:00', 60, 'abc@example.com')`, [home])
    })
    expect(await asUser(db, SAM, async () => (await db.query(`select title from public.calendar_events order by title`)).rows)).toEqual([{ title: 'Dentist' }, { title: "Mom's birthday" }])
    expect(await asUser(db, STRANGER, async () => (await db.query(`select 1 from public.calendar_events`)).rows.length)).toBe(0)
    await expect(asUser(db, SAM, () => db.query(`insert into public.calendar_events (household_id, title, starts_on, uid) values ($1, 'Dentist again', '2027-01-11', 'abc@example.com')`, [home]))).rejects.toThrow(/calendar_events_uid_once/)
    await expect(asUser(db, SAM, () => db.query(`insert into public.calendar_events (household_id, title, starts_on, repeat) values ($1, 'x', '2027-01-11', 'daily')`, [home]))).rejects.toThrow(/check/)
  })

  it('lets each person set only their own office days, and everyone see them', async () => {
    await asUser(db, SAM, async () => {
      await db.query(`insert into public.office_days (household_id, member_id, day, mode) values ($1, $2, '2027-01-08', 'train')`, [home, sam])
      await db.query(`insert into public.office_usual (household_id, member_id, weekday, mode) values ($1, $2, 2, 'train')`, [home, sam])
      // Last-minute change: same day again.
      await db.query(`insert into public.office_days (household_id, member_id, day, mode) values ($1, $2, '2027-01-08', 'drive') on conflict (member_id, day) do update set mode = excluded.mode`, [home, sam])
    })
    expect(await asUser(db, ALEX, async () => (await db.query(`select mode from public.office_days`)).rows)).toEqual([{ mode: 'drive' }])
    await expect(asUser(db, ALEX, () => db.query(`insert into public.office_days (household_id, member_id, day, mode) values ($1, $2, '2027-01-09', 'home')`, [home, sam]))).rejects.toThrow(/row-level security/)
    expect(await asUser(db, ALEX, async () => (await db.query(`update public.office_days set mode = 'home' where member_id = $1 returning 1`, [sam])).rows.length)).toBe(0)
    await asUser(db, ALEX, () => db.query(`insert into public.office_days (household_id, member_id, day, mode) values ($1, $2, '2027-01-08', 'home')`, [home, alex]))
    expect(await asUser(db, STRANGER, async () => (await db.query(`select 1 from public.office_days`)).rows.length)).toBe(0)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20270108000001_calendar.sql'), 'utf8'))
    expect((await db.query(`select 1 from public.calendar_events`)).rows.length).toBe(2)
  })
})
