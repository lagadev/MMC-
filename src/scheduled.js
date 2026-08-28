import { tg } from './lib/telegram.js';

export async function runScheduledTasks(env) {
  await Promise.all([processAutoDelete(env), processBroadcastBatch(env)]);
}

async function processAutoDelete(env) {
  const minutes = parseInt(env.AUTO_DELETE_MINUTES || '0', 10);
  if (!minutes) return;

  const due = await env.DB.prepare(
    "SELECT id, chat_id, message_id FROM sent_messages WHERE deleted = 0 AND delete_at <= datetime('now') LIMIT 200"
  ).all();

  for (const row of due.results) {
    const result = await tg(env, 'deleteMessage', { chat_id: row.chat_id, message_id: row.message_id });
    await env.DB.prepare('UPDATE sent_messages SET deleted = 1 WHERE id = ?').bind(row.id).run();
    if (!result.ok) {
      // message already gone / bot blocked — nothing more to do, it's marked handled above
    }
  }
}

async function processBroadcastBatch(env) {
  const batchSize = parseInt(env.BROADCAST_BATCH_SIZE || '20', 10);

  const broadcast = await env.DB.prepare(
    `SELECT b.* FROM broadcasts b
     WHERE b.status != 'done'
       AND EXISTS (SELECT 1 FROM broadcast_recipients r WHERE r.broadcast_id = b.id AND r.status = 'pending')
     ORDER BY b.id ASC LIMIT 1`
  ).first();

  if (!broadcast) return;

  await env.DB.prepare("UPDATE broadcasts SET status = 'running' WHERE id = ? AND status = 'pending'")
    .bind(broadcast.id).run();

  const batch = await env.DB.prepare(
    "SELECT * FROM broadcast_recipients WHERE broadcast_id = ? AND status = 'pending' LIMIT ?"
  ).bind(broadcast.id, batchSize).all();

  let sent = 0;
  let failed = 0;

  for (const recipient of batch.results) {
    const params = { chat_id: recipient.telegram_id };
    let method = 'sendMessage';

    if (broadcast.media_type === 'photo' && broadcast.media_file_id) {
      method = 'sendPhoto';
      params.photo = broadcast.media_file_id;
      if (broadcast.text) {
        params.caption = broadcast.text;
        params.parse_mode = 'HTML';
      }
    } else if (broadcast.media_type === 'video' && broadcast.media_file_id) {
      method = 'sendVideo';
      params.video = broadcast.media_file_id;
      if (broadcast.text) {
        params.caption = broadcast.text;
        params.parse_mode = 'HTML';
      }
    } else {
      params.text = broadcast.text || '';
      params.parse_mode = 'HTML';
    }

    const result = await tg(env, method, params);
    const status = result.ok ? 'sent' : 'failed';
    status === 'sent' ? sent++ : failed++;

    await env.DB.prepare('UPDATE broadcast_recipients SET status = ? WHERE id = ?').bind(status, recipient.id).run();
  }

  await env.DB.prepare('UPDATE broadcasts SET sent_count = sent_count + ?, failed_count = failed_count + ? WHERE id = ?')
    .bind(sent, failed, broadcast.id).run();

  const { remaining } = await env.DB.prepare(
    "SELECT COUNT(*) AS remaining FROM broadcast_recipients WHERE broadcast_id = ? AND status = 'pending'"
  ).bind(broadcast.id).first();

  if (remaining === 0) {
    await env.DB.prepare("UPDATE broadcasts SET status = 'done' WHERE id = ?").bind(broadcast.id).run();
  }
}
