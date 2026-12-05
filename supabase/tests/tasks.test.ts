// @vitest-environment node
/**
 * Chores: tasks, completions, the task_status view, the automatic event log,
 * and that households can't see or touch each other's chores.
 */
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALEX, SAM, STRANGER, asUser, freshDatabase } from './helpers'

describe('tasks and completions', () => {
  let db: PGlite
  let householdId: string
  let alexMemberId: string
  let samMemberId: string
  let taskId: string

  beforeAll(async () => {
    db = await freshDatabase()
    householdId = await asUser(db, ALEX, async () => {
      const r = await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)
      return r.rows[0].id
    })
    const code = (await db.query<{ invite_code: string }>(`select invite_code from public.households`)).rows[0].invite_code
    await asUser(db, SAM, () => db.query(`select public.join_household($1, 'Sam')`, [code]))
    await asUser(db, STRANGER, () => db.query(`select public.create_household('Elsewhere', 'Pat')`))

    const members = await db.query<{ id: string; display_name: string }>(`select id, display_name from public.members`)
    alexMemberId = members.rows.find((m) => m.display_name === 'Alex')!.id
    samMemberId = members.rows.find((m) => m.display_name === 'Sam')!.id
  })

  it('lets a member add a chore with defaults', async () => {
    const row = await asUser(db, ALEX, async () =>
      (
        await db.query<{ id: string; area: string; interval_value: number; interval_unit: string; effort: number }>(
          `insert into public.tasks (household_id, title, interval_value, interval_unit, effort, est_minutes)
           values ($1, 'Wash bedsheets', 2, 'weeks', 2, 20)
           returning id, area, interval_value, interval_unit, effort`,
          [householdId],
        )
      ).rows[0],
    )
    taskId = row.id
    expect(row).toMatchObject({ area: 'chores', interval_value: 2, interval_unit: 'weeks', effort: 2 })
  })

  it('rejects an effort outside 1–10', async () => {
    await expect(
      asUser(db, ALEX, () =>
        db.query(`insert into public.tasks (household_id, title, effort) values ($1, 'Bad', 11)`, [householdId]),
      ),
    ).rejects.toThrow(/check constraint/)
  })

  it('shows "never done" in task_status until someone logs it', async () => {
    const r = await asUser(db, SAM, () =>
      db.query<{ last_done_at: string | null }>(`select last_done_at from public.task_status where id = $1`, [taskId]),
    )
    expect(r.rows[0].last_done_at).toBeNull()
  })

  it('records who did it and shows the latest completion in task_status', async () => {
    await asUser(db, ALEX, () =>
      db.query(
        `insert into public.task_completions (household_id, task_id, member_id, done_at)
         values ($1, $2, $3, '2026-11-01T10:00:00Z'), ($1, $2, $4, '2026-11-20T09:00:00Z')`,
        [householdId, taskId, alexMemberId, samMemberId],
      ),
    )
    const r = await asUser(db, ALEX, () =>
      db.query<{ last_done_at: Date; last_done_by: string }>(
        `select last_done_at, last_done_by from public.task_status where id = $1`,
        [taskId],
      ),
    )
    expect(new Date(r.rows[0].last_done_at).toISOString()).toBe('2026-11-20T09:00:00.000Z')
    expect(r.rows[0].last_done_by).toBe(samMemberId) // Alex can log a chore Sam did
  })

  it('logs every completion and undo to events automatically', async () => {
    const completion = await asUser(db, SAM, async () =>
      (
        await db.query<{ id: string }>(
          `insert into public.task_completions (household_id, task_id, member_id) values ($1, $2, $3) returning id`,
          [householdId, taskId, samMemberId],
        )
      ).rows[0].id,
    )
    await asUser(db, SAM, () => db.query(`delete from public.task_completions where id = $1`, [completion]))

    const events = await asUser(db, ALEX, () =>
      db.query<{ type: string; subject_id: string }>(`select type, subject_id from public.events order by created_at, type`),
    )
    const types = events.rows.map((e) => e.type)
    expect(types.filter((t) => t === 'chore_done')).toHaveLength(3)
    expect(types.filter((t) => t === 'chore_undone')).toHaveLength(1)
    expect(events.rows.every((e) => e.subject_id === taskId)).toBe(true)
  })

  it('does not let the app write events directly', async () => {
    await expect(
      asUser(db, ALEX, () =>
        db.query(`insert into public.events (household_id, type, subject_type) values ($1, 'fake', 'x')`, [householdId]),
      ),
    ).rejects.toThrow(/permission denied/)
  })

  it("keeps another household's chores, completions and events invisible", async () => {
    const seen = await asUser(db, STRANGER, async () => ({
      tasks: (await db.query(`select * from public.tasks`)).rows.length,
      status: (await db.query(`select * from public.task_status`)).rows.length,
      completions: (await db.query(`select * from public.task_completions`)).rows.length,
      events: (await db.query(`select * from public.events`)).rows.length,
    }))
    expect(seen).toEqual({ tasks: 0, status: 0, completions: 0, events: 0 })
  })

  it("refuses to log a completion against another household's chore", async () => {
    const strangerIds = await asUser(db, STRANGER, async () =>
      (
        await db.query<{ household_id: string; id: string }>(
          `select household_id, id from public.members where auth_user_id = auth.uid()`,
        )
      ).rows[0],
    )
    // Their own household id, but our task: the composite foreign key blocks it.
    await expect(
      asUser(db, STRANGER, () =>
        db.query(`insert into public.task_completions (household_id, task_id, member_id) values ($1, $2, $3)`, [
          strangerIds.household_id,
          taskId,
          strangerIds.id,
        ]),
      ),
    ).rejects.toThrow(/foreign key|violates/)
  })
})

describe('icons and avatars', () => {
  it('stores a chore icon, a person avatar and a cat pattern, and shows the icon in task_status', async () => {
    const db = await freshDatabase()
    const householdId = await asUser(db, ALEX, async () =>
      (await db.query<{ id: string }>(`select public.create_household('Our home', 'Alex') as id`)).rows[0].id,
    )
    const icon = await asUser(db, ALEX, async () => {
      await db.query(`update public.members set avatar = '🦊' where auth_user_id = auth.uid()`)
      await db.query(`insert into public.pets (household_id, name, avatar) values ($1, 'Mochi', 'tortie')`, [householdId])
      await db.query(`insert into public.tasks (household_id, title, icon) values ($1, 'Wash bedsheets', '🛏️')`, [householdId])
      return (await db.query<{ icon: string }>(`select icon from public.task_status`)).rows[0].icon
    })
    expect(icon).toBe('🛏️')
    const rows = await db.query<{ avatar: string }>(`select avatar from public.members union all select avatar from public.pets`)
    expect(rows.rows.map((r) => r.avatar).sort()).toEqual(['tortie', '🦊'].sort())
  })
})
