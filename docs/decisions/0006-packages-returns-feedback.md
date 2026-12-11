# 0006: Packages and returns are notes; links come from the note; bugs & ideas live in the app

**Date:** 2026-12-11 · **Status:** accepted

## Decisions

1. **Packages and returns are two more kinds of note**, not separate features. They get search, banners, snooze, photos and sharing for free. Two new columns cover what's different: `url` (any link) and `place` (a return's drop-off, a package's store or carrier).
2. **A package's banner day is its delivery day.** Packages without a day are listed together in one "On the way" banner, so a week-long shipment doesn't nag every day. Delivery days come first among the banners.
3. **No automatic tracking lookups.** Carriers' tracking APIs need business accounts and keys; the app builds the carrier's public tracking page from the number instead, and the delivery day is set by hand (or read from "arriving Thursday").
4. **Links only come from what you typed.** The phone finds them (and turns tracking numbers into tracking pages); Gemini's answer can't add or change one. Only http(s) links are allowed, checked in the app and in the database, so a link can't run code when tapped.
5. **Packages are shared by default** (whoever's home brings it in), **unless the note sounds like a present.** Returns are private by default.
6. **Bugs & ideas are kept in the app's own database**, shared by the household, with a "Copy list" button to hand them over (for example, into a Claude session). No GitHub account or third-party service needed. A bug saves where it happened, the app version and the iOS version, nothing more.
