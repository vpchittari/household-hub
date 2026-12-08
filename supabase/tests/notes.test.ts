// @vitest-environment node
/**
 * Notes: private notes are only visible to their writer (a gift idea stays
 * hidden from your partner), shared notes are visible to the household, and
 * the shopping list is shared. Also checks the note-photos rules.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('notes and shopping', () => {
  let db: PGlite
  let home: string
  let elsewhere: string
  let samMember: string
  let giftId: string
  let tissuesId: string

  const count = async (user: string, sql: string, params: unknown[] = []) =>
    asUser(db, user, async () => (await db.query(sql, params)).rows.length)

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    elsewhere = await asUser(db, STRANGER, async () => (await db.query<{ id: string }>(`select public.create_household('Elsewhere', 'Pat') as id`)).rows[0].id)
    samMember = (await db.query<{ id: string }>(`select id from public.members where display_name = 'Sam'`)).rows[0].id

    giftId = await asUser(db, ALEX, async () =>
      (
        await db.query<{ id: string }>(
          `insert into public.notes (household_id, text, kind, visibility, event_on, photo_path)
           values ($1, 'He likes this. Buy for Christmas', 'gift', 'me', '2026-12-25', $2) returning id`,
          [home, `${home}/${ALEX}/gift/1.jpg`],
        )
      ).rows[0].id,
    )
    tissuesId = await asUser(db, ALEX, async () =>
      (await db.query<{ id: string }>(`insert into public.notes (household_id, text, kind, visibility) values ($1, 'Out of tissues', 'buy', 'everyone') returning id`, [home])).rows[0].id,
    )
  })

  it('keeps a private note (and its photo) hidden from the partner', async () => {
    expect(await count(ALEX, `select * from public.notes`)).toBe(2)
    expect(await count(SAM, `select * from public.notes`)).toBe(1)
    expect(await count(SAM, `select * from public.notes where id = $1`, [giftId])).toBe(0)
    // Sam can't change or delete it either.
    expect(await count(SAM, `update public.notes set text = 'x' where id = $1 returning id`, [giftId])).toBe(0)
    expect(await count(SAM, `delete from public.notes where id = $1 returning id`, [giftId])).toBe(0)
  })

  it('lets anyone in the household tick off a shared note', async () => {
    const done = await count(SAM, `update public.notes set done_at = now(), done_by = $2 where id = $1 returning id`, [tissuesId, samMember])
    expect(done).toBe(1)
  })

  it("won't let someone turn another person's shared note private", async () => {
    await expect(asUser(db, SAM, () => db.query(`update public.notes set visibility = 'me' where id = $1`, [tissuesId]))).rejects.toThrow(
      /row-level security/,
    )
  })

  it("won't let you write a note as someone else, or change who wrote it", async () => {
    await expect(
      asUser(db, SAM, () => db.query(`insert into public.notes (household_id, text, author_id) values ($1, 'Sneaky', $2)`, [home, ALEX])),
    ).rejects.toThrow(/row-level security/)
    await asUser(db, ALEX, () => db.query(`update public.notes set author_id = $2 where id = $1`, [tissuesId, SAM]))
    const author = (await db.query<{ author_id: string }>(`select author_id from public.notes where id = $1`, [tissuesId])).rows[0].author_id
    expect(author).toBe(ALEX)
  })

  it('rejects unknown kinds', async () => {
    await expect(asUser(db, ALEX, () => db.query(`insert into public.notes (household_id, text, kind) values ($1, 'x', 'dream')`, [home]))).rejects.toThrow(
      /check constraint/,
    )
  })

  it('hides every note from other households', async () => {
    expect(await count(STRANGER, `select * from public.notes`)).toBe(0)
  })

  it('shares the shopping list with the household only', async () => {
    await asUser(db, ALEX, () => db.query(`insert into public.shopping_items (household_id, name, note_id) values ($1, 'Tissues', $2)`, [home, tissuesId]))
    expect(await count(SAM, `select * from public.shopping_items`)).toBe(1)
    expect(await count(SAM, `update public.shopping_items set bought_at = now(), bought_by = $1 returning id`, [samMember])).toBe(1)
    expect(await count(STRANGER, `select * from public.shopping_items`)).toBe(0)
    await expect(
      asUser(db, STRANGER, () => db.query(`insert into public.shopping_items (household_id, name) values ($1, 'Sneaky')`, [home])),
    ).rejects.toThrow(/row-level security/)
  })

  it('shows a private note photo only to its writer, and shared note photos to the household', async () => {
    const giftPhoto = `${home}/${ALEX}/gift/1.jpg`
    const sharedPhoto = `${home}/${ALEX}/tissues/1.jpg`
    await asUser(db, ALEX, async () => {
      await db.query(`insert into storage.objects (bucket_id, name) values ('note-photos', $1), ('note-photos', $2)`, [giftPhoto, sharedPhoto])
      await db.query(`update public.notes set photo_path = $2 where id = $1`, [tissuesId, sharedPhoto])
    })
    const seen = async (user: string) =>
      (await asUser(db, user, async () => (await db.query<{ name: string }>(`select name from storage.objects where bucket_id = 'note-photos'`)).rows)).map((r) => r.name).sort()
    expect(await seen(ALEX)).toEqual([giftPhoto, sharedPhoto].sort())
    expect(await seen(SAM)).toEqual([sharedPhoto])
    expect(await seen(STRANGER)).toEqual([])
  })

  it("only lets you upload photos into your own folder", async () => {
    await expect(
      asUser(db, SAM, () => db.query(`insert into storage.objects (bucket_id, name) values ('note-photos', $1)`, [`${home}/${ALEX}/x/1.jpg`])),
    ).rejects.toThrow(/row-level security/)
    await expect(
      asUser(db, SAM, () => db.query(`insert into storage.objects (bucket_id, name) values ('note-photos', $1)`, [`${elsewhere}/${SAM}/x/1.jpg`])),
    ).rejects.toThrow(/row-level security/)
    await asUser(db, SAM, () => db.query(`insert into storage.objects (bucket_id, name) values ('note-photos', $1)`, [`${home}/${SAM}/x/1.jpg`]))
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261208000001_notes_and_shopping.sql'), 'utf8'))
  })
})
