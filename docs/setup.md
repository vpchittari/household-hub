# Setup guide

One-time setup for the free accounts the app needs: **Supabase** for the database and logins, and **Cloudflare** for hosting. It takes about 30 minutes. The steps are in order; each one says where to click.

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
2. Run each file in `supabase/migrations/` **in order, oldest first**: open the file in this repo, copy all of it, paste it into a new query, and click **Run**. So far there are seventeen:
   - `20261204000001_households_members_pets.sql` (the tables and security rules)
   - `20261204000002_table_grants.sql` (lets the app reach those tables)
   - `20261205000001_tasks.sql` (chores, added in week 3)
   - `20261206000001_icons_and_avatars.sql` (chore icons, your picture, cat coats)
   - `20261207000001_kitchen.sql` (kitchen inventory)
   - `20261207000002_food_photos_storage.sql` (a private place for food photos)
   - `20261208000001_notes_and_shopping.sql` (notes, the shopping list, and a private place for note photos)
   - `20261211000001_packages_links_feedback.sql` (packages, returns and links on notes; bugs & ideas)
   - `20261212000001_cat_care.sql` (cat care: ranges like "every 3–4 weeks", medicine, supplies)
   - `20261213000001_profile_photos.sql` (photos for people and cats, in a private storage bucket)
   - `20261214000001_shopping_lists.sql` (three shopping lists: groceries, get soon, wishlist)
   - `20261215000001_cycle.sql` (cycle tracking: periods and logged days)
   - `20261216000001_meals.sql` (meal planning, who cooked, food spending)
   - `20261223000001_receipts.sql` (scanned receipts: their lines and tax, and a private bucket for the photos)
   - `20261227000001_money.sql` (the Money app: the shared store list and each person's monthly category totals)
   - `20270101000001_finance.sql` (Finance: joint checking, pay, bills, cards and their statements, the budget, savings jars)
   - `20270108000001_calendar.sql` (Calendar: events, birthdays and anniversaries, office days)
3. Each should say "Success. No rows returned". Under **Table Editor** you'll now see `households`, `members` and `pets`.

Every later week that changes the database adds a new numbered file in `supabase/migrations/`. Run each new file once, in order, the same way. (Files from week 4 on can safely be run twice; older ones stop with an "already exists" error, which means they already ran.)

## 3. Set up login

The app logs you in with your email and a password; no emails are sent. See `docs/decisions/0003-login-with-password.md`.

1. Go to **Authentication → Sign In / Providers**, then open **Email**.
2. Turn **off** **Confirm email** and click **Save**. Without custom email setup, Supabase can't deliver confirmation emails to everyone, so new accounts would get stuck waiting for one.
3. Go to **Authentication → URL Configuration**.
   - **Site URL:** leave it for now. You'll set it in step 7 once the app has a web address.
   - **Redirect URLs:** add `http://localhost:5173/**`.

**Forgot a password?** There's no reset button in the app yet; it's in the backlog. Until then, the project owner can delete that person under **Authentication → Users**. They then create their account again and rejoin with the invite code. (Their old entry stays in the member list for now.)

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

## 6. Put the app online with Cloudflare

The app is hosted as a Cloudflare **Worker** that serves static files (free). `wrangler.jsonc` in the repo tells Cloudflare what to serve.

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages**, click **Create**, then **Import a repository**, and pick this GitHub repo.
3. Settings:
   - **Project name:** `household-hub` (it must match `name` in `wrangler.jsonc`)
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
4. Add **build** variables. In the setup screen these are under **Advanced settings → Build variables**; on an existing Worker they're under **Settings → Build → Variables and secrets**.
   - `VITE_SUPABASE_URL` = the Project URL from step 4
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the publishable key from step 4
   - `NODE_VERSION` = `22`

   They must be *build* variables, not the runtime "Variables and Secrets" under **Settings**. The build step bakes them into the app; runtime variables arrive too late. If you set them in the wrong place, the app shows an "Almost there" screen listing what's missing.
5. Click **Deploy**. After a minute or two you'll get an address like `https://household-hub.<your-subdomain>.workers.dev`.

From now on, every push to `main` updates the live site. Pushes to other branches build a preview version with its own link (under **Deployments**), so you can test on your phones first.

## 7. Tell Supabase the app's address

Back in Supabase, go to **Authentication → URL Configuration**, set **Site URL** to your `https://….workers.dev` address, and save.

## 8. Get both of you in

1. **Person 1:** open the `.workers.dev` address in Safari. Tap **First time here? Create an account**, enter your email, and let the iPhone suggest a strong password (it saves it to Keychain). Then choose **Start a household**.
2. **Person 1:** go to **Settings** and copy the **Invite code**. Send it to person 2.
3. **Person 2:** open the address, create an account the same way, choose **Join with a code**, and paste the code.
4. **Both:** in Safari, tap **Share → Add to Home Screen**. Log in once more inside the Home Screen app, because it keeps its own storage, separate from Safari.
5. In **Settings**, pick your picture under **You**, and add your cats under **Cats** with their coat (tortie, calico, …).

**Optional, after both of you have joined:** in Supabase, go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Strangers who find the address could only ever see their own empty household, but this shuts the door completely.

## 9. Let Gemini sort notes and read receipts (optional)

Notes work without this: the app sorts them with its own simple rules. Gemini does a tidier job (titles, checklists, dates). It also reads receipt photos; without it, you type receipt totals in.

**About privacy:** on Gemini's free tier, Google may use what you send to improve its products, and people at Google may read it. Only a note's text is sent (no note photos or names), and receipt photos when you scan one (Gemini is told to skip card numbers, and the app drops any it returns). Cycle tracking is never sent. Either of you can turn this off on your own phone under **Settings → Gemini**.

1. **Get a key:** go to https://aistudio.google.com, sign in with a Google account, click **Get API key**, then **Create API key**. Copy it. It's free; no card needed.
2. **Add the sorting function:** in Supabase, open **Edge Functions** in the left sidebar, then **Deploy a new function → Via Editor**. Name it exactly `sort-note`. Delete the sample code, paste in all of `supabase/functions/sort-note/index.ts` from this repo, and click **Deploy**.
   Do the same for a second function named exactly `read-receipt`, pasting in `supabase/functions/read-receipt/index.ts`.
3. **Function settings:** for each function, on its **Details** page, turn **Verify JWT with legacy secret** off and save. The function checks that you're logged in itself, and this setting can wrongly refuse logins on newer projects.
4. **Add the key as a secret:** **Edge Functions → Secrets** (or **Project Settings → Edge Functions**). Add `GEMINI_API_KEY` with the key from step 1. The key stays on Supabase's servers; it's never in the app.
5. Optional: add `GEMINI_MODEL` to use a different Gemini model. The default is `gemini-flash-lite-latest`, which has the most generous free allowance. If Google retires a model name, set this to a current one from https://ai.google.dev/gemini-api/docs/models.

To check it works: write a quick note. Its card says "✨ sorting…" for a moment, and the note's page then says "sorted by Gemini ✨". For receipts: Kitchen → Just shopped → **📷 From a receipt**. If either doesn't work, look under **Edge Functions → sort-note** (or **read-receipt**) **→ Logs**.

When a function's `index.ts` changes in a later week, paste the new version into the function's **Code** tab and deploy again.

## 10. Keep the database types up to date (when tables change)

`src/lib/database.types.ts` tells TypeScript what the tables look like. It was written by hand for week 1. To regenerate it from the live database:

```bash
npx supabase login
npx supabase gen types typescript --project-id <your-project-ref> > src/lib/database.types.ts
```

`<your-project-ref>` is the `abcdefgh` part of your Project URL.

## Free-tier notes

- A Supabase project **pauses after 7 days without activity**. Using the app keeps it awake. If it pauses, click **Restore** in the dashboard; no data is lost.
- Limits that matter: 500 MB database and 1 GB file storage. Week 1 uses a few kilobytes.
- Edge functions: 500,000 calls a month free; one quick note is one call.
- Gemini's free tier allows a limited number of requests a minute and a day (Google changes the numbers). When it's busy, notes keep the app's own sorting.
