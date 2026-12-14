# Cycle module

Period and cycle tracking for the household. Everyone in the household can see it. It has no tab: it lives at the bottom of Home, with a **Details ›** link to its own page.

| Screen | Path | File |
| --- | --- | --- |
| Home card (below the Household card) | (Home page) | `CycleCard.tsx` |
| Cycle page: this cycle, averages, log a day, past cycles | `/cycle` | `CycleScreen.tsx` |

Shared pieces: `DayLog.tsx` (symptom & mood chips, with your own words via **＋ Add**), and the bottom sheet from `src/ui/Sheet.tsx`.

**Home card.** Small round icon buttons: 🩸 period started, 🥚 ovulation, ❤️ sex, 🤕 symptoms. **Tap** logs today; **hold** (half a second) picks another day. A bubble shows the chance of ovulation today (low / medium / high). During a period the buttons are symptoms instead (cramps, back ache, leg ache, headache, tired, ＋ for the rest). When the period is late, the card turns slightly red.

**Phases change the card's look and its "Today" tip** (`src/core/cycle/phases.ts`):

| Phase | Look | Tip is about |
| --- | --- | --- |
| Menstrual | night, moon, cozy 🌙 | rest, warmth, iron |
| Follicular | spring, fresh 🌱 | planning, protein, fermented foods |
| Ovulation | bright, sunny ☀️ | energy, fiber, omega-3 |
| Luteal | flirty pink 💗 | slowing down, magnesium, complex carbs |

Each phase lists `nutrients` (like `iron`). Later, kitchen food tags will use these to suggest food you actually have.

**Cycle page.** The days of this cycle as a strip (period, higher-risk days, likely ovulation, today, ❤️ dots), three averages, a day log with arrows to move between days, and past cycles as bars. Tap a past cycle to change its dates, mark its start as an estimate, or delete it.

**How predictions work:** see `src/core/cycle/predict.ts`. In short: the average of the last 6 counted cycles, newer ones weighing more, so it follows changes; cycles touching an estimated start, or longer than 45 days (a missed log), aren't counted. Ovulation is ~14 days before the next period (or the household's own number once ovulations are logged), unless one is logged this cycle. A period with no end date lasts the usual length.

**Privacy:** cycle data stays in the household's database. It is never sent to Gemini or anywhere else.
