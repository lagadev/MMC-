# Mostakim Movie Collection — Cloudflare Workers + D1

The Mini App (`/`) is the **only** web interface — pure user-facing UI, no admin
features in HTML at all. Everything admin-related is managed entirely through the
**Telegram bot itself**, using a persistent reply keyboard as the admin panel plus
inline keyboards for lists, edit/delete, and settings.

## What's included

### User Mini App (`/`) — HTML, nothing else
Category chips, search, 16:9 cards, 24h re-click lock with a centered lock icon,
the two-step "watch 2 ads then send to inbox" flow, floating Telegram/18+ buttons,
and a periodic promo banner (env-configured image + redirect link).

### Bot-based admin panel — no web app
Send `/adminpanel` (admins only) and a **reply keyboard** appears at the bottom of
the chat — that keyboard *is* the admin panel:

```
📊 Dashboard   🎬 Movies
👥 Users       📢 Broadcast
⚙️ Settings    ❌ Close Menu
```

- **📊 Dashboard** — total users/movies/views, today's users/views, top 5 movies.
- **🎬 Movies** — paginated list (5 per page) with an inline **✏️ Edit** / **🗑 Delete**
  button per movie, plus **➕ Add Movie** and **◀️ Prev / Next ▶️** navigation. Add/Edit
  runs the same chat flow as before: thumbnail → title → category → video, with
  `/skip` (edit only) and `/cancel` support throughout.
- **👥 Users** — total count + the 15 most recent users.
- **📢 Broadcast** — send text or a photo/video with caption, confirm with
  `/confirm`; delivery is queued and processed gradually by the cron trigger.
- **⚙️ Settings** — inline submenu: edit the welcome message (photo/video + text +
  2 buttons), edit the Telegram floating-button link, edit the 18+ floating-button
  link, or view read-only app info.

Everything talks to D1 directly from inside the bot's webhook handler — there is
no `/api/admin/*` HTTP surface at all, so there's nothing web-exposed to secure
beyond the public read endpoints the Mini App itself needs.

### Cron trigger (`* * * * *`, once a minute)
Deletes videos from chats `AUTO_DELETE_MINUTES` after delivery, and sends
`BROADCAST_BATCH_SIZE` queued broadcast messages per run. Configured natively in
`wrangler.toml` — no external cron service needed.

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

## 4. Configure `wrangler.toml`
- `APP_NAME`, `BOT_USERNAME`
- `ADMIN_IDS` — comma-separated numeric Telegram IDs, e.g. `"111111,222222"`
- `LOCK_HOURS` (default `24`), `AUTO_DELETE_MINUTES` (default `60`)
- `BROADCAST_BATCH_SIZE` (default `20`)
- `MONETAG_ZONE` (default `11007747`)
- `BANNER_IMAGE_URL`, `BANNER_REDIRECT_URL` — leave `BANNER_IMAGE_URL` empty to
  disable the periodic banner entirely
- `BANNER_INTERVAL_SECONDS` (default `60`), `BANNER_DURATION_SECONDS` (default `10`)

## 5. Set secrets
```bash
wrangler secret put BOT_TOKEN
wrangler secret put WEBHOOK_SECRET
```

## 6. Deploy
```bash
wrangler deploy
```

## 7. Register the Telegram webhook
```
https://YOUR-WORKER-URL/setup-webhook?key=YOUR_WEBHOOK_SECRET
```

## 8. Try it
- Any user sends `/start` → sees the welcome message (photo/video + text + your
  custom buttons, if configured) with a single **Open App** button.
- An admin sends `/adminpanel` → the reply keyboard appears; everything from there
  is button taps and short chat replies. `/cancel` aborts any in-progress step.

## Notes
- Thumbnails are proxied live from Telegram via `/api/thumb` and cached at the edge
  (Cache API) — nothing stored in D1/R2.
- `src/lib/auth.js` validates the Mini App's `initData` (Web Crypto HMAC) for the
  handful of public endpoints that need to know which user is asking
  (`/api/videos` for lock state, `/api/send_video`).
- The bot now also receives `callback_query` updates (inline button taps) in
  addition to `message` updates — both are handled in `src/webhook.js`.
