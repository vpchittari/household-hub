import { useState } from 'react'
import { format, setHours, startOfHour } from 'date-fns'
import { CAT_ART } from '../../core/cats/art'
import { dayHistory, type DoseLog } from '../../core/cats/doses'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useUndoCompletion } from '../../core/tasks/hooks'
import type { Member, TaskWithStatus } from '../../lib/database.types'
import { ArtIcon } from '../../ui/ArtIcon'
import { MemberAvatar } from '../../ui/Avatars'
import { DoneSheet } from './DoneSheet'

/**
 * Daily scooping, like the medicine card: today (done by whom, at what time,
 * or not yet) and the last 7 days with who scooped each day. All the boxes
 * are scooped together, so it's one task. Tap an empty day to log it late.
 */
export function ScoopCard({ task, members, logs, now, onLogged }: { task: TaskWithStatus; members: Member[]; logs: DoseLog[]; now: Date; onLogged: (id: string, what: string) => void }) {
  const [logging, setLogging] = useState<{ at?: Date } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const { household } = useHousehold()
  const { mutate: undo, isPending } = useUndoCompletion(household.id)
  const history = dayHistory(task.id, logs, now)
  const today = history[history.length - 1]
  const latest = today.logs[0]
  const memberOf = (id?: string | null) => members.find((m) => m.id === id)
  const art = CAT_ART['litter-gray']

  const doneText = latest
    ? `${format(new Date(latest.done_at), 'h:mm a')}${memberOf(latest.member_id) ? ` · ${memberOf(latest.member_id)!.display_name}` : ''}${today.logs.length > 1 ? ` (+${today.logs.length - 1})` : ''}`
    : ''

  return (
    <section aria-label="Scooping" className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
      <div className="mb-3 flex items-center gap-3">
        {art ? <ArtIcon src={art} size={44} /> : <span className="text-3xl">🐾</span>}
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{task.title}</h2>
          <p className="text-sm text-stone-500">Every day</p>
        </div>
      </div>

      <div className={`rounded-2xl p-3 ring-1 ${latest ? 'bg-emerald-50 ring-emerald-200' : 'bg-stone-50 ring-stone-200'}`}>
        <button
          type="button"
          onClick={() => (latest ? setConfirm((c) => !c) : setLogging({}))}
          aria-label={latest ? `Scooped today. ${doneText}` : 'Scooped today'}
          className="flex w-full items-center gap-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">
              Today{latest && <span className="text-emerald-700"> ✓</span>}
            </span>
            <span className="block truncate text-xs text-stone-500">{latest ? doneText : 'Not yet'}</span>
          </span>
          {!latest && <span className="shrink-0 rounded-full bg-brand-700 px-3 py-1.5 text-sm font-bold text-white">✓ Scooped</span>}
        </button>
        {latest && confirm && (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-emerald-200 pt-2 text-xs">
            <button type="button" onClick={() => setLogging({})} className="font-semibold text-brand-700 underline">
              Scooped again
            </button>
            {latest.id && (
              <button type="button" disabled={isPending} onClick={() => latest.id && undo(latest.id)} className="font-semibold text-rose-700 underline">
                Undo, it wasn't done
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-[11px] text-stone-500" aria-label="Who scooped, the last 7 days">
        {history.map((d) => (
          <span key={d.day.toISOString()} className={d.isToday ? 'font-bold text-stone-700' : ''}>
            {d.label}
          </span>
        ))}
        {history.map((d) => {
          const first = d.logs[0]
          const m = memberOf(first?.member_id)
          const dayName = d.isToday ? 'today' : format(d.day, 'EEEE')
          return (
            <span key={`c${d.day.toISOString()}`} className="flex justify-center">
              {first ? (
                <span className="relative" title={d.logs.map((l) => `${memberOf(l.member_id)?.display_name ?? 'Someone'} at ${format(new Date(l.done_at), 'h:mm a')}`).join(', ')}>
                  {m ? <MemberAvatar member={m} size="sm" /> : <span className="flex size-6 items-center justify-center rounded-full bg-emerald-500 text-white">✓</span>}
                  {d.logs.length > 1 && <span className="absolute -right-1.5 -bottom-1 rounded-full bg-white px-0.5 text-[9px] font-bold text-stone-600 ring-1 ring-stone-200">×{d.logs.length}</span>}
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`Log scooping for ${dayName}`}
                  onClick={() => setLogging(d.isToday ? {} : { at: startOfHour(setHours(d.day, 20)) })}
                  className={`size-6 rounded-full ${d.isToday ? 'border-2 border-dashed border-stone-300' : 'bg-stone-100'}`}
                />
              )}
            </span>
          )
        })}
      </div>

      {logging && (
        <DoneSheet
          task={task}
          heading={logging.at ? `Scooped on ${format(logging.at, 'EEEE')}` : 'Scooped the litter boxes'}
          icon={art ? <ArtIcon src={art} size={40} /> : '🐾'}
          at={logging.at}
          saveLabel="✓ Scooped"
          onClose={() => setLogging(null)}
          onDone={(id) => {
            setLogging(null)
            setConfirm(false)
            onLogged(id, 'Scooped ✨')
          }}
        />
      )}
    </section>
  )
}
