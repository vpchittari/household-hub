// @vitest-environment node
/**
 * Kitchen: food items and their photos are shared within a household and
 * invisible to everyone else.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('food items and photos', () => {
  let db: PGlite
  let home: string
  let elsewhere: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    elsewhere = await asUser(db, STRANGER, async () => (await db.query<{ id: string }>(`select public.create_household('Elsewhere', 'Pat') as id`)).rows[0].id)
  })

  it('adds groceries with sensible defaults', async () => {
    const row = await asUser(db, ALEX, async () =>
      (
        await db.query<{ level: string; count: number; place: string }>(
          `insert into public.food_items (household_id, name, place, category, keeps_days, bought_on)
           values ($1, 'Salmon fillets', 'freezer', 'fish', 90, '2026-12-07') returning level, count, place`,
          [home],
        )
      ).rows[0],
    )
    expect(row).toEqual({ level: 'full', count: 1, place: 'freezer' })
  })

  it('keeps one row per name and place, ignoring capitals and spaces', async () => {
    await expect(
      asUser(db, SAM, () => db.query(`insert into public.food_items (household_id, name, place) values ($1, ' salmon FILLETS', 'freezer')`, [home])),
    ).rejects.toThrow(/duplicate key/)
    // The same food in a different place is fine (fresh salmon in the fridge).
    await asUser(db, SAM, () => db.query(`insert into public.food_items (household_id, name, place) values ($1, 'Salmon fillets', 'fridge')`, [home]))
  })

  it('rejects unknown places and levels', async () => {
    await expect(
      asUser(db, ALEX, () => db.query(`insert into public.food_items (household_id, name, place) values ($1, 'Tea', 'garage')`, [home])),
    ).rejects.toThrow(/check constraint/)
    await expect(
      asUser(db, ALEX, () => db.query(`insert into public.food_items (household_id, name, level) values ($1, 'Tea', 'empty')`, [home])),
    ).rejects.toThrow(/check constraint/)
  })

  it("won't point a photo outside the household's folder", async () => {
    await expect(
      asUser(db, ALEX, () =>
        db.query(`insert into public.food_items (household_id, name, photo_path) values ($1, 'Eggs', $2)`, [home, `${elsewhere}/x/1.jpg`]),
      ),
    ).rejects.toThrow(/check constraint/)
  })

  it('updates updated_at on change', async () => {
    const before = (await db.query<{ updated_at: Date }>(`select updated_at from public.food_items where place = 'freezer'`)).rows[0].updated_at
    await new Promise((r) => setTimeout(r, 5))
    await asUser(db, SAM, () => db.query(`update public.food_items set level = 'half' where place = 'freezer'`))
    const after = (await db.query<{ updated_at: Date }>(`select updated_at from public.food_items where place = 'freezer'`)).rows[0].updated_at
    expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime())
  })

  it("hides one household's food from another", async () => {
    const seen = await asUser(db, STRANGER, async () => (await db.query(`select * from public.food_items`)).rows.length)
    expect(seen).toBe(0)
    await expect(
      asUser(db, STRANGER, () => db.query(`insert into public.food_items (household_id, name) values ($1, 'Sneaky')`, [home])),
    ).rejects.toThrow(/row-level security/)
  })

  it('creates a private food-photos bucket', async () => {
    const bucket = (await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'food-photos'`)).rows[0]
    expect(bucket.public).toBe(false)
  })

  it('lets members store and see photos only in their own household folder', async () => {
    await asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [`${home}/item/1.jpg`]))
    await expect(
      asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [`${elsewhere}/item/1.jpg`])),
    ).rejects.toThrow(/row-level security/)

    const samSees = await asUser(db, SAM, async () => (await db.query(`select name from storage.objects`)).rows.length)
    const strangerSees = await asUser(db, STRANGER, async () => (await db.query(`select name from storage.objects`)).rows.length)
    expect({ samSees, strangerSees }).toEqual({ samSees: 1, strangerSees: 0 })

    const deleted = await asUser(db, STRANGER, async () => (await db.query(`delete from storage.objects returning id`)).rows.length)
    expect(deleted).toBe(0)
  })

  it('can be run twice without errors', async () => {
    const dir = join(__dirname, '..', 'migrations')
    await db.exec(readFileSync(join(dir, '20261207000001_kitchen.sql'), 'utf8'))
    await db.exec(readFileSync(join(dir, '20261207000002_food_photos_storage.sql'), 'utf8'))
  })
})
