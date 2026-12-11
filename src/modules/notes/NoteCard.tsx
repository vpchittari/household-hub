import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { useHousehold } from "../../core/household/HouseholdContext";
import { useUpdateNote } from "../../core/notes/hooks";
import { kindOf } from "../../core/notes/kinds";
import { shortenLinks } from "../../core/notes/links";
import type { Member, Note } from "../../lib/database.types";
import { describeDay } from "./labels";
import { NoteLink } from "./Links";

/** Soft background per kind, for the icon bubble. */
export const KIND_TINT: Record<string, string> = {
  reminder: "bg-violet-100",
  todo: "bg-sky-100",
  buy: "bg-emerald-100",
  gift: "bg-pink-100",
  money: "bg-lime-100",
  packing: "bg-amber-100",
  package: "bg-orange-100",
  return: "bg-teal-100",
  thought: "bg-stone-100",
};

/** The small grey facts under a note: who sees it, when, amount, person, who wrote it. */
export function NoteFacts({
  note,
  members,
  now,
}: {
  note: Note;
  members: Member[];
  now: Date;
}) {
  const { member } = useHousehold();
  const author = members.find((m) => m.auth_user_id === note.author_id);
  const kind = kindOf(note.kind);
  const facts = [
    note.visibility === "everyone" ? "👥 Everyone" : "🔒 Just me",
    note.kind === "package" && !note.done_at
      ? note.event_on
        ? `🚚 ${describeDay(note.event_on, now)}`
        : "🚚 On the way"
      : null,
    note.remind_on && !note.done_at && note.kind !== "package"
      ? `🔔 ${describeDay(note.remind_on, now)}`
      : null,
    note.event_on &&
    note.event_on !== note.remind_on &&
    note.kind !== "package"
      ? `${note.kind === "return" ? "⏳ Due" : "📅"} ${describeDay(note.event_on, now)}`
      : null,
    note.place
      ? `📍 ${kind.placeLabel ? `${kind.placeLabel} ` : ""}${note.place}`
      : null,
    note.amount != null
      ? `💵 $${note.amount % 1 ? note.amount.toFixed(2) : note.amount}`
      : null,
    note.person ? `👤 ${note.person}` : null,
    author && author.id !== member.id ? `from ${author.display_name}` : null,
  ].filter(Boolean);
  return <p className="text-xs text-stone-500">{facts.join(" · ")}</p>;
}

/** One note in a list: icon, title, the original words, checklist, facts, and a tick. */
export function NoteCard({
  note,
  members,
  now,
}: {
  note: Note;
  members: Member[];
  now: Date;
}) {
  const { household, member } = useHousehold();
  const update = useUpdateNote(household.id);
  const done = !!note.done_at;
  const title = note.title || note.text;
  const showText =
    note.title &&
    note.title.trim().toLowerCase() !== note.text.trim().toLowerCase();

  return (
    <li
      className={`rounded-3xl bg-white p-3 shadow-soft ring-1 ring-stone-900/5 ${done ? "opacity-60" : ""}`}
    >
      <div className="flex gap-3">
        <Link to={`/notes/${note.id}`} className="flex min-w-0 flex-1 gap-3">
          <span
            aria-hidden
            className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-2xl ${KIND_TINT[note.kind]}`}
          >
            {note.icon || kindOf(note.kind).icon}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`block font-semibold ${done ? "line-through" : ""}`}
            >
              {title}
              {note.sorted_by === "pending" && (
                <span className="ml-1 text-xs font-normal text-stone-400">
                  ✨ sorting…
                </span>
              )}
            </span>
            {showText && (
              <span className="line-clamp-2 block text-sm text-stone-500">
                {shortenLinks(note.text)}
              </span>
            )}
            <NoteFacts note={note} members={members} now={now} />
          </span>
        </Link>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <button
            type="button"
            aria-label={
              done ? `Mark "${title}" not done` : `Mark "${title}" done`
            }
            aria-pressed={done}
            onClick={() =>
              update.mutate({
                id: note.id,
                patch: done
                  ? { done_at: null, done_by: null }
                  : { done_at: new Date().toISOString(), done_by: member.id },
              })
            }
            className={`flex size-10 items-center justify-center rounded-full transition-all active:scale-90 ${
              done
                ? "bg-emerald-100 text-emerald-700"
                : "bg-stone-100 text-stone-400 hover:text-brand-700"
            }`}
          >
            <Check aria-hidden className="size-5" strokeWidth={2.5} />
          </button>
        </div>
      </div>
      {note.url && !done && (
        <div className="mt-2 pl-14">
          <NoteLink note={note} />
        </div>
      )}
      {note.checklist.length > 0 && !done && (
        <div className="mt-2 pl-14">
          <Checklist note={note} />
        </div>
      )}
    </li>
  );
}

/** A note's checklist with tick boxes (on the note's page and in lists). */
export function Checklist({ note }: { note: Note }) {
  const { household } = useHousehold();
  const update = useUpdateNote(household.id);
  if (!note.checklist.length) return null;
  return (
    <ul className="space-y-1">
      {note.checklist.map((item, i) => (
        <li key={i}>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={item.done}
              onChange={() =>
                update.mutate({
                  id: note.id,
                  patch: {
                    checklist: note.checklist.map((c, j) =>
                      j === i ? { ...c, done: !c.done } : c,
                    ),
                  },
                })
              }
              className="mt-0.5 size-5 shrink-0 accent-brand-700"
            />
            <span className={item.done ? "text-stone-400 line-through" : ""}>
              {item.text}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
