import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Check, Copy, X } from 'lucide-react'
import { allModules } from '../../app/modules'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { feedbackAsText, useAddFeedback, useDeleteFeedback, useFeedback, useToggleFeedback } from '../../core/feedback/hooks'
import type { Feedback, FeedbackKind } from '../../lib/database.types'
import { APP_VERSION } from '../../lib/version'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'

const AREAS = [...allModules.map((m) => m.label), 'Other']

/**
 * Bugs & ideas: jot down anything that's broken or that you'd like the app
 * to do. Shared with the household. "Copy list" puts the open ones on the
 * clipboard, ready to paste into a Claude session to get them built.
 */
export function FeedbackCard() {
  const { household } = useHousehold()
  const feedback = useFeedback(household.id)
  const members = useHouseholdMembers(household.id)
  const add = useAddFeedback(household.id)
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [area, setArea] = useState('')
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)

  const all = feedback.data ?? []
  const open = all.filter((f) => !f.done_at)
  const done = all.filter((f) => f.done_at)
  const nameOf = (authUserId: string | null) => members.data?.find((m) => m.auth_user_id === authUserId)?.display_name ?? ''

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    add.mutate({ kind, text, area }, { onSuccess: () => setText('') })
  }

  async function copyList() {
    const list = feedbackAsText(all, nameOf)
    try {
      await navigator.clipboard.writeText(list)
    } catch {
      // Older browsers: show it so it can be copied by hand.
      window.prompt('Copy this list:', list)
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const tab = (k: FeedbackKind, label: string) => (
    <button
      type="button"
      aria-pressed={kind === k}
      onClick={() => setKind(k)}
      className={`min-h-10 flex-1 rounded-full text-sm font-semibold ring-1 ${
        kind === k ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-600 ring-stone-200'
      }`}
    >
      {label}
    </button>
  )

  return (
    <Card title="Bugs & ideas 🐞💡">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-2" role="group" aria-label="Bug or idea">
          {tab('bug', '🐞 Something’s wrong')}
          {tab('idea', '💡 An idea')}
        </div>
        {kind === 'bug' && (
          <div>
            <p className="mb-1 text-sm font-medium text-stone-700">Where?</p>
            <div className="flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={area === a}
                  onClick={() => setArea(area === a ? '' : a)}
                  className={`min-h-9 rounded-full px-3 text-sm font-semibold ring-1 ${
                    area === a ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-600 ring-stone-200'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label htmlFor="feedback-text" className="sr-only">
            {kind === 'bug' ? 'What went wrong?' : 'What would help?'}
          </label>
          <textarea
            id="feedback-text"
            rows={3}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={kind === 'bug' ? 'What happened? What did you expect?' : 'What would make the app more useful?'}
            className="block w-full resize-none rounded-xl border border-stone-300 bg-white px-3 py-2 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          {kind === 'bug' && <p className="mt-1 text-xs text-stone-400">The app version and your phone's iOS version are added for you.</p>}
        </div>
        <Button type="submit" className="w-full" busy={add.isPending} disabled={!text.trim()}>
          {kind === 'bug' ? 'Add bug' : 'Add idea'}
        </Button>
        <ErrorText error={add.error ?? feedback.error} />
      </form>

      {open.length > 0 && (
        <div className="mt-4 border-t border-stone-100 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">Open · {open.length}</h3>
            <button type="button" onClick={copyList} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-stone-100 px-3 text-sm font-semibold text-stone-700">
              {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
              {copied ? 'Copied' : 'Copy list'}
            </button>
          </div>
          <ul className="divide-y divide-stone-100">
            {open.map((f) => (
              <FeedbackRow key={f.id} item={f} by={nameOf(f.created_by)} />
            ))}
          </ul>
        </div>
      )}

      {done.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-stone-500">Fixed & done · {done.length}</summary>
          <ul className="mt-1 divide-y divide-stone-100">
            {done.map((f) => (
              <FeedbackRow key={f.id} item={f} by={nameOf(f.created_by)} />
            ))}
          </ul>
        </details>
      )}
      <p className="mt-3 text-xs text-stone-400">Household Hub v{APP_VERSION}</p>
    </Card>
  )
}

function FeedbackRow({ item, by }: { item: Feedback; by: string }) {
  const { household } = useHousehold()
  const toggle = useToggleFeedback(household.id)
  const remove = useDeleteFeedback(household.id)
  const done = !!item.done_at
  const meta = [by, format(new Date(item.created_at), 'MMM d'), item.kind === 'bug' ? item.context?.split(' · ')[0] : null].filter(Boolean).join(' · ')
  return (
    <li className="flex items-start gap-2 py-2">
      <span aria-hidden className="text-lg">
        {item.kind === 'bug' ? '🐞' : '💡'}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm whitespace-pre-line ${done ? 'text-stone-400 line-through' : ''}`}>{item.text}</p>
        <p className="text-xs text-stone-400">{meta}</p>
      </div>
      <button
        type="button"
        aria-label={done ? `Open again: ${item.text}` : `Mark fixed: ${item.text}`}
        aria-pressed={done}
        onClick={() => toggle.mutate(item)}
        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-400'}`}
      >
        <Check aria-hidden className="size-4" strokeWidth={2.5} />
      </button>
      <button
        type="button"
        aria-label={`Delete: ${item.text}`}
        onClick={() => confirm('Delete this for good?') && remove.mutate(item.id)}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-300 hover:text-rose-600"
      >
        <X aria-hidden className="size-4" />
      </button>
    </li>
  )
}
