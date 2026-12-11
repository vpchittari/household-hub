// @vitest-environment node
/**
 * Week 6: package and return notes, links on notes (http/https only), and the
 * household's bugs & ideas list.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('packages, links and feedback', () => {
  let db: PGlite
  let home: string

  const rows = async (user: string, sql: string, params: unknown[] = []) => asUser(db, user, async () => (await db.query(sql, params)).rows)

  beforeAll(async () => {
    db = await freshDatabase()
    home = await asUser(db, ALEX, async () => (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id)
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))
  })

  it('saves package and return notes with a link and a place', async () => {
    const [pkg] = await rows(
      ALEX,
      `insert into public.notes (household_id, text, kind, visibility, url, place, event_on, remind_on)
       values ($1, '1Z999AA10123456784', 'package', 'everyone', 'https://www.ups.com/track?tracknum=1Z999AA10123456784', 'UPS', '2026-12-10', '2026-12-10')
       returning kind, url, place`,
      [home],
    )
    expect(pkg).toMatchObject({ kind: 'package', place: 'UPS' })
    await rows(ALEX, `insert into public.notes (household_id, text, kind, place) values ($1, 'return water bottle', 'return', 'Whole Foods')`, [home])
    expect(await rows(SAM, `select * from public.notes`)).toHaveLength(1) // the return is Alex's own
  })

  it('only accepts http and https links', async () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'https://has space.com', 'ftp://x.com']) {
      await expect(rows(ALEX, `insert into public.notes (household_id, text, url) values ($1, 'x', $2)`, [home, bad])).rejects.toThrow(/notes_url_check/)
    }
    await rows(ALEX, `insert into public.notes (household_id, text, url) values ($1, 'x', 'http://example.com/a?b=1')`, [home])
  })

  it('shares bugs & ideas with the household only', async () => {
    await rows(ALEX, `insert into public.feedback (household_id, kind, text, context) values ($1, 'bug', 'Banner overlaps tab bar', 'Home · iOS 18.1')`, [home])
    await rows(SAM, `insert into public.feedback (household_id, text) values ($1, 'Add a recipe tab')`, [home])
    expect(await rows(SAM, `select * from public.feedback`)).toHaveLength(2)
    expect(await rows(STRANGER, `select * from public.feedback`)).toHaveLength(0)
    expect(await rows(SAM, `update public.feedback set done_at = now() where kind = 'bug' returning id`)).toHaveLength(1)
    await expect(rows(STRANGER, `insert into public.feedback (household_id, text) values ($1, 'spam')`, [home])).rejects.toThrow(/row-level security/)
    await expect(rows(ALEX, `insert into public.feedback (household_id, kind, text) values ($1, 'rant', 'x')`, [home])).rejects.toThrow(/check/)
  })

  it('can be run twice without errors', async () => {
    await db.exec(readFileSync(join(__dirname, '..', 'migrations', '20261211000001_packages_links_feedback.sql'), 'utf8'))
    expect(await rows(ALEX, `select * from public.notes where kind in ('package', 'return')`)).toHaveLength(2)
  })
})
