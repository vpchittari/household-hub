// @vitest-environment node
/**
 * Photos for people and cats: a photo_path on members and pets, and a
 * private bucket where each household only sees its own folder.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('profile photos', () => {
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

  it('saves a photo for a person and a cat', async () => {
    const me = await asUser(db, ALEX, async () =>
      (await db.query<{ photo_path: string }>(`update public.members set photo_path = $1 where auth_user_id = $2 returning photo_path`, [`${home}/members/m/1.jpg`, ALEX])).rows,
    )
    expect(me).toHaveLength(1)
    const cat = await asUser(db, SAM, async () =>
      (await db.query<{ photo_path: string }>(`insert into public.pets (household_id, name, photo_path) values ($1, 'Mochi', $2) returning photo_path`, [home, `${home}/pets/p/1.jpg`])).rows,
    )
    expect(cat[0].photo_path).toBe(`${home}/pets/p/1.jpg`)
  })

  it('keeps the bucket private and each household in its own folder', async () => {
    const bucket = (await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'profile-photos'`)).rows[0]
    expect(bucket.public).toBe(false)
    await asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('profile-photos', $1)`, [`${home}/pets/p/1.jpg`]))
    await expect(
      asUser(db, ALEX, () => db.query(`insert into storage.objects (bucket_id, name) values ('profile-photos', $1)`, [`${elsewhere}/pets/p/1.jpg`])),
    ).rejects.toThrow(/row-level security/)
    const samSees = await asUser(db, SAM, async () => (await db.query(`select name from storage.objects where bucket_id = 'profile-photos'`)).rows.length)
    const strangerSees = await asUser(db, STRANGER, async () => (await db.query(`select name from storage.objects where bucket_id = 'profile-photos'`)).rows.length)
    expect({ samSees, strangerSees }).toEqual({ samSees: 1, strangerSees: 0 })
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261213000001_profile_photos.sql'), 'utf8'))
  })
})
