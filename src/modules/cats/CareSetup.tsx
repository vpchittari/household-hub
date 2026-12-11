import { useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, Minus, Plus, X } from "lucide-react";
import { useSetUpCatCare } from "../../core/cats/hooks";
import {
  DEFAULT_SETUP,
  isAutomaticBox,
  looksLikeCatCare,
  type CareSetup,
} from "../../core/cats/setup";
import { useHousehold } from "../../core/household/HouseholdContext";
import { usePets } from "../../core/household/hooks";
import { useTasks } from "../../core/tasks/hooks";
import { countWord } from "../../core/cats/supplies";
import { PetAvatar } from "../../ui/Avatars";
import { Button } from "../../ui/Button";
import { NumberInput } from "../../ui/NumberField";
import { Card } from "../../ui/Card";
import { ErrorText } from "../../ui/ErrorText";

const input =
  "block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";
const small =
  "min-h-10 w-14 rounded-xl border border-stone-300 bg-white px-2 text-center text-base";

/**
 * /cats/setup: one form, filled in with this household's routine, that
 * creates everything on the Cats tab. Everything can be changed later under
 * Manage.
 */
export function CareSetupScreen() {
  const { household, member } = useHousehold();
  const pets = usePets(household.id);
  const chores = useTasks(household.id, "chores");
  const setUp = useSetUpCatCare(household.id);
  const navigate = useNavigate();
  // ?only=medicine adds just a medicine, once everything else is set up.
  const [params] = useSearchParams();
  const onlyMedicine = params.get("only") === "medicine";
  const [s, setS] = useState<CareSetup>(
    onlyMedicine
      ? {
          ...DEFAULT_SETUP,
          scoopDaily: false,
          litterBoxes: [],
          fountainWeeks: null,
          platesWeeks: null,
          feederWeeks: null,
          nailsWeeks: null,
          teethWeeks: null,
          supplies: [],
        }
      : DEFAULT_SETUP,
  );
  const [hasMedicine, setHasMedicine] = useState(true);
  // Which cats get nails / teeth. Null until changed = every cat.
  const [nailIds, setNailIds] = useState<string[] | null>(null);
  const [teethIds, setTeethIds] = useState<string[] | null>(null);
  const [skipMove, setSkipMove] = useState<string[]>([]);

  const petList = pets.data ?? [];
  const nailsPetIds = nailIds ?? petList.map((p) => p.id);
  const teethPetIds = teethIds ?? petList.map((p) => p.id);
  const toggleIn = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  const hasAutoBox = s.litterBoxes.some(isAutomaticBox);
  const regularBoxes = s.litterBoxes.filter((n) => !isAutomaticBox(n)).length;
  const catChores = onlyMedicine
    ? []
    : (chores.data ?? []).filter((c) =>
        looksLikeCatCare(
          c.title,
          petList.map((p) => p.name),
        ),
      );
  const med = s.medicine ?? DEFAULT_SETUP.medicine!;
  const medPetId = med.petId ?? (petList.length === 1 ? petList[0].id : null);
  const medMissing = hasMedicine && !med.name.trim();

  const set = (patch: Partial<CareSetup>) =>
    setS((old) => ({ ...old, ...patch }));
  const setMed = (patch: Partial<NonNullable<CareSetup["medicine"]>>) =>
    set({ medicine: { ...med, ...patch } });

  function save() {
    if (medMissing) return;
    setUp.mutate(
      {
        setup: {
          ...s,
          nailsPetIds,
          teethPetIds,
          medicine: hasMedicine ? { ...med, petId: medPetId } : null,
        },
        pets: petList,
        memberId: member.id,
        moveChores: catChores.filter((c) => !skipMove.includes(c.id)),
      },
      { onSuccess: () => navigate("/cats") },
    );
  }

  return (
    <>
      <Link
        to="/cats"
        className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700"
      >
        <ChevronLeft aria-hidden className="size-4" /> Cats
      </Link>
      <h1 className="text-2xl font-bold">
        {onlyMedicine ? "Add a medicine 💊" : "Set up cat care 🐈"}
      </h1>
      {!onlyMedicine && (
        <p className="text-sm text-stone-600">
          Filled in with your routine. Change anything, then tap Set up at the
          bottom.
        </p>
      )}

      {!onlyMedicine && (
        <>
          <Card title="🧹 Litter boxes">
            <label className="mb-3 flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={s.scoopDaily}
                onChange={(e) => set({ scoopDaily: e.target.checked })}
                className="size-5 accent-brand-700"
              />
              Scoop every day (all at once
              {hasAutoBox ? "; the automatic box cleans itself" : ""})
            </label>
            <p className="mb-1 text-sm font-medium text-stone-700">
              Boxes to deep clean
            </p>
            <ul className="space-y-2">
              {s.litterBoxes.map((name, i) => (
                <li key={i} className="flex gap-2">
                  <input
                    aria-label={`Litter box ${i + 1}`}
                    value={name}
                    maxLength={80}
                    onChange={(e) =>
                      set({
                        litterBoxes: s.litterBoxes.map((n, j) =>
                          j === i ? e.target.value : n,
                        ),
                      })
                    }
                    className={input}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${name || "box"}`}
                    onClick={() =>
                      set({
                        litterBoxes: s.litterBoxes.filter((_, j) => j !== i),
                      })
                    }
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-400 ring-1 ring-stone-200"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => set({ litterBoxes: [...s.litterBoxes, ""] })}
              className="mt-2 text-sm font-semibold text-brand-700"
            >
              + Add a box
            </button>
            {regularBoxes > 0 && (
              <Every
                label={hasAutoBox ? "Regular boxes: deep clean every" : "Deep clean every"}
                value={s.litterEvery[0]}
                max={s.litterEvery[1]}
                onChange={(a, b) => set({ litterEvery: [a, b ?? a] })}
                unit="weeks"
              />
            )}
            {hasAutoBox && (
              <Every
                label="🤖 Automatic box: deep clean every"
                value={s.autoLitterMonths}
                onChange={(a) => set({ autoLitterMonths: a })}
                unit={s.autoLitterMonths === 1 ? "month" : "months"}
              />
            )}
            <p className="mt-2 text-xs text-stone-500">
              A box with "automatic" in its name gets its own monthly deep clean.
            </p>
          </Card>

          <Card title="💧 Water, plates & feeder">
            <Toggle
              label="⛲ Deep clean the water fountain"
              on={s.fountainWeeks !== null}
              onChange={(on) => set({ fountainWeeks: on ? 2 : null })}
            >
              <Every
                label="every"
                value={s.fountainWeeks ?? 2}
                onChange={(a) => set({ fountainWeeks: a })}
                unit="weeks"
              />
            </Toggle>
            <Toggle
              label="🍽️ Clean the cat plates"
              on={s.platesWeeks !== null}
              onChange={(on) => set({ platesWeeks: on ? 1 : null })}
            >
              <Every
                label="every"
                value={s.platesWeeks ?? 1}
                onChange={(a) => set({ platesWeeks: a })}
                unit="weeks"
              />
            </Toggle>
            <Toggle
              label="🥣 Refill the automatic feeder"
              on={s.feederWeeks !== null}
              onChange={(on) => set({ feederWeeks: on ? 1 : null })}
            >
              <Every
                label="every"
                value={s.feederWeeks ?? 1}
                onChange={(a) => set({ feederWeeks: a })}
                unit="weeks"
              />
            </Toggle>
          </Card>

          <Card title="✂️ Grooming">
            {petList.length === 0 ? (
              <p className="text-sm text-stone-600">
                Add your cats under{" "}
                <Link
                  to="/settings"
                  className="font-semibold text-brand-700 underline"
                >
                  Settings → Cats
                </Link>{" "}
                first, to track each one.
              </p>
            ) : (
              <>
                <Toggle
                  label="✂️ Nail trim"
                  on={s.nailsWeeks !== null}
                  onChange={(on) => set({ nailsWeeks: on ? 2 : null })}
                >
                  <Every
                    label="every"
                    value={s.nailsWeeks ?? 2}
                    onChange={(a) => set({ nailsWeeks: a })}
                    unit="weeks"
                  />
                  <p className="mt-2 mb-1 text-sm text-stone-600">For:</p>
                  <PetChips
                    label="Nail trim"
                    pets={petList}
                    selected={nailsPetIds}
                    onToggle={(id) => setNailIds(toggleIn(nailsPetIds, id))}
                  />
                </Toggle>
                <Toggle
                  label="🪥 Brush teeth"
                  on={s.teethWeeks !== null}
                  onChange={(on) => set({ teethWeeks: on ? 2 : null })}
                >
                  <Every
                    label="every"
                    value={s.teethWeeks ?? 2}
                    onChange={(a) => set({ teethWeeks: a })}
                    unit="weeks"
                  />
                  <p className="mt-2 mb-1 text-sm text-stone-600">
                    For (untick a cat with no teeth):
                  </p>
                  <PetChips
                    label="Brush teeth"
                    pets={petList}
                    selected={teethPetIds}
                    onToggle={(id) => setTeethIds(toggleIn(teethPetIds, id))}
                  />
                </Toggle>
              </>
            )}
          </Card>
        </>
      )}

      <Card title="💊 Medicine">
        <Toggle
          label="A cat takes medicine"
          on={hasMedicine || onlyMedicine}
          onChange={setHasMedicine}
        >
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-stone-700">
                Medicine name
              </span>
              <input
                value={med.name}
                maxLength={60}
                placeholder="e.g. Gabapentin"
                onChange={(e) => setMed({ name: e.target.value })}
                className={input}
              />
            </label>
            {petList.length > 1 && (
              <div>
                <p className="mb-1 text-sm font-medium text-stone-700">For</p>
                <PetChips
                  pets={petList}
                  selected={medPetId ? [medPetId] : []}
                  onToggle={(id) => setMed({ petId: id })}
                />
              </div>
            )}
            <div className="flex gap-2">
              {(["morning", "evening"] as const).map((time) => (
                <button
                  key={time}
                  type="button"
                  aria-pressed={med[time]}
                  onClick={() => setMed({ [time]: !med[time] })}
                  className={`min-h-10 flex-1 rounded-full text-sm font-semibold ring-1 ${med[time] ? "bg-brand-50 text-brand-800 ring-brand-600" : "bg-white text-stone-600 ring-stone-200"}`}
                >
                  {time === "morning" ? "☀️ Morning" : "🌙 Evening"}
                </button>
              ))}
            </div>
            <Every
              label="🔁 Reorder every"
              value={med.reorderWeeks[0]}
              max={med.reorderWeeks[1]}
              onChange={(a, b) => setMed({ reorderWeeks: [a, b ?? a] })}
              unit="weeks"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={med.orderedToday}
                onChange={(e) => setMed({ orderedToday: e.target.checked })}
                className="size-5 accent-brand-700"
              />
              Just ordered it today
            </label>
          </div>
        </Toggle>
      </Card>

      {!onlyMedicine && (
        <Card title="🛍️ Supplies">
          <p className="mb-3 text-sm text-stone-600">
            How many you have now, counting the one in use. When you're on the
            last one, it goes on the shopping list.
          </p>
          <ul className="space-y-3">
            {s.supplies.map((sup, i) => {
              const change = (patch: Partial<CareSetup["supplies"][number]>) =>
                set({
                  supplies: s.supplies.map((x, j) =>
                    j === i ? { ...x, ...patch } : x,
                  ),
                });
              return (
                <li key={i} className="flex items-center gap-2">
                  <span aria-hidden className="text-2xl">
                    {sup.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <input
                      aria-label={`Supply ${i + 1} name`}
                      value={sup.name}
                      maxLength={40}
                      onChange={(e) => change({ name: e.target.value })}
                      className={`${input} min-h-10`}
                    />
                    <p className="mt-0.5 text-xs text-stone-500">
                      {countWord(sup.count, sup.unit)}
                      {sup.unit_note ? ` of ${sup.unit_note}` : ""}
                      {sup.lasts_days
                        ? ` · one lasts about ${sup.lasts_days >= 28 ? `${Math.round(sup.lasts_days / 30)} month` : `${sup.lasts_days} days`}`
                        : ""}
                    </p>
                  </div>
                  <Stepper
                    value={sup.count}
                    label={sup.name}
                    onChange={(count) => change({ count })}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {catChores.length > 0 && (
        <Card title="Your cat chores">
          <p className="mb-2 text-sm text-stone-600">
            These chores look like cat care. Show them on the Cats tab too?
            They stay on the Chores tab, with their history. A ticked scooping,
            fountain, plates or feeder chore is used instead of a new one.
          </p>
          {catChores.map((c) => (
            <label key={c.id} className="flex items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                checked={!skipMove.includes(c.id)}
                onChange={() =>
                  setSkipMove(
                    skipMove.includes(c.id)
                      ? skipMove.filter((x) => x !== c.id)
                      : [...skipMove, c.id],
                  )
                }
                className="size-5 accent-brand-700"
              />
              {c.icon} {c.title}
            </label>
          ))}
        </Card>
      )}

      {medMissing && (
        <p className="text-center text-sm text-rose-700">
          Add the medicine's name (or switch medicine off).
        </p>
      )}
      <Button
        className="w-full"
        busy={setUp.isPending}
        disabled={medMissing}
        onClick={save}
      >
        {onlyMedicine ? "Add medicine" : "Set up cat care"}
      </Button>
      <ErrorText error={setUp.error} />
    </>
  );
}

function Toggle({
  label,
  on,
  onChange,
  children,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-stone-100 py-2 last:border-0">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange(e.target.checked)}
          className="size-5 accent-brand-700"
        />
        {label}
      </label>
      {on && <div className="mt-2 pl-7">{children}</div>}
    </div>
  );
}

/** "every [3] to [4] weeks" (or a single number). */
export function Every({
  label,
  value,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  unit: string;
  onChange: (value: number, max?: number) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <span>{label}</span>
      <NumberInput
        aria-label={`${label} (from)`}
        min={1}
        max={52}
        value={value}
        onChange={(n) =>
          n !== null &&
          onChange(n, max === undefined ? undefined : Math.max(n, max))
        }
        className={small}
      />
      {max !== undefined && (
        <>
          <span>to</span>
          <NumberInput
            aria-label={`${label} (to)`}
            min={1}
            max={52}
            value={max}
            onChange={(n) => n !== null && onChange(value, n)}
            onBlur={() => max < value && onChange(value, value)}
            className={small}
          />
        </>
      )}
      <span>{unit}</span>
    </div>
  );
}

function Stepper({
  value,
  label,
  onChange,
}: {
  value: number;
  label: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`One fewer ${label}`}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex size-10 items-center justify-center rounded-full bg-stone-100"
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <span
        className="w-7 text-center text-lg font-bold"
        aria-label={`${label}: ${value}`}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`One more ${label}`}
        onClick={() => onChange(Math.min(99, value + 1))}
        className="flex size-10 items-center justify-center rounded-full bg-stone-100"
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function PetChips({
  pets,
  selected,
  onToggle,
  label,
}: {
  label?: string;
  pets: { id: string; name: string; avatar: string | null; photo_path?: string | null }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {pets.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={selected.includes(p.id)}
          aria-label={label ? `${label}: ${p.name}` : p.name}
          onClick={() => onToggle(p.id)}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full pr-3 pl-1 text-sm font-semibold ring-1 ${
            selected.includes(p.id)
              ? "bg-brand-50 text-brand-800 ring-brand-600"
              : "bg-white text-stone-600 ring-stone-200"
          }`}
        >
          <PetAvatar pet={p} size={30} /> {p.name}
        </button>
      ))}
    </div>
  );
}
