# core/calendar

The Calendar tab's logic (`src/modules/calendar` is the screens).

| File | What it does |
| --- | --- |
| `calendar.ts` | No React, no network, tested (`calendar.test.ts`). `itemsBetween` puts together everything on the calendar: events (with repeats from `occurrences`), chores and cat care due (from each task's last done; medicine isn't on the calendar, the dashboard shows it as icons), dinners, note dates (packages arriving, returns, reminders), cards and bills due (pay days aren't shown). `officeMode` says where someone is on a day (what they set, else their usual week, else home). `remindersFor` is what shows on Home. `yearsLabel`: "turns 61", "5 years". |
| `ics.ts` | `parseIcs` reads an invite file (.ics) from an email or from Apple or Google Calendar: title, day, time, length, repeats, place, note and its `uid` (so adding the same invite twice updates it). |
| `hooks.ts` | Events, office days and the usual week: load and save. |

Tables (migration `20270108000001_calendar.sql`, tests `supabase/tests/calendar.test.ts`): `calendar_events` (birthdays and anniversaries are yearly events with a `kind` and optional `year`), `office_days` and `office_usual` (each person sets only their own).

Live sync from Google or Apple Calendar (their private iCal links) would need a small server function to fetch them, since browsers can't; not built yet.
