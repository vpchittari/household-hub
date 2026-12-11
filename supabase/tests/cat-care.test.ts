// @vitest-environment node
/**
 * Week 7: cat care. Ranges ("every 3–4 weeks") and care kinds on tasks, the
 * task_status view showing them, and supplies shared within a household.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('cat care', () => {
  let db: PGlite
  let home: string
  let alexMember: string

  const rows = async <T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) =>
    asUser(db, user, async () => (await db.query<T>(sql, params)).rows)

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
    alexMember = (await db.query<{ id: string }>(`select id from public.members where display_name = 'Alex'`)).rows[0].id
  })

  it('saves a 3–4 week litter clean and shows it, with who did it last, in task_status', async () => {
    const [task] = await rows<{ id: string }>(
      ALEX,
      `insert into public.tasks (household_id, title, area, care, interval_value, interval_max, interval_unit)
       values ($1, 'Metal box 1', 'cats', 'litter', 3, 4, 'weeks') returning id`,
      [home],
    )
    await rows(SAM, `insert into public.task_completions (household_id, task_id, member_id) values ($1, $2, $3)`, [home, task.id, alexMember])
    const [status] = await rows(SAM, `select care, interval_max, last_done_by from public.task_status where id = $1`, [task.id])
    expect(status).toMatchObject({ care: 'litter', interval_max: 4, last_done_by: alexMember })
  })

  it('refuses a range that ends before it starts, and unknown care kinds', async () => {
    await expect(
      rows(ALEX, `insert into public.tasks (household_id, title, interval_value, interval_max) values ($1, 'x', 4, 3)`, [home]),
    ).rejects.toThrow(/tasks_interval_range_check/)
    await expect(rows(ALEX, `insert into public.tasks (household_id, title, care) values ($1, 'x', 'bath')`, [home])).rejects.toThrow(/tasks_care_check/)
    expect(await rows(ALEX, `insert into public.tasks (household_id, title, area, care) values ($1, 'Scoop', 'cats', 'scoop'), ($1, 'Refill feeder', 'cats', 'feeder') returning care`, [home])).toHaveLength(2)
  })

  it('shares supplies with the household only', async () => {
    await rows(ALEX, `insert into public.pet_supplies (household_id, name, unit, count, lasts_days) values ($1, 'Cat litter', 'box', 4, 30)`, [home])
    expect(await rows(SAM, `update public.pet_supplies set count = count - 1 returning count`)).toEqual([{ count: 3 }])
    expect(await rows(STRANGER, `select * from public.pet_supplies`)).toHaveLength(0)
    await expect(rows(STRANGER, `insert into public.pet_supplies (household_id, name) values ($1, 'x')`, [home])).rejects.toThrow(/row-level security/)
    await expect(rows(ALEX, `update public.pet_supplies set count = -1`)).rejects.toThrow(/check/)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261212000001_cat_care.sql'), 'utf8'))
    expect(await rows(ALEX, `select title from public.task_status where care = 'litter'`)).toHaveLength(1)
  })
})
