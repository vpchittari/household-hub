# Setup guide

One-time setup for the free accounts the app needs: **Supabase** for the database and logins, and **Cloudflare Pages** for hosting. It takes about 30 minutes. The steps are in order; each one says where to click.

> Screens in these dashboards get renamed now and then. If a label doesn't match exactly, look for the closest match. The setting itself is always the same.

---

## 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) (GitHub login is easiest).
2. Click **New project**.
   - **Name:** `household-hub`
   - **Database password:** generate one and save it in your password manager. The app never uses it; you would only need it for direct database tools.
   - **Region:** East US (closest to Philadelphia).
3. Wait about 2 minutes for the project to start.

## 2. Create the tables

1. In the left sidebar, open **SQL Editor**, then click **New query**.
2. Open `supabase/migrations/20261204000001_households_members_pets.sql` from this repo, copy all of it, paste it in, and click **Run**.
3. You should see "Success. No rows returned". Under **Table Editor** you'll now see `households`, `members` and `pets`.

Every later week that changes the database adds a new numbered file in `supabase/migrations/`. Run each new file once, in order, the same way.

## 3. Set up login emails

The app logs you in with a code sent by email. The code is needed because an app added to the iPhone Home Screen can't receive a login from a link opened in Safari. See `docs/decisions/0002-login-with-email-code.md`.

Supabase's default emails contain only a link, and it won't let you edit them until you connect your own email sender (SMTP). A Gmail account works and is free.

**3a. Connect Gmail as the sender (about 5 minutes)**

1. Turn on 2-Step Verification for the Gmail account if it isn't already on: [myaccount.google.com](https://myaccount.google.com), then **Security**.
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), create an app password named `Household Hub`, and copy the 16-character password. Google shows it only once.
3. In Supabase, go to **Authentication → Emails**, click **Set up SMTP**, and turn on custom SMTP:

   | Field | Value |
   | --- | --- |
   | Sender email | your Gmail address |
   | Sender name | `Household Hub` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | your Gmail address |
   | Password | the app password, without spaces |

4. Click **Save**. Login emails now come from your Gmail address, and the templates become editable.

**3b. Put the code in the emails**

1. Go to **Authentication → Emails → Templates**, then choose **Magic Link**. Do steps 2–3 for this template, then repeat them for **Confirm signup**: someone logging in for the very first time may get that one instead.
2. Switch the body to **Source** and replace it with:

   ```html
   <h2>Your Household Hub code</h2>
   <p>Type this code in the app:</p>
   <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px">{{ .Token }}</p>
   <p>Or, if you're using the app in Safari, <a href="{{ .ConfirmationURL }}">tap here to log in</a>.</p>
   ```

3. Change the subject to `Your Household Hub code` and click **Save changes**.

**3c. Allowed web addresses**

1. Go to **Authentication → URL Configuration**.
   - **Site URL:** leave it for now. You'll set it in step 7 once the app has a web address.
   - **Redirect URLs:** add `http://localhost:5173/**`.

Supabase also limits how many login emails go out per hour (**Authentication → Rate Limits**). The default is plenty for two people.

## 4. Copy the two keys

1. Click **Connect** at the top of the dashboard, or go to **Project Settings → API Keys**.
2. Copy the **Project URL**, which looks like `https://abcdefgh.supabase.co`.
3. Copy the **Publishable key**, which starts with `sb_publishable_`. Older projects call this the `anon` `public` key.

Never copy the **secret** or **service_role** key into the app. It bypasses all security rules.

## 5. Run the app on your computer (optional but recommended)

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
cp .env.example .env.local      # then paste the two values from step 4 into .env.local
npm run dev                     # opens http://localhost:5173
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs all tests, including the database security tests |
| `npm run typecheck` | Checks the TypeScript without building |
| `npm run build` | Builds the production site into `dist/` |

## 6. Put the app online with Cloudflare Pages

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages**, click **Create**, then **Pages**, then **Connect to Git**, and pick this GitHub repo.
3. Build settings:
   - **Framework preset:** React (Vite). If that's not offered, choose None.
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Under **Environment variables**, add three:
   - `VITE_SUPABASE_URL` = the Project URL from step 4
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the publishable key from step 4
   - `NODE_VERSION` = `22`
5. Click **Save and Deploy**. After a minute or two you'll get an address like `https://household-hub-xyz.pages.dev`.

From now on, every push to `main` updates the live site. Every other branch gets its own preview address to test on your phones first.

## 7. Tell Supabase the app's address

Back in Supabase, go to **Authentication → URL Configuration**:

- **Site URL:** your `https://….pages.dev` address.
- **Redirect URLs:** add `https://….pages.dev/**` and `https://*.household-hub-xyz.pages.dev/**` (use your project's name), so branch previews work too. Keep `http://localhost:5173/**`.

## 8. Get both of you in

1. **Person 1:** open the `.pages.dev` address in Safari. Enter your email, type the code from the email, then choose **Start a household**.
2. **Person 1:** go to **Settings** and copy the **Invite code**. Send it to person 2.
3. **Person 2:** open the address, log in the same way, choose **Join with a code**, and paste the code.
4. **Both:** in Safari, tap **Share → Add to Home Screen**. Log in once more inside the Home Screen app, because it keeps its own storage, separate from Safari.
5. Add your two cats in **Settings → Pets**.

**Optional, after both of you have joined:** in Supabase, go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Strangers who find the address could only ever see their own empty household, but this shuts the door completely.

## 9. Keep the database types up to date (when tables change)

`src/lib/database.types.ts` tells TypeScript what the tables look like. It was written by hand for week 1. To regenerate it from the live database:

```bash
npx supabase login
npx supabase gen types typescript --project-id <your-project-ref> > src/lib/database.types.ts
```

`<your-project-ref>` is the `abcdefgh` part of your Project URL.

## Free-tier notes

- A Supabase project **pauses after 7 days without activity**. Using the app keeps it awake. If it pauses, click **Restore** in the dashboard; no data is lost.
- Limits that matter: 500 MB database and 1 GB file storage. Week 1 uses a few kilobytes.
