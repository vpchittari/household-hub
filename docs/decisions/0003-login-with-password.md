# 0003: Log in with email and password

**Date:** 2026-12-04 · **Status:** accepted (replaces 0002)

## Decision

Accounts use an email address and a password. Supabase's **Confirm email** setting is off, so no email is ever needed to log in.

## Why

- The emailed-code plan (0002) needs edited email templates, and Supabase only allows editing them once a custom email sender (SMTP) is connected. A Gmail app password couldn't be created for that, so there was no free sender to use.
- An emailed link logs in Safari, not the app on the iPhone Home Screen, so a link alone doesn't work.
- A password typed in the app works in Safari and in the Home Screen app. iPhone Keychain suggests a strong password and fills it in, so there's nothing to remember.

## Trade-offs

- No in-app password reset yet (backlog). Until then, see "Forgot a password?" in `docs/setup.md`.
- Phone-number login is still in the backlog. It needs a paid SMS provider.
