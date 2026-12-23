// @vitest-environment node
/**
 * Receipts: a trip's lines, tax and photos; the photos live in a private
 * bucket, in the household's own folder.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('receipts', () => {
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

  it('keeps a scanned trip with its lines, tax and photos', async () => {
    const items = JSON.stringify([{ name: 'Eggs', raw: 'EGGS LG DZ', quantity: 1, price: 4.29, kind: 'food' }])
    await asUser(db, ALEX, () =>
      db.query(`insert into public.grocery_trips (household_id, total, store, tax, items, receipt_paths) values ($1, 4.37, 'Giant', 0.08, $2, $3)`, [home, items, [`${home}/t/1.jpg`]]),
    )
    const trip = await asUser(db, SAM, async () => (await db.query<{ tax: string; items: unknown[]; receipt_paths: string[] }>(`select tax, items, receipt_paths from public.grocery_trips`)).rows[0])
    expect(trip).toEqual({ tax: '0.08', items: JSON.parse(items), receipt_paths: [`${home}/t/1.jpg`] })
    // A trip typed in by hand still works: no lines, no photos.
    const typed = await asUser(db, ALEX, async () => (await db.query<{ items: unknown[]; receipt_paths: string[] }>(`insert into public.grocery_trips (household_id, total) values ($1, 20) returning items, receipt_paths`, [home])).rows[0])
    expect(typed).toEqual({ items: [], receipt_paths: [] })
  })

  it('refuses nonsense', async () => {
    const run = (sql: string) => asUser(db, ALEX, () => db.query(sql, [home]))
    await expect(run(`insert into public.grocery_trips (household_id, total, tax) values ($1, 5, -1)`)).rejects.toThrow(/check/)
    await expect(run(`insert into public.grocery_trips (household_id, total, items) values ($1, 5, '{}')`)).rejects.toThrow(/check/)
    await expect(run(`insert into public.grocery_trips (household_id, total, receipt_paths) values ($1, 5, '{a,b,c,d}')`)).rejects.toThrow(/check/)
  })

  it('keeps receipt photos private to the household', async () => {
    expect((await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'receipts'`)).rows[0].public).toBe(false)
    await asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('receipts', $1)`, [`${home}/trip/1.jpg`]))
    await expect(asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('receipts', $1)`, [`${elsewhere}/trip/1.jpg`]))).rejects.toThrow(/row-level security/)
    const samSees = await asUser(db, SAM, async () => (await db.query(`select name from storage.objects where bucket_id = 'receipts'`)).rows.length)
    const strangerSees = await asUser(db, STRANGER, async () => (await db.query(`select name from storage.objects where bucket_id = 'receipts'`)).rows.length)
    expect({ samSees, strangerSees }).toEqual({ samSees: 1, strangerSees: 0 })
    expect(await asUser(db, STRANGER, async () => (await db.query(`delete from storage.objects returning id`)).rows.length)).toBe(0)
    expect(await asUser(db, SAM, async () => (await db.query(`delete from storage.objects where bucket_id = 'receipts' returning id`)).rows.length)).toBe(1)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261223000001_receipts.sql'), 'utf8'))
    expect((await db.query(`select id from public.grocery_trips`)).rows.length).toBe(2)
  })
})
