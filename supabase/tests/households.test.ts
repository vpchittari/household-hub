// @vitest-environment node
/**
 * Runs the SQL migrations in PGlite (real Postgres compiled to WebAssembly,
 * in memory) and checks the household rules: starting and joining a
 * household, and that row-level security keeps households apart.
 *
 * Supabase-specific pieces (the `auth` schema, auth.uid(), the `anon` and
 * `authenticated` roles) don't exist in plain Postgres, so `stubSupabase()`
 * creates minimal stand-ins first.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const MIGRATIONS_DIR = join(__dirname, '..', 'migrations')

const ALEX = '00000000-0000-0000-0000-00000000000a'
const SAM = '00000000-0000-0000-0000-00000000000b'
const STRANGER = '00000000-0000-0000-0000-00000000000c'

async function stubSupabase(db: PGlite) {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    -- Supabase's auth.uid() reads the logged-in user's id from the request JWT.
    -- Here we read it from a setting that asUser() sets.
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users (id) values ('${ALEX}'), ('${SAM}'), ('${STRANGER}');
  `)
}

async function applyMigrations(db: PGlite) {
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
  for (const file of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  }
  // Supabase grants table access to these roles by default; RLS then filters rows.
  await db.exec(`
    grant usage on schema public to anon, authenticated;
    grant all on all tables in schema public to authenticated;
  `)
}

/** Run `fn` as a logged-in user, the way a request from the app would. */
async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}';`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; reset request.jwt.claim.sub;`)
  }
}

describe('households, members and pets', () => {
  let db: PGlite
  let inviteCode: string

  beforeAll(async () => {
    db = new PGlite()
    await stubSupabase(db)
    await applyMigrations(db)
  })

  it('lets a logged-in user start a household and become its first member', async () => {
    const id = await asUser(db, ALEX, async () => {
      const res = await db.query<{ id: string }>(
        `select public.create_household('Our home', 'Alex') as id`,
      )
      return res.rows[0].id
    })
    expect(id).toBeTruthy()

    const household = await db.query<{ invite_code: string; city: string }>(
      `select invite_code, city from public.households where id = $1`,
      [id],
    )
    inviteCode = household.rows[0].invite_code
    expect(inviteCode).toMatch(/^[0-9A-F]{8}$/)
    expect(household.rows[0].city).toBe('Philadelphia')
  })

  it('refuses a second household for the same person', async () => {
    await expect(
      asUser(db, ALEX, () => db.query(`select public.create_household('Another', 'Alex')`)),
    ).rejects.toThrow(/already belong/)
  })

  it('lets the second person join with the invite code, in any letter case', async () => {
    await asUser(db, SAM, () =>
      db.query(`select public.join_household($1, 'Sam')`, [` ${inviteCode.toLowerCase()} `]),
    )
    const members = await asUser(db, SAM, () =>
      db.query<{ display_name: string; color: string }>(
        `select display_name, color from public.members order by created_at, display_name`,
      ),
    )
    expect(members.rows.map((m) => m.display_name).sort()).toEqual(['Alex', 'Sam'])
    // Each person gets a different colour.
    expect(new Set(members.rows.map((m) => m.color)).size).toBe(2)
  })

  it('rejects a wrong invite code', async () => {
    await expect(
      asUser(db, STRANGER, () => db.query(`select public.join_household('NOPE1234', 'Pat')`)),
    ).rejects.toThrow(/did not match/)
  })

  it('lets members add and read pets', async () => {
    await asUser(db, ALEX, () =>
      db.query(
        `insert into public.pets (household_id, name)
         select household_id, 'Mochi' from public.members where auth_user_id = auth.uid()`,
      ),
    )
    const pets = await asUser(db, SAM, () => db.query<{ name: string }>(`select name from public.pets`))
    expect(pets.rows.map((p) => p.name)).toEqual(['Mochi'])
  })

  it('lets members add a child without a login', async () => {
    await asUser(db, ALEX, () =>
      db.query(
        `insert into public.members (household_id, display_name, role)
         select household_id, 'Kiddo', 'child' from public.members where auth_user_id = auth.uid()`,
      ),
    )
    const count = await asUser(db, SAM, () =>
      db.query<{ n: number }>(`select count(*)::int as n from public.members`),
    )
    expect(count.rows[0].n).toBe(3)
  })

  it('hides one household from another (row-level security)', async () => {
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))

    const seen = await asUser(db, STRANGER, async () => ({
      households: (await db.query<{ name: string }>(`select name from public.households`)).rows,
      members: (await db.query<{ display_name: string }>(`select display_name from public.members`)).rows,
      pets: (await db.query(`select * from public.pets`)).rows,
    }))
    expect(seen.households.map((h) => h.name)).toEqual(['Elsewhere'])
    expect(seen.members.map((m) => m.display_name)).toEqual(['Pat'])
    expect(seen.pets).toEqual([])

    // ...and cannot write into someone else's household either.
    const alexHousehold = (
      await db.query<{ household_id: string }>(
        `select household_id from public.members where auth_user_id = $1`,
        [ALEX],
      )
    ).rows[0].household_id
    await expect(
      asUser(db, STRANGER, () =>
        db.query(`insert into public.pets (household_id, name) values ($1, 'Intruder')`, [alexHousehold]),
      ),
    ).rejects.toThrow(/row-level security/)
  })

  it('does not let logged-out visitors call the household functions', async () => {
    await db.exec(`set role anon;`)
    try {
      await expect(db.query(`select public.create_household('x', 'y')`)).rejects.toThrow(/permission denied/)
    } finally {
      await db.exec(`reset role;`)
    }
  })
})
