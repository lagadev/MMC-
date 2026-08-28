import { handleWebhookUpdate } from './webhook.js';
import { handleApi } from './api.js';
import { runScheduledTasks } from './scheduled.js';
import { renderIndexPage } from './pages/index.js';
import { renderAdminPage } from './pages/admin.js';
import { html } from './lib/http.js';
import { tg } from './lib/telegram.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    // Same-origin base URL, used when building Mini App button links in webhook.js
    env.MINIAPP_ORIGIN = url.origin;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        },
      });
    }

    // ---- Telegram webhook ----
    if (pathname === '/webhook' && request.method === 'POST') {
      if (env.WEBHOOK_SECRET) {
        const secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
        if (secret !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
      }
      let update;
      try {
        update = await request.json();
      } catch (e) {
        return new Response('Bad Request', { status: 400 });
      }
      ctx.waitUntil(handleWebhookUpdate(update, env));
      return new Response('OK');
    }

    // ---- one-off helper to (re)register the webhook with Telegram ----
    if (pathname === '/setup-webhook' && request.method === 'GET') {
      const key = url.searchParams.get('key');
      if (key !== env.WEBHOOK_SECRET) {
        return new Response('Forbidden — pass ?key=YOUR_WEBHOOK_SECRET', { status: 403 });
      }
      const result = await tg(env, 'setWebhook', {
        url: `${url.origin}/webhook`,
        secret_token: env.WEBHOOK_SECRET || undefined,
        allowed_updates: ['message'],
      });
      return new Response(JSON.stringify(result, null, 2), { headers: { 'Content-Type': 'application/json' } });
    }

    // ---- JSON API ----
    if (pathname.startsWith('/api/')) {
      const apiResponse = await handleApi(request, env, ctx, pathname);
      if (apiResponse) return apiResponse;
      return new Response(JSON.stringify({ ok: false, error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    }

    // ---- Mini App pages ----
    if (pathname === '/' || pathname === '/index') {
      return html(renderIndexPage(env));
    }
    if (pathname === '/admin') {
      return html(renderAdminPage(env));
    }

    return new Response('Not found', { status: 404 });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduledTasks(env));
  },
};
