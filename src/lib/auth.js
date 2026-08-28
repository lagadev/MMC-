async function hmacSha256(keyBytes, msgBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, msgBytes);
  return new Uint8Array(sig);
}

function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validates a Telegram Mini App `initData` string against the bot token, per
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Returns the decoded fields (with `user` parsed as an object) or null if invalid.
 */
export async function validateInitData(initData, botToken) {
  if (!initData) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');

  const pairs = [];
  for (const [k, v] of params.entries()) pairs.push(`${k}=${v}`);
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const enc = new TextEncoder();
  const secretKeyBytes = await hmacSha256(enc.encode('WebAppData'), enc.encode(botToken));
  const calcBytes = await hmacSha256(secretKeyBytes, enc.encode(dataCheckString));
  const calcHex = bytesToHex(calcBytes);

  if (calcHex !== hash) return null;

  const authDate = parseInt(params.get('auth_date') || '0', 10);
  if (authDate && Date.now() / 1000 - authDate > 86400) return null;

  const out = Object.fromEntries(params.entries());
  if (out.user) {
    try {
      out.user = JSON.parse(out.user);
    } catch (e) {
      out.user = null;
    }
  }
  return out;
}

/** Validates initData and returns the Telegram user object, or null. */
export async function requireTelegramUser(initData, botToken) {
  const data = await validateInitData(initData, botToken);
  if (!data || !data.user || !data.user.id) return null;
  return data.user;
}
