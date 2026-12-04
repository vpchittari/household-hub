/**
 * Shared helpers for database tests: a PGlite (in-memory Postgres) database with
 * minimal stand-ins for Supabase's auth schema and roles, plus all migrations.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const MIGRATIONS_DIR = join(__dirname, '..', 'migrations')

export const ALEX = '00000000-0000-0000-0000-00000000000a'
export const SAM = '00000000-0000-0000-0000-00000000000b'
export const STRANGER = '00000000-0000-0000-0000-00000000000c'

export async function stubSupabase(db: PGlite) {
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

export async function applyMigrations(db: PGlite) {
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
  for (const file of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  }
  // No blanket grants here: the migrations must grant table access themselves
  // (newer Supabase projects don't do it automatically).
}

/** Run `fn` as a logged-in user, the way a request from the app would. */
export async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}';`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; reset request.jwt.claim.sub;`)
  }
}


/** A fresh database with every migration applied. */
export async function freshDatabase(): Promise<PGlite> {
  const db = new PGlite()
  await stubSupabase(db)
  await applyMigrations(db)
  return db
}
