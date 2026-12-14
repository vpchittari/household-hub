// @vitest-environment node
/**
 * Cycle tracking: periods and logged days, visible to everyone in the
 * household and nobody else.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('cycle', () => {
  let db: PGlite
  let home: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
  })

  it('logs periods and days; the household sees them, a stranger does not', async () => {
    await asUser(db, ALEX, async () => {
      await db.query(`insert into public.cycle_periods (household_id, start_on, end_on) values ($1, '2026-11-30', '2026-12-03')`, [home])
      await db.query(`insert into public.cycle_periods (household_id, start_on, estimated) values ($1, '2026-07-23', true)`, [home])
      await db.query(
        `insert into public.cycle_days (household_id, day, kind, symptom) values ($1, '2026-11-17', 'ovulation', ''), ($1, '2026-11-14', 'sex', ''), ($1, '2026-11-29', 'symptom', 'back-ache')`,
        [home],
      )
    })
    const sam = await asUser(db, SAM, async () => ({
      periods: (await db.query(`select id from public.cycle_periods`)).rows.length,
      days: (await db.query(`select id from public.cycle_days`)).rows.length,
    }))
    expect(sam).toEqual({ periods: 2, days: 3 })
    const stranger = await asUser(db, STRANGER, async () => (await db.query(`select id from public.cycle_periods union all select id from public.cycle_days`)).rows.length)
    expect(stranger).toBe(0)
    await expect(asUser(db, STRANGER, () => db.query(`insert into public.cycle_days (household_id, day, kind) values ($1, '2026-12-01', 'sex')`, [home]))).rejects.toThrow(/row-level security/)
  })

  it('refuses doubles and nonsense', async () => {
    const run = (sql: string) => asUser(db, ALEX, () => db.query(sql, [home]))
    await expect(run(`insert into public.cycle_periods (household_id, start_on) values ($1, '2026-11-30')`)).rejects.toThrow(/cycle_periods_one_per_day/)
    await expect(run(`insert into public.cycle_periods (household_id, start_on, end_on) values ($1, '2026-10-10', '2026-10-01')`)).rejects.toThrow(/cycle_periods_end_after_start/)
    await expect(run(`insert into public.cycle_days (household_id, day, kind) values ($1, '2026-11-14', 'sex')`)).rejects.toThrow(/cycle_days_once/)
    await expect(run(`insert into public.cycle_days (household_id, day, kind) values ($1, '2026-11-14', 'symptom')`)).rejects.toThrow(/cycle_days_symptom_only_for_symptoms/)
    await expect(run(`insert into public.cycle_days (household_id, day, kind) values ($1, '2026-11-14', 'mood')`)).rejects.toThrow(/check/)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261215000001_cycle.sql'), 'utf8'))
    const n = (await db.query(`select id from public.cycle_periods`)).rows.length
    expect(n).toBe(2)
  })
})
