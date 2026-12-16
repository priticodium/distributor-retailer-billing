# Deploying VedaSetu BizSuite on Vercel + TiDB Cloud (free, no card)

This runs the app on Vercel and its database on **TiDB Cloud Starter**, a free MySQL-compatible database. Neither needs a credit card. Allow about 30 minutes the first time.

**Good to know before you start:**
- **Non-commercial only.** Vercel's free *Hobby* plan is for non-commercial use. It's fine for a demo or trial; for a business that bills real customers, Vercel's terms require the Pro plan.
- **PHP runs through a community add-on.** Laravel runs via the `vercel-php` runtime, the same way as your vedasetu-solutions site, which Vercel itself doesn't maintain.
- **Database changes run from your PC.** When the database structure changes, you run one command from this PC (step 3), because Vercel can't run Laravel migrations.
- **Emails aren't sent yet.** Password-reset emails need SMTP settings (see the end).

---

## 1. Create the database (TiDB Cloud)

1. Sign up at <https://tidbcloud.com> (free, no card).
2. Click **Create Cluster** → **Starter**.
   - **Region:** **Singapore (ap-southeast-1)**. Mumbai isn't offered for Starter, and `vercel.json` runs the app in Singapore to match.
   - **Spending limit:** keep it at **0**. The database then stays free; if the free monthly quota ever runs out, it slows down instead of charging you.
3. When it's ready, open the cluster and click **Connect**:
   - **Connect With:** *General*.
   - Click **Generate Password** and copy it somewhere safe. It's shown only once.
   - Note the **Host**, **Port** (4000) and **User**, which looks like `xxxxxxxx.root`.
4. Open **SQL Editor** and run:
   ```sql
   CREATE DATABASE bizsuite;
   ```

## 2. Prepare the settings on your PC

In PowerShell, in the project folder:

```powershell
Copy-Item deploy\vercel\env.production.example .env.production
```
```powershell
php artisan key:generate --show
```

The second command prints a key like `base64:…`. Open `.env.production` in an editor and fill in:
- `APP_KEY`: the key you just printed;
- `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`: from step 1.3.

`.env.production` is git-ignored, so it never gets pushed.

## 3. Create the tables

```powershell
powershell -ExecutionPolicy Bypass -File deploy\vercel\migrate.ps1
```

It should end with **"Online database is up to date."** If it can't connect, re-check the host, user and password. TiDB only accepts encrypted connections, and the script uses Git for Windows' certificate list for that, so it's already set up on this PC.

## 4. Create the Vercel project

1. In Vercel, click **Add New… → Project** and import **priticodium/distributor-retailer-billing**.
2. **Framework Preset:** *Other*. Leave the build settings alone; `vercel.json` sets them.
3. Open **Environment Variables** and add the following, using the same values as `.env.production`:

   | Name | Value |
   |---|---|
   | `APP_KEY` | the `base64:…` key from step 2 |
   | `APP_URL` | `https://<your-project>.vercel.app`; fill in after the first deploy if you don't know it yet |
   | `DB_HOST` | TiDB host |
   | `DB_PORT` | `4000` |
   | `DB_DATABASE` | `bizsuite` |
   | `DB_USERNAME` | TiDB user (`xxxxxxxx.root`) |
   | `DB_PASSWORD` | TiDB password |

   Everything else (production mode, `/tmp` caches, database sessions, HTTPS cookies, the TiDB certificate path on Vercel's servers) is already in `vercel.json`.
4. Click **Deploy**.

### Which branch?
Vercel deploys your repository's **default branch (`master`)** as the live site. The tested app and these files are on **`feature/billing-reports-products`**. Before deploying, either:
- merge that branch into `master` (recommended), or
- set the project's **Settings → Git → Production Branch** to `feature/billing-reports-products`.

### Match your other site
- **PHP runtime version:** `vercel.json` uses `vercel-php@0.7.3`. If your vedasetu-solutions project's `vercel.json` uses a different `vercel-php@…` version that works for you, use the same one here.
- **Region:** `vercel.json` runs the app in Singapore (`sin1`), next to the TiDB cluster. If you ever move the database to another region, change `"regions"` to match: the app and its database should be in the same region, or every page waits on the round trip.

## 5. Check it works

1. Open `https://<your-project>.vercel.app/up`. It should show a green "Application up" page.
2. Open the site, click **Create an account**, and set up your business, including the logo.
3. If something fails, open **Vercel → your project → Logs**. Laravel's errors appear there.

---

## Updating the site

- **Normal changes:** push to the production branch; Vercel deploys automatically.
- **When a commit adds a migration** (a new file in `database/migrations`): run `deploy\vercel\migrate.ps1` **before** pushing, so the new tables or columns exist when the new code goes live.

## Sending emails (password reset)

Add these in Vercel → Settings → Environment Variables, using details from any SMTP provider (Brevo, Resend, Zoho Mail and others have free plans), then redeploy:

```
MAIL_MAILER=smtp
MAIL_HOST=smtp.your-provider.com
MAIL_PORT=587
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM_ADDRESS=billing@yourdomain.com
```

For live GSTIN lookup, also add `GSTIN_API_KEY` with your Appyflow key.

## What's different from a normal server

| | On Vercel |
|---|---|
| Business logo | Stored in the database (works on every host) |
| Sessions, cache, login lockout | Stored in the database |
| Background jobs | Run immediately during the request (`QUEUE_CONNECTION=sync`) |
| Logs | Vercel → Logs |
| Backups | TiDB Starter keeps automatic backups. Export one from TiDB's console before big changes |
