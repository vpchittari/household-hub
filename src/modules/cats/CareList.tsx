import { careArt } from '../../core/cats/art'
import { CARE, careLevel, flagOf, FLAGS } from '../../core/cats/care'
import { getStatus } from '../../core/tasks/schedule'
import type { Pet, TaskWithStatus } from '../../lib/database.types'
import { ArtIcon } from '../../ui/ArtIcon'
import { PetAvatar } from '../../ui/Avatars'

/**
 * A calm list of cat care: picture, name, and one short note on the right.
 * Only two things stand out: ⏳ Soon and ⚠️ Due. Everything else is a quiet
 * "in 5 days". Tap a row to log it (who and when). With `pets`, a row for
 * one cat (grooming) shows that cat's picture on the corner of its icon.
 */
export function CareList({ title, subtitle, tasks, pets, now, onTap }: { title: string; subtitle?: string; tasks: TaskWithStatus[]; pets?: Pet[]; now: Date; onTap: (t: TaskWithStatus) => void }) {
  if (!tasks.length) return null
  return (
    <section aria-label={title}>
      <div className="mb-2 px-1">
        <h2 className="font-bold">{title}</h2>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </div>
      <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5">
        {tasks.map((t) => (
          <CareRow key={t.id} task={t} pet={pets?.find((p) => p.id === t.pet_id)} now={now} onTap={() => onTap(t)} />
        ))}
      </ul>
    </section>
  )
}

function CareRow({ task, pet, now, onTap }: { task: TaskWithStatus; pet?: Pet; now: Date; onTap: () => void }) {
  const level = careLevel(task, now)
  const flag = flagOf(level)
  const status = getStatus(task, now)
  const note = status.kind === 'done-today' ? '✓ Today' : status.kind === 'upcoming' ? `in ${status.in} ${status.unit === 'hours' ? 'h' : status.in === 1 ? 'day' : 'days'}` : status.kind === 'never' ? 'Not logged yet' : ''
  const art = careArt(task)
  const spoken = flag ? FLAGS[flag].label : note

  return (
    <li>
      <button type="button" onClick={onTap} aria-label={`${task.title}: ${spoken}`} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-stone-50">
        <span className="relative shrink-0">
          {art ? (
            <ArtIcon src={art} size={40} />
          ) : (
            <span aria-hidden className="flex size-10 items-center justify-center text-2xl">
              {task.icon || CARE[task.care ?? 'other'].icon}
            </span>
          )}
          {pet && (
            <span className="absolute -right-1.5 -bottom-1 rounded-full bg-white p-px ring-1 ring-stone-200">
              <PetAvatar pet={pet} size={20} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 leading-tight font-semibold">{task.title}</span>
        {flag ? (
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${FLAGS[flag].className}`}>
            {FLAGS[flag].emoji} {FLAGS[flag].label}
          </span>
        ) : (
          <span className={`shrink-0 text-xs ${status.kind === 'done-today' ? 'font-semibold text-emerald-700' : 'text-stone-400'}`}>{note}</span>
        )}
      </button>
    </li>
  )
}
