# 0005: Notes: one quick box, sorted by rules then Gemini, privacy by kind

**Date:** 2026-12-08 · **Status:** accepted

## Decisions

1. **One box for everything.** No forms or folders to choose from while the thought is fresh. The app works out the kind (reminder, to-do, to buy, gift, money, packing, thought), dates, person, checklist and shopping items.
2. **Rules first, Gemini second.** Simple rules on the phone sort the note before it's saved, so it's useful immediately and works offline or with Gemini turned off. Gemini (free tier) then improves it in the background. Its answer is checked field by field (`normalizeSort`) and only replaces a note still marked `pending`, so it never overwrites your edits.
3. **The Gemini key lives on the server.** The app calls a Supabase edge function (`sort-note`), which checks you're logged in and holds `GEMINI_API_KEY` as a secret. The key is never in the app. The model is a setting (`GEMINI_MODEL`), since Google renames models often.
4. **Gemini's free tier may use what you send to improve Google's products, and people at Google may read it.** So it's a per-phone switch (Settings → Gemini, since week 11 also used for receipts), and only the note's text is sent (no photo, name or household). Turning it off leaves the rules doing the sorting.
5. **Who sees a note is automatic by kind:** to buy and home to-dos are for everyone; the rest are just you. Gift ideas are always private, enforced in the app, and private notes never add to the shared shopping list.
6. **Privacy is enforced in the database, not just the screen.** Row-level security hides other people's private notes and their photos. Nobody can make someone else's shared note private, and the author can't be changed.
7. **Reminders are banners on Home**, from a banner day until done, with snooze. No push notifications yet.
8. **The shopping list starts here** (one shared list). Later the kitchen's "low" and "out" items can feed it.
