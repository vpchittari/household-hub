# 0002: Log in with an emailed code (not only a magic link)

**Date:** 2026-12-04 · **Status:** superseded by 0003 the same day

## Decision

Login sends one email containing both a 6-digit code and a magic link. The app asks you to type the code.

## Why

On iPhone, a web app added to the Home Screen has its **own storage, separate from Safari**. A magic link opens in Safari, so it would log you into Safari and leave the Home Screen app logged out. Typing the code logs in whichever window you're in. The link is kept for convenience when using the app in Safari.

## Alternatives

- **Phone number + SMS code:** preferred UX, but Supabase needs a paid SMS provider (such as Twilio) to send texts. It's in the backlog.
- **Password:** works, but it's one more thing to remember and reset.
