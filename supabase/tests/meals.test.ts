// @vitest-environment node
/**
 * Meal planning: the meal library, the plan and grocery trips belong to the
 * household and nobody else.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('meals', () => {
  let db: PGlite
  let home: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
  })

  it('plans meals the household shares and a stranger cannot see', async () => {
    await asUser(db, ALEX, async () => {
      await db.query(`insert into public.meals (household_id, name, icon, makes) values ($1, 'Chicken curry', '🍛', 3), ($1, 'Cereal', '🥣', 1)`, [home])
      await db.query(
        `insert into public.meal_slots (household_id, day, slot, items, cooked_by) values ($1, '2026-12-14', 'breakfast', '[{"meal_id":null,"name":"Cereal","icon":"🥣","for":null}]', array[(select id from public.members where display_name = 'Alex')])`,
        [home],
      )
      await db.query(`insert into public.meal_slots (household_id, day, slot, kind, place, cost) values ($1, '2026-12-15', 'dinner', 'delivery', 'Thai Basil', 42.50)`, [home])
      await db.query(`insert into public.grocery_trips (household_id, shopped_on, total, store) values ($1, '2026-12-12', 86.40, 'Trader Joe''s')`, [home])
    })
    const sam = await asUser(db, SAM, async () => ({
      meals: (await db.query(`select id from public.meals`)).rows.length,
      slots: (await db.query(`select id from public.meal_slots`)).rows.length,
      trips: (await db.query<{ total: string }>(`select total from public.grocery_trips`)).rows,
    }))
    expect(sam).toEqual({ meals: 2, slots: 2, trips: [{ total: '86.40' }] })
    // Sam changes the plan: either of you can.
    await asUser(db, SAM, () => db.query(`update public.meal_slots set place = 'Pho Place' where kind = 'delivery'`))
    const stranger = await asUser(db, STRANGER, async () => (await db.query(`select id from public.meals union all select id from public.meal_slots union all select id from public.grocery_trips`)).rows.length)
    expect(stranger).toBe(0)
    await expect(asUser(db, STRANGER, () => db.query(`insert into public.meals (household_id, name) values ($1, 'Sneaky')`, [home]))).rejects.toThrow(/row-level security/)
  })

  it('refuses doubles and nonsense', async () => {
    const run = (sql: string) => asUser(db, ALEX, () => db.query(sql, [home]))
    await expect(run(`insert into public.meals (household_id, name) values ($1, ' chicken CURRY ')`)).rejects.toThrow(/meals_name_once/)
    await expect(run(`insert into public.meal_slots (household_id, day, slot) values ($1, '2026-12-14', 'breakfast')`)).rejects.toThrow(/meal_slots_once/)
    await expect(run(`insert into public.meal_slots (household_id, day, slot) values ($1, '2026-12-14', 'brunch')`)).rejects.toThrow(/check/)
    await expect(run(`insert into public.meal_slots (household_id, day, slot, cost) values ($1, '2026-12-16', 'dinner', 12)`)).rejects.toThrow(/meal_slots_cost_for_orders/)
    await expect(run(`insert into public.meal_slots (household_id, day, slot, items) values ($1, '2026-12-16', 'dinner', '{}')`)).rejects.toThrow(/check/)
    await expect(run(`insert into public.grocery_trips (household_id, store) values ($1, '  ')`)).rejects.toThrow(/grocery_trips_something/)
    await expect(run(`insert into public.meals (household_id, name, effort) values ($1, 'Too hard', 11)`)).rejects.toThrow(/check/)
  })

  it('upserting a day keeps one row per meal', async () => {
    await asUser(db, ALEX, () =>
      db.query(
        `insert into public.meal_slots (household_id, day, slot, kind) values ($1, '2026-12-14', 'breakfast', 'own') on conflict (household_id, day, slot) do update set kind = excluded.kind`,
        [home],
      ),
    )
    const rows = await asUser(db, ALEX, async () => (await db.query<{ kind: string }>(`select kind from public.meal_slots where day = '2026-12-14'`)).rows)
    expect(rows).toEqual([{ kind: 'own' }])
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261216000001_meals.sql'), 'utf8'))
    expect((await db.query(`select id from public.meals`)).rows.length).toBe(2)
  })
})
