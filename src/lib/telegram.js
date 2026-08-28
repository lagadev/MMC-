export function botApi(env) {
  return `https://api.telegram.org/bot${env.BOT_TOKEN}/`;
}

export function botFileApi(env) {
  return `https://api.telegram.org/file/bot${env.BOT_TOKEN}/`;
}

/** Calls a Telegram Bot API method and returns the parsed JSON response. */
export async function tg(env, method, params = {}) {
  try {
    const res = await fetch(botApi(env) + method, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch (e) {
    return { ok: false, description: String(e) };
  }
}

export function sendMessage(env, chatId, text, extra = {}) {
  return tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

/** Parses the comma-separated ADMIN_IDS env var into a Set of numbers. */
export function adminIdSet(env) {
  return new Set(
    (env.ADMIN_IDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
  );
}

export function isAdmin(env, telegramId) {
  return adminIdSet(env).has(Number(telegramId));
}
