import { differenceInCalendarDays } from 'date-fns'
import { careLevel, LEVELS } from '../../core/cats/care'
import { describeStatus, getStatus } from '../../core/tasks/schedule'
import type { Member, Pet, TaskWithStatus } from '../../lib/database.types'
import { PetAvatar } from '../../ui/Avatars'

/** "today", "yesterday", "12 days ago". */
export function agoText(iso: string, now: Date): string {
  const days = differenceInCalendarDays(now, new Date(iso))
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}

/**
 * One piece of cat care as a coloured tile: green when it's fine, yellow
 * soon, orange due, red overdue, grey not tracked yet. Tap to log it.
 */
export function CareTile({
  task,
  label,
  pet,
  interval,
  members,
  now,
  onTap,
}: {
  task: TaskWithStatus
  label: string
  /** "Every 3–4 weeks", when the section's tiles differ. */
  interval?: string
  pet?: Pet
  members: Member[]
  now: Date
  onTap: () => void
}) {
  const level = careLevel(task, now)
  const style = LEVELS[level]
  const status = getStatus(task, now)
  const by = members.find((m) => m.id === task.last_done_by)
  const statusText = status.kind === 'never' ? 'Tap when you do it' : status.kind === 'upcoming' && level === 'good' ? `Next in ${status.in} days` : describeStatus(status)

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${label}: ${style.label}. ${statusText}`}
      className={`relative flex min-h-32 flex-col items-start rounded-3xl p-3 text-left ring-1 transition-transform active:scale-[0.97] ${style.tile}`}
    >
      <span aria-hidden className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
        {style.emoji}
      </span>
      <span aria-hidden className="flex size-10 items-center justify-center rounded-2xl bg-white text-2xl shadow-soft">
        {pet ? <PetAvatar pet={pet} size={32} /> : task.icon || '🐾'}
      </span>
      <span className="mt-2 block text-sm leading-tight font-bold">{label}</span>
      <span className={`mt-0.5 block text-xs font-semibold ${style.text}`}>{statusText}</span>
      {interval && <span className="block text-[11px] text-stone-400">{interval}</span>}
      {task.last_done_at && (
        <span className="mt-auto block pt-1 text-[11px] text-stone-500">
          {agoText(task.last_done_at, now)}
          {by ? ` · ${by.display_name}` : ''}
        </span>
      )}
    </button>
  )
}
