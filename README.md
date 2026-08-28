# Mostakim Movie Collection — Cloudflare Workers + D1

Full rebuild of the Telegram Mini App on Cloudflare Workers (serverless JS) with
D1 (SQLite) as the database. Single Worker serves the bot webhook, the JSON API,
and both Mini App pages (`/` and `/admin`) — no PHP, no traditional cron, no
separate hosting for frontend vs backend.

## What's included
- **Bot**: `/start` (editable welcome photo/video + text + buttons), `/adminpanel`,
  `/cancel`, add/edit-movie chat flow (thumbnail → title → category → video),
  welcome-message editor flow, broadcast flow.
- **Mini App** (`/`): category chips, search, 16:9 cards, 24h re-click lock with a
  centered lock icon, the two-step "watch 2 ads then send to inbox" flow, floating
  Telegram/18+ buttons, and a periodic promo **banner** (env-configured image +
  redirect link, shown every `BANNER_INTERVAL_SECONDS` for `BANNER_DURATION_SECONDS`).
- **Admin panel** (`/admin`): brand-new design with a persistent **bottom menu bar**
  (Dashboard / Movies / Users / Broadcast / Settings) instead of the old modal-based
  layout — each tab is its own full page.
- **Cron trigger** (`* * * * *`, once a minute): deletes videos from chats
  `AUTO_DELETE_MINUTES` after delivery, and sends `BROADCAST_BATCH_SIZE` queued
  broadcast messages per run.

## 1. Prerequisites
```bash
npm install -g wrangler
wrangler login
```

## 2. Create the D1 database
```bash
cd mmc-workers
npm install
wrangler d1 create mmc_db
```
Copy the `database_id` it prints into `wrangler.toml` under `[[d1_databases]]`.

## 3. Run the schema migration
```bash
npm run db:migrate:remote
```
(Use `db:migrate:local` first if you want to test with `wrangler dev` locally.)

## 4. Configure `wrangler.toml`
Edit the `[vars]` block:
- `APP_NAME`, `BOT_USERNAME`
- `ADMIN_IDS` — comma-separated numeric Telegram IDs, e.g. `"111111,222222"`
- `LOCK_HOURS` (default `24`), `AUTO_DELETE_MINUTES` (default `60`)
- `BROADCAST_BATCH_SIZE` (default `20`)
- `MONETAG_ZONE` (default `11007747`)
- `BANNER_IMAGE_URL`, `BANNER_REDIRECT_URL` — the periodic banner's image and
  click-through link. Leave `BANNER_IMAGE_URL` empty to disable the banner entirely.
- `BANNER_INTERVAL_SECONDS` (default `60`), `BANNER_DURATION_SECONDS` (default `10`)

## 5. Set secrets (never put these in wrangler.toml)
```bash
wrangler secret put BOT_TOKEN
wrangler secret put WEBHOOK_SECRET   # any long random string — verifies webhook calls really come from Telegram
```

## 6. Deploy
```bash
wrangler deploy
```
Note the `*.workers.dev` URL it prints (or your custom domain, if you've mapped one).

## 7. Register the Telegram webhook
Visit once in a browser:
```
https://YOUR-WORKER-URL/setup-webhook?key=YOUR_WEBHOOK_SECRET
```
You should see `"ok": true`. This also tells Telegram to send the
`X-Telegram-Bot-Api-Secret-Token` header on every update, which the Worker verifies.

## 8. Try it
- Send `/start` → tap **Open App** (admins also see **Open Admin Panel**).
- Admin panel → **Movies** tab → **Add Movie** → chat flow: thumbnail → title →
  category → video. `/cancel` aborts anytime.
- Admin panel → **Settings** tab → **Edit Welcome Message** → chat flow: photo/video
  → text → button 1 → button 2. `/skip` keeps the current value, `/remove` clears it.
- Admin panel → **Broadcast** tab → **New Broadcast** → send content in chat →
  `/confirm`. It sends gradually via the cron trigger; watch progress in the same tab.
- In the user app, tap a movie → Ad 1/2 → Ad 2/2 → "দুটি বিজ্ঞাপন দেখা সম্পন্ন হয়েছে!"
  → **ইনবক্সে পাঠান** delivers it, locks it for 24h, and schedules 1h auto-delete.

## No traditional cron needed
Cloudflare's native **Cron Triggers** (`[triggers] crons` in `wrangler.toml`) replace
the old PHP cron scripts entirely — nothing to configure on a hosting panel. The
trigger is already deployed as part of `wrangler deploy`; you can watch it run live
with `wrangler tail`.

## Categories
Same as before: free-text `category` per movie, chip row on the home screen built
from `/api/categories`, and the admin bot flow prompts for a category (shows
existing ones, or type a new name to create it) right after the title step.

## Notes
- Thumbnails are proxied live from Telegram via `/api/thumb` and cached at the edge
  using the Cache API (`caches.default`) — nothing is stored in D1 or R2.
- `src/lib/auth.js` implements Telegram's official Mini App `initData` HMAC
  validation using the Workers-native Web Crypto API (no Node crypto needed).
- Since the Worker serves the bot, the API, and the Mini App from the same origin,
  there's no CORS/subfolder configuration to get right — unlike the old PHP setup,
  the "Mini App URL" is always just your Worker's own domain.
