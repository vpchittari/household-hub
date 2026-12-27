// @vitest-environment node
/**
 * Money: the shared store list and monthly totals belong to the household;
 * each person can only replace their own totals.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('money', () => {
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

  it('shares the store list with the household only', async () => {
    await asUser(db, ALEX, () => db.query(`insert into public.money_stores (household_id, name, aliases, category, watch) values ($1, 'TJMaxx', '{TJMAXX,"TJ MAXX"}', 'Thrifting', true)`, [home]))
    const samSees = await asUser(db, SAM, async () => (await db.query<{ aliases: string[] }>(`select aliases from public.money_stores`)).rows)
    expect(samSees).toEqual([{ aliases: ['TJMAXX', 'TJ MAXX'] }])
    expect(await asUser(db, STRANGER, async () => (await db.query(`select id from public.money_stores`)).rows.length)).toBe(0)
    await expect(asUser(db, ALEX, () => db.query(`insert into public.money_stores (household_id, name) values ($1, ' tjmaxx ')`, [home]))).rejects.toThrow(/money_stores_name_once/)
  })

  it('replaces your own month, and adds up both people', async () => {
    const put = (user: string, member: string, totals: object) => asUser(db, user, () => db.query(`select public.replace_budget_month($1, '2026-11-01', $2)`, [member, JSON.stringify(totals)]))
    await put(ALEX, alex, { Groceries: 600, Rent: 1850, Other: 12.5 })
    await put(ALEX, alex, { Groceries: 642.18, Rent: 1850 }) // again: replaces, Other is gone
    await put(SAM, sam, { Groceries: 100.02 })
    const rows = await asUser(db, SAM, async () => (await db.query<{ category: string; total: string }>(`select category, sum(amount)::text as total from public.budget_months group by category order by category`)).rows)
    expect(rows).toEqual([
      { category: 'Groceries', total: '742.20' },
      { category: 'Rent', total: '1850.00' },
    ])
    expect(await asUser(db, STRANGER, async () => (await db.query(`select 1 from public.budget_months`)).rows.length)).toBe(0)
  })

  it("doesn't let anyone change someone else's totals", async () => {
    await expect(asUser(db, SAM, () => db.query(`select public.replace_budget_month($1, '2026-11-01', '{"Rent": 1}')`, [alex]))).rejects.toThrow(/not your member id/)
    await expect(asUser(db, SAM, () => db.query(`insert into public.budget_months (household_id, member_id, month, category, amount) values ($1, $2, '2026-12-01', 'Rent', 1)`, [home, alex]))).rejects.toThrow(/row-level security/)
    const deleted = await asUser(db, SAM, async () => (await db.query(`delete from public.budget_months where member_id = $1 returning 1`, [alex])).rows.length)
    expect(deleted).toBe(0)
    await expect(asUser(db, ALEX, () => db.query(`select public.replace_budget_month($1, '2026-11-15', '{"Rent": 1}')`, [alex]))).rejects.toThrow(/check/)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261227000001_money.sql'), 'utf8'))
    expect((await db.query(`select 1 from public.budget_months`)).rows.length).toBe(3)
  })
})
