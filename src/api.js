import { tg, botFileApi, isAdmin } from './lib/telegram.js';
import { requireTelegramUser } from './lib/auth.js';
import { json, readJson } from './lib/http.js';

/** Routes an /api/* request. Returns a Response, or null if no route matched. */
export async function handleApi(request, env, ctx, pathname) {
  const url = new URL(request.url);
  const method = request.method;

  if (pathname === '/api/videos' && method === 'GET') return apiVideos(request, env, url);
  if (pathname === '/api/thumb' && method === 'GET') return apiThumb(request, env, ctx, url);
  if (pathname === '/api/categories' && method === 'GET') return apiCategories(env);
  if (pathname === '/api/settings' && method === 'GET') return apiSettings(env);
  if (pathname === '/api/banner' && method === 'GET') return apiBanner(env);
  if (pathname === '/api/send_video' && method === 'POST') return apiSendVideo(request, env);

  if (pathname === '/api/admin/list' && method === 'GET') return apiAdminList(request, env, url);
  if (pathname === '/api/admin/delete' && method === 'POST') return apiAdminDelete(request, env);
  if (pathname === '/api/admin/edit' && method === 'POST') return apiAdminEdit(request, env);
  if (pathname === '/api/admin/users' && method === 'GET') return apiAdminUsers(request, env, url);
  if (pathname === '/api/admin/links' && method === 'POST') return apiAdminUpdateLinks(request, env);
  if (pathname === '/api/admin/broadcasts' && method === 'GET') return apiAdminBroadcasts(request, env, url);

  return null;
}

// =====================================================================
// Public endpoints
// =====================================================================

async function apiVideos(request, env, url) {
  const q = (url.searchParams.get('q') || '').trim();
  const category = (url.searchParams.get('category') || '').trim();
  const initData = url.searchParams.get('initData') || '';

  const where = [];
  const params = [];
  if (q) {
    where.push('title LIKE ?');
    params.push(`%${q}%`);
  }
  if (category && category.toLowerCase() !== 'all') {
    where.push('category = ?');
    params.push(category);
  }

  let sql = 'SELECT id, title, category, views, created_at FROM videos';
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY created_at DESC LIMIT 100';

  const stmt = params.length ? env.DB.prepare(sql).bind(...params) : env.DB.prepare(sql);
  const { results } = await stmt.all();

  const videos = results.map((r) => ({ ...r, thumb: `/api/thumb?id=${r.id}`, locked: false, locked_until: null }));

  if (initData) {
    const user = await requireTelegramUser(initData, env.BOT_TOKEN);
    if (user) {
      const locks = await env.DB.prepare(
        "SELECT video_id, locked_until FROM video_locks WHERE telegram_id = ? AND locked_until > datetime('now')"
      ).bind(user.id).all();
      const lockMap = new Map(locks.results.map((l) => [l.video_id, l.locked_until]));
      for (const v of videos) {
        if (lockMap.has(v.id)) {
          v.locked = true;
          v.locked_until = lockMap.get(v.id);
        }
      }
    }
  }

  return json({ ok: true, videos });
}

async function apiThumb(request, env, ctx, url) {
  const id = parseInt(url.searchParams.get('id') || '0', 10);
  if (!id) return new Response('Not found', { status: 404 });

  const cache = caches.default;
  const cacheKey = new Request(url.toString(), request);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const row = await env.DB.prepare('SELECT thumbnail_file_id FROM videos WHERE id = ?').bind(id).first();
  if (!row) return new Response('Not found', { status: 404 });

  const fileInfo = await tg(env, 'getFile', { file_id: row.thumbnail_file_id });
  if (!fileInfo.ok) return new Response('Bad gateway', { status: 502 });

  const fileRes = await fetch(botFileApi(env) + fileInfo.result.file_path);
  if (!fileRes.ok) return new Response('Bad gateway', { status: 502 });

  const response = new Response(fileRes.body, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=604800' },
  });
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

async function apiCategories(env) {
  const { results } = await env.DB.prepare('SELECT DISTINCT category FROM videos ORDER BY category').all();
  return json({ ok: true, categories: results.map((r) => r.category) });
}

async function apiSettings(env) {
  const row = (await env.DB.prepare('SELECT telegram_link, plus18_link FROM app_settings WHERE id = 1').first()) || {};
  return json({ ok: true, telegram_link: row.telegram_link || null, plus18_link: row.plus18_link || null });
}

/** Periodic in-app promo banner — purely env-configured, no DB/admin editing. */
async function apiBanner(env) {
  return json({
    ok: true,
    image_url: env.BANNER_IMAGE_URL || null,
    redirect_url: env.BANNER_REDIRECT_URL || null,
    interval_seconds: parseInt(env.BANNER_INTERVAL_SECONDS || '60', 10),
    duration_seconds: parseInt(env.BANNER_DURATION_SECONDS || '10', 10),
  });
}

async function apiSendVideo(request, env) {
  const body = await readJson(request);
  const user = await requireTelegramUser(body.initData || '', env.BOT_TOKEN);
  if (!user) return json({ ok: false, error: 'Invalid Telegram session.' }, 401);

  const videoId = parseInt(body.video_id || 0, 10);
  const video = await env.DB.prepare('SELECT * FROM videos WHERE id = ?').bind(videoId).first();
  if (!video) return json({ ok: false, error: 'Video not found.' }, 404);

  const lock = await env.DB.prepare('SELECT locked_until FROM video_locks WHERE telegram_id = ? AND video_id = ?')
    .bind(user.id, videoId).first();

  if (lock && new Date(lock.locked_until + 'Z').getTime() > Date.now()) {
    const remainingMs = new Date(lock.locked_until + 'Z').getTime() - Date.now();
    return json({
      ok: false,
      locked: true,
      locked_until: lock.locked_until,
      error: `This video is locked. Try again in ${formatRemaining(remainingMs)}.`,
    }, 423);
  }

  const lockHours = parseInt(env.LOCK_HOURS || '24', 10);
  const autoDeleteMinutes = parseInt(env.AUTO_DELETE_MINUTES || '0', 10);

  let caption = `🎬 <b>${video.title}</b>\n\nSent from ${env.APP_NAME}\n\n`;
  if (autoDeleteMinutes > 0) {
    caption += '⏰ এক ঘণ্টা পর অটোমেটিক ভিডিওটি ডিলিট হয়ে যাবে, তাই বন্ধুত্বের সাথে শেয়ার করে রাখুন অথবা ডাউনলোড করুন।';
  }

  const result = await tg(env, 'sendVideo', {
    chat_id: user.id,
    video: video.video_file_id,
    caption,
    parse_mode: 'HTML',
  });

  if (!result.ok) {
    return json({ ok: false, error: 'Could not deliver the video. Please open a chat with the bot first.' }, 502);
  }

  await env.DB.prepare('UPDATE videos SET views = views + 1 WHERE id = ?').bind(videoId).run();
  await env.DB.prepare('INSERT INTO clicks (video_id, telegram_id) VALUES (?, ?)').bind(videoId, user.id).run();

  await env.DB.prepare(
    `INSERT INTO video_locks (telegram_id, video_id, locked_until) VALUES (?, ?, datetime('now', ?))
     ON CONFLICT(telegram_id, video_id) DO UPDATE SET locked_until = excluded.locked_until`
  ).bind(user.id, videoId, `+${lockHours} hours`).run();

  if (autoDeleteMinutes > 0 && result.result && result.result.message_id) {
    await env.DB.prepare(
      `INSERT INTO sent_messages (chat_id, message_id, video_id, delete_at) VALUES (?, ?, ?, datetime('now', ?))`
    ).bind(user.id, result.result.message_id, videoId, `+${autoDeleteMinutes} minutes`).run();
  }

  const lockedUntilRow = await env.DB.prepare('SELECT locked_until FROM video_locks WHERE telegram_id = ? AND video_id = ?')
    .bind(user.id, videoId).first();

  return json({ ok: true, locked_until: lockedUntilRow ? lockedUntilRow.locked_until : null });
}

function formatRemaining(ms) {
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

// =====================================================================
// Admin endpoints (all require a valid initData for a configured admin)
// =====================================================================

async function requireAdmin(request, env, url) {
  const initData = url ? (url.searchParams.get('initData') || '') : '';
  const user = await requireTelegramUser(initData, env.BOT_TOKEN);
  if (!user || !isAdmin(env, user.id)) return null;
  return user;
}

async function requireAdminFromBody(env, body) {
  const user = await requireTelegramUser(body.initData || '', env.BOT_TOKEN);
  if (!user || !isAdmin(env, user.id)) return null;
  return user;
}

async function apiAdminList(request, env, url) {
  const admin = await requireAdmin(request, env, url);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const { results: videos } = await env.DB.prepare(
    'SELECT id, title, category, views, created_at FROM videos ORDER BY created_at DESC'
  ).all();
  for (const v of videos) v.thumb = `/api/thumb?id=${v.id}`;

  const totalUsers = (await env.DB.prepare('SELECT COUNT(*) AS c FROM users').first()).c;
  const todayUsers = (await env.DB.prepare("SELECT COUNT(*) AS c FROM users WHERE date(created_at) = date('now')").first()).c;
  const todayViews = (await env.DB.prepare("SELECT COUNT(*) AS c FROM clicks WHERE date(created_at) = date('now')").first()).c;
  const totalViews = videos.reduce((sum, v) => sum + v.views, 0);

  return json({
    ok: true,
    bot_username: env.BOT_USERNAME,
    stats: { total_users: totalUsers, total_videos: videos.length, total_views: totalViews, today_users: todayUsers, today_views: todayViews },
    videos,
  });
}

async function apiAdminDelete(request, env) {
  const body = await readJson(request);
  const admin = await requireAdminFromBody(env, body);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const id = parseInt(body.id || 0, 10);
  await env.DB.prepare('DELETE FROM videos WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

async function apiAdminEdit(request, env) {
  const body = await readJson(request);
  const admin = await requireAdminFromBody(env, body);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const id = parseInt(body.id || 0, 10);
  const title = (body.title || '').trim();
  const category = (body.category || '').trim();

  if (!id || !title || title.length > 255) return json({ ok: false, error: 'Invalid title.' }, 422);
  if (!category || category.length > 100) return json({ ok: false, error: 'Invalid category.' }, 422);

  await env.DB.prepare('UPDATE videos SET title = ?, category = ? WHERE id = ?').bind(title, category, id).run();
  return json({ ok: true });
}

async function apiAdminUsers(request, env, url) {
  const admin = await requireAdmin(request, env, url);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const { results } = await env.DB.prepare(
    'SELECT telegram_id, username, first_name, created_at FROM users ORDER BY created_at DESC LIMIT 100'
  ).all();
  return json({ ok: true, users: results });
}

async function apiAdminUpdateLinks(request, env) {
  const body = await readJson(request);
  const admin = await requireAdminFromBody(env, body);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const telegramLink = (body.telegram_link || '').trim();
  const plus18Link = (body.plus18_link || '').trim();

  for (const link of [telegramLink, plus18Link]) {
    if (link && !/^https?:\/\//i.test(link)) return json({ ok: false, error: 'Links must start with http:// or https://' }, 422);
  }

  await env.DB.prepare(
    `INSERT INTO app_settings (id, telegram_link, plus18_link) VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET telegram_link = excluded.telegram_link, plus18_link = excluded.plus18_link`
  ).bind(telegramLink || null, plus18Link || null).run();

  return json({ ok: true });
}

async function apiAdminBroadcasts(request, env, url) {
  const admin = await requireAdmin(request, env, url);
  if (!admin) return json({ ok: false, error: 'Not authorized.' }, 403);

  const { results } = await env.DB.prepare(
    'SELECT id, text, media_type, total_users, sent_count, failed_count, status, created_at FROM broadcasts ORDER BY id DESC LIMIT 20'
  ).all();
  return json({ ok: true, broadcasts: results });
}
