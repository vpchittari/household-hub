// @vitest-environment node
/**
 * Three shopping lists: every item is on grocery, urgent ("Get soon") or
 * wishlist. Items added without a list go on groceries.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, STRANGER, asUser, freshDatabase } from './helpers'

describe('shopping lists', () => {
  let db: PGlite
  let home: string

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
  })

  it('puts items on groceries unless a list is given', async () => {
    const rows = await asUser(db, ALEX, async () =>
      (
        await db.query<{ name: string; list: string }>(
          `insert into public.shopping_items (household_id, name) values ($1, 'Bread') returning name, list`,
          [home],
        )
      ).rows,
    )
    expect(rows).toEqual([{ name: 'Bread', list: 'grocery' }])
  })

  it('keeps urgent and wishlist items, and moves items between lists', async () => {
    await asUser(db, ALEX, () =>
      db.query(`insert into public.shopping_items (household_id, name, list) values ($1, 'Batteries', 'urgent'), ($1, 'Blender', 'wishlist')`, [home]),
    )
    await asUser(db, ALEX, () => db.query(`update public.shopping_items set list = 'urgent' where name = 'Bread'`))
    const lists = await asUser(db, ALEX, async () =>
      Object.fromEntries((await db.query<{ name: string; list: string }>(`select name, list from public.shopping_items`)).rows.map((r) => [r.name, r.list])),
    )
    expect(lists).toEqual({ Bread: 'urgent', Batteries: 'urgent', Blender: 'wishlist' })
  })

  it('refuses a list that does not exist', async () => {
    await expect(
      asUser(db, ALEX, () => db.query(`insert into public.shopping_items (household_id, name, list) values ($1, 'Milk', 'someday')`, [home])),
    ).rejects.toThrow(/shopping_items_list_check/)
  })

  it('still keeps other households out', async () => {
    const seen = await asUser(db, STRANGER, async () => (await db.query(`select id from public.shopping_items`)).rows.length)
    expect(seen).toBe(0)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261214000001_shopping_lists.sql'), 'utf8'))
    const list = (await db.query<{ list: string }>(`select list from public.shopping_items where name = 'Blender'`)).rows[0].list
    expect(list).toBe('wishlist')
  })
})
