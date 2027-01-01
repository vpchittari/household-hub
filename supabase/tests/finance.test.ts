// @vitest-environment node
/**
 * Finance: checking, pay, cards, statements, jars, moves and the budget all
 * belong to the household; nobody else can see or change them.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('finance', () => {
  let db: PGlite
  let home: string
  let elsewhere: string
  let sam: string
  let pat: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    elsewhere = await asUser(db, STRANGER, async () => (await db.query<{ id: string }>(`select public.create_household('Elsewhere', 'Pat') as id`)).rows[0].id)
    const ids = (await db.query<{ id: string; display_name: string }>(`select id, display_name from public.members`)).rows
    sam = ids.find((m) => m.display_name === 'Sam')!.id
    pat = ids.find((m) => m.display_name === 'Pat')!.id
  })

  it('shares everything with the household, and no one else', async () => {
    await asUser(db, ALEX, async () => {
      await db.query(`insert into public.finance_checking (household_id, balance, balance_on) values ($1, 1200, '2027-01-01')`, [home])
      await db.query(`insert into public.finance_pay (household_id, member_id, amount, every_days, pay_on) values ($1, $2, 750, 7, '2027-01-08')`, [home, sam])
      await db.query(`insert into public.finance_cards (household_id, name, owner_id, due_day) values ($1, 'Prime', $2, 17)`, [home, sam])
      await db.query(`insert into public.card_statements (household_id, card_name, period_from, period_to, total, family, personal) values ($1, 'Prime', '2026-11-23', '2026-12-22', 300, 275, 25)`, [home])
      await db.query(`insert into public.budget_lines (household_id, name, money_category, amount) values ($1, 'Eating out', 'Dining', 300)`, [home])
      const jar = (await db.query<{ id: string }>(`insert into public.savings_jars (household_id, name, goal) values ($1, 'Travel', 1000) returning id`, [home])).rows[0].id
      await db.query(`insert into public.finance_moves (household_id, account, jar_id, amount) values ($1, 'savings', $2, 30)`, [home, jar])
    })
    const samSees = await asUser(db, SAM, async () => ({
      statements: (await db.query<{ family: string }>(`select family::text from public.card_statements`)).rows,
      jarTotal: (await db.query<{ total: string }>(`select sum(amount)::text as total from public.finance_moves where account = 'savings'`)).rows[0].total,
    }))
    expect(samSees).toEqual({ statements: [{ family: '275.00' }], jarTotal: '30.00' })
    const strangerSees = await asUser(db, STRANGER, async () => {
      let n = 0
      for (const t of ['finance_checking', 'finance_pay', 'finance_cards', 'card_statements', 'budget_lines', 'savings_jars', 'finance_moves']) n += (await db.query(`select 1 from public.${t}`)).rows.length
      return n
    })
    expect(strangerSees).toBe(0)
    await expect(asUser(db, STRANGER, () => db.query(`insert into public.finance_checking (household_id, balance, balance_on) values ($1, 5, '2027-01-01')`, [home]))).rejects.toThrow(/row-level security/)
  })

  it("won't point at someone or something from another household", async () => {
    await expect(asUser(db, ALEX, () => db.query(`insert into public.finance_cards (household_id, name, owner_id, due_day) values ($1, 'Amex', $2, 3)`, [home, pat]))).rejects.toThrow(/not in this household/)
    const theirJar = await asUser(db, STRANGER, async () => (await db.query<{ id: string }>(`insert into public.savings_jars (household_id, name) values ($1, 'Theirs') returning id`, [elsewhere])).rows[0].id)
    await expect(asUser(db, ALEX, () => db.query(`insert into public.finance_moves (household_id, account, jar_id, amount) values ($1, 'savings', $2, 5)`, [home, theirJar]))).rejects.toThrow(/not in this household/)
  })

  it('keeps each bill or card paid once a month, and moves in the right account', async () => {
    const card = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select id from public.finance_cards where name = 'Prime'`)).rows[0].id)
    const pay = () => asUser(db, ALEX, () => db.query(`insert into public.finance_paid (household_id, kind, ref_id, month, amount, from_joint) values ($1, 'card', $2, '2027-01-01', 300, 275)`, [home, card]))
    await pay()
    await expect(pay()).rejects.toThrow(/duplicate key/)
    await expect(asUser(db, ALEX, () => db.query(`insert into public.finance_moves (household_id, account, amount) values ($1, 'savings', 5)`, [home]))).rejects.toThrow(/check/)
    await expect(asUser(db, ALEX, () => db.query(`insert into public.finance_paid (household_id, kind, ref_id, month, amount) values ($1, 'card', $2, '2027-01-15', 1)`, [home, card]))).rejects.toThrow(/check/)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20270101000001_finance.sql'), 'utf8'))
    expect((await db.query(`select 1 from public.card_statements`)).rows.length).toBe(1)
  })
})
