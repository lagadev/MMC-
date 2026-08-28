import { tg, sendMessage, isAdmin } from './lib/telegram.js';

export async function handleWebhookUpdate(update, env) {
  if (!update || !update.message) return; // ignore non-message updates

  const msg = update.message;
  const chatId = msg.chat.id;
  const from = msg.from;
  const telegramId = from.id;
  const text = (msg.text || '').trim();

  await upsertUser(env, from);

  // -----------------------------------------------------------------
  // /cancel — always available
  // -----------------------------------------------------------------
  if (text === '/cancel') {
    await env.DB.prepare('DELETE FROM admin_states WHERE admin_id = ?').bind(telegramId).run();
    await sendMessage(env, chatId, 'Cancelled. Nothing was saved.');
    return;
  }

  // -----------------------------------------------------------------
  // /start [payload]
  // -----------------------------------------------------------------
  if (text.startsWith('/start')) {
    const payload = text.slice(6).trim();

    if (isAdmin(env, telegramId) && payload === 'addvideo') return startAddFlow(env, telegramId, chatId);
    if (isAdmin(env, telegramId) && payload.startsWith('editvideo_')) {
      const videoId = parseInt(payload.slice('editvideo_'.length), 10);
      return startEditFlow(env, telegramId, chatId, videoId);
    }
    if (isAdmin(env, telegramId) && payload === 'editwelcome') return startEditWelcomeFlow(env, telegramId, chatId);
    if (isAdmin(env, telegramId) && payload === 'broadcast') return startBroadcastFlow(env, telegramId, chatId);

    return sendWelcome(env, telegramId, chatId);
  }

  // -----------------------------------------------------------------
  // /adminpanel
  // -----------------------------------------------------------------
  if (text === '/adminpanel') {
    if (!isAdmin(env, telegramId)) {
      await sendMessage(env, chatId, "You're not authorized to use this command.");
      return;
    }
    await sendMessage(env, chatId, '🛠 <b>Admin Panel</b>\nManage your video library below.', {
      reply_markup: { inline_keyboard: [startButtonsRow(env, telegramId)] },
    });
    return;
  }

  if (text === '/addvideo' && isAdmin(env, telegramId)) return startAddFlow(env, telegramId, chatId);
  if (text === '/editwelcome' && isAdmin(env, telegramId)) return startEditWelcomeFlow(env, telegramId, chatId);
  if (text === '/broadcast' && isAdmin(env, telegramId)) return startBroadcastFlow(env, telegramId, chatId);

  // -----------------------------------------------------------------
  // Continue an in-progress admin conversation, if any
  // -----------------------------------------------------------------
  if (isAdmin(env, telegramId)) {
    const state = await env.DB.prepare('SELECT * FROM admin_states WHERE admin_id = ?').bind(telegramId).first();
    if (state) {
      if (['welcome_photo', 'welcome_text', 'welcome_btn1', 'welcome_btn2'].includes(state.state)) {
        return handleWelcomeEditStep(env, telegramId, chatId, msg, state);
      }
      if (['broadcast_content', 'broadcast_confirm'].includes(state.state)) {
        return handleBroadcastStep(env, telegramId, chatId, msg, state);
      }
      return handleAdminStep(env, telegramId, chatId, msg, state);
    }
  }

  await sendMessage(env, chatId, `Send /start to open ${env.APP_NAME} 🎬`);
}

// =====================================================================
// Shared helpers
// =====================================================================

async function upsertUser(env, from) {
  await env.DB.prepare(
    `INSERT INTO users (telegram_id, username, first_name) VALUES (?, ?, ?)
     ON CONFLICT(telegram_id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name`
  )
    .bind(from.id, from.username || null, from.first_name || null)
    .run();
}

/** "Open App" for everyone, "Open Admin Panel" additionally for admins. Uses the request origin as the Mini App base URL. */
function startButtonsRow(env, telegramId) {
  const row = [{ text: 'Open App', web_app: { url: `${env.MINIAPP_ORIGIN}/` } }];
  if (isAdmin(env, telegramId)) {
    row.push({ text: 'Open Admin Panel', web_app: { url: `${env.MINIAPP_ORIGIN}/admin` } });
  }
  return row;
}

async function categoryHint(env) {
  const rows = await env.DB.prepare('SELECT DISTINCT category FROM videos ORDER BY category').all();
  const cats = rows.results.map((r) => r.category);
  if (!cats.length) return 'No categories yet — type any name to create the first one (e.g. Movies, Drama).';
  return `Existing categories: ${cats.join(', ')}. Type one of these, or a new name to create it.`;
}

// =====================================================================
// Add / Edit video flow (thumbnail -> title -> category -> video)
// =====================================================================

async function startAddFlow(env, adminId, chatId) {
  await env.DB.prepare(
    `INSERT INTO admin_states (admin_id, state, edit_video_id, temp_thumbnail, temp_title, temp_category)
     VALUES (?, 'add_thumbnail', NULL, NULL, NULL, NULL)
     ON CONFLICT(admin_id) DO UPDATE SET state='add_thumbnail', edit_video_id=NULL, temp_thumbnail=NULL, temp_title=NULL, temp_category=NULL`
  ).bind(adminId).run();

  await sendMessage(env, chatId, '➕ <b>Add a new video</b>\n\nStep 1/4 — send the <b>thumbnail image</b>.\n(Send /cancel anytime to stop.)');
}

async function startEditFlow(env, adminId, chatId, videoId) {
  const video = await env.DB.prepare('SELECT * FROM videos WHERE id = ?').bind(videoId).first();
  if (!video) {
    await sendMessage(env, chatId, 'That video no longer exists.');
    return;
  }

  await env.DB.prepare(
    `INSERT INTO admin_states (admin_id, state, edit_video_id, temp_thumbnail, temp_title, temp_category)
     VALUES (?, 'edit_thumbnail', ?, ?, ?, ?)
     ON CONFLICT(admin_id) DO UPDATE SET state='edit_thumbnail', edit_video_id=excluded.edit_video_id,
       temp_thumbnail=excluded.temp_thumbnail, temp_title=excluded.temp_title, temp_category=excluded.temp_category`
  ).bind(adminId, videoId, video.thumbnail_file_id, video.title, video.category).run();

  await sendMessage(env, chatId, `✏️ <b>Edit "${video.title}"</b>\n\nStep 1/4 — send a new <b>thumbnail image</b>, or /skip to keep the current one.`);
}

async function handleAdminStep(env, adminId, chatId, msg, state) {
  const text = (msg.text || '').trim();
  const step = state.state;
  const isEdit = step.startsWith('edit_');

  if (step === 'add_thumbnail' || step === 'edit_thumbnail') {
    if (step === 'edit_thumbnail' && text === '/skip') {
      await advanceState(env, adminId, 'edit_title');
      await sendMessage(env, chatId, 'Step 2/4 — send the new <b>title</b>, or /skip to keep the current one.');
      return;
    }
    if (!msg.photo || !msg.photo.length) {
      await sendMessage(env, chatId, `Please send an <b>image</b> for the thumbnail${isEdit ? ', or /skip.' : '.'}`);
      return;
    }
    const fileId = msg.photo[msg.photo.length - 1].file_id;
    await env.DB.prepare('UPDATE admin_states SET temp_thumbnail = ?, state = ? WHERE admin_id = ?')
      .bind(fileId, isEdit ? 'edit_title' : 'add_title', adminId).run();
    await sendMessage(env, chatId, `Step 2/4 — now send the video <b>title</b>${isEdit ? ', or /skip to keep the current one.' : '.'}`);
    return;
  }

  if (step === 'add_title' || step === 'edit_title') {
    if (step === 'edit_title' && text === '/skip') {
      await advanceState(env, adminId, 'edit_category');
      await sendMessage(env, chatId, `Step 3/4 — send a new <b>category</b>, or /skip to keep the current one.\n\n${await categoryHint(env)}`);
      return;
    }
    if (!text || text.length > 255) {
      await sendMessage(env, chatId, `Please send a short text title${isEdit ? ', or /skip.' : '.'}`);
      return;
    }
    await env.DB.prepare('UPDATE admin_states SET temp_title = ?, state = ? WHERE admin_id = ?')
      .bind(text, isEdit ? 'edit_category' : 'add_category', adminId).run();
    await sendMessage(env, chatId, `Step 3/4 — now send a <b>category</b>${isEdit ? ', or /skip to keep the current one' : ''}.\n\n${await categoryHint(env)}`);
    return;
  }

  if (step === 'add_category' || step === 'edit_category') {
    if (step === 'edit_category' && text === '/skip') {
      await advanceState(env, adminId, 'edit_video');
      await sendMessage(env, chatId, 'Step 4/4 — send the new <b>video file</b>, or /skip to keep the current one.');
      return;
    }
    if (!text || text.length > 100) {
      await sendMessage(env, chatId, `Please send a short category name${isEdit ? ', or /skip.' : '.'}`);
      return;
    }
    await env.DB.prepare('UPDATE admin_states SET temp_category = ?, state = ? WHERE admin_id = ?')
      .bind(text, isEdit ? 'edit_video' : 'add_video', adminId).run();
    await sendMessage(env, chatId, `Step 4/4 — now upload the <b>video file</b>${isEdit ? ', or /skip to keep the current one.' : '.'}`);
    return;
  }

  if (step === 'add_video' || step === 'edit_video') {
    if (step === 'edit_video' && text === '/skip') {
      await finishEdit(env, adminId, chatId, null);
      return;
    }
    if (!msg.video) {
      await sendMessage(env, chatId, `Please upload a <b>video file</b>${isEdit ? ', or /skip.' : '.'}`);
      return;
    }
    const videoFileId = msg.video.file_id;
    if (isEdit) {
      await finishEdit(env, adminId, chatId, videoFileId);
    } else {
      await finishAdd(env, adminId, chatId, videoFileId);
    }
  }
}

async function advanceState(env, adminId, newState) {
  await env.DB.prepare('UPDATE admin_states SET state = ? WHERE admin_id = ?').bind(newState, adminId).run();
}

async function finishAdd(env, adminId, chatId, videoFileId) {
  const fresh = await env.DB.prepare('SELECT * FROM admin_states WHERE admin_id = ?').bind(adminId).first();
  await env.DB.prepare(
    'INSERT INTO videos (title, category, thumbnail_file_id, video_file_id, created_by) VALUES (?, ?, ?, ?, ?)'
  ).bind(fresh.temp_title, fresh.temp_category, fresh.temp_thumbnail, videoFileId, adminId).run();

  await env.DB.prepare('DELETE FROM admin_states WHERE admin_id = ?').bind(adminId).run();
  await sendMessage(env, chatId, `✅ Video added: <b>${fresh.temp_title}</b> (${fresh.temp_category})`);
}

async function finishEdit(env, adminId, chatId, newVideoFileId) {
  const fresh = await env.DB.prepare('SELECT * FROM admin_states WHERE admin_id = ?').bind(adminId).first();

  if (newVideoFileId) {
    await env.DB.prepare('UPDATE videos SET title = ?, category = ?, thumbnail_file_id = ?, video_file_id = ? WHERE id = ?')
      .bind(fresh.temp_title, fresh.temp_category, fresh.temp_thumbnail, newVideoFileId, fresh.edit_video_id).run();
  } else {
    await env.DB.prepare('UPDATE videos SET title = ?, category = ?, thumbnail_file_id = ? WHERE id = ?')
      .bind(fresh.temp_title, fresh.temp_category, fresh.temp_thumbnail, fresh.edit_video_id).run();
  }

  await env.DB.prepare('DELETE FROM admin_states WHERE admin_id = ?').bind(adminId).run();
  await sendMessage(env, chatId, `✅ Video updated: <b>${fresh.temp_title}</b> (${fresh.temp_category})`);
}

// =====================================================================
// Welcome message (media + text + buttons), sent on every /start
// =====================================================================

export async function sendWelcome(env, telegramId, chatId) {
  const w = await env.DB.prepare('SELECT * FROM welcome_message WHERE id = 1').first();
  const text = (w && w.text) || `🎬 <b>Welcome to ${env.APP_NAME}</b>\n\nDiscover and enjoy the latest movies, all in one place. Tap below to start browsing.`;

  const rows = [startButtonsRow(env, telegramId)];
  const customRow = [];
  if (w && w.btn1_text && w.btn1_url) customRow.push({ text: w.btn1_text, url: w.btn1_url });
  if (w && w.btn2_text && w.btn2_url) customRow.push({ text: w.btn2_text, url: w.btn2_url });
  if (customRow.length) rows.push(customRow);

  const replyMarkup = { reply_markup: { inline_keyboard: rows } };

  if (w && w.media_file_id && w.media_type === 'photo') {
    await tg(env, 'sendPhoto', { chat_id: chatId, photo: w.media_file_id, caption: text, parse_mode: 'HTML', ...replyMarkup });
  } else if (w && w.media_file_id && w.media_type === 'video') {
    await tg(env, 'sendVideo', { chat_id: chatId, video: w.media_file_id, caption: text, parse_mode: 'HTML', ...replyMarkup });
  } else {
    await sendMessage(env, chatId, text, replyMarkup);
  }
}

async function startEditWelcomeFlow(env, adminId, chatId) {
  const w = (await env.DB.prepare('SELECT * FROM welcome_message WHERE id = 1').first()) || {};
  const data = {
    media_type: w.media_type || null,
    media_file_id: w.media_file_id || null,
    text: w.text || null,
    btn1_text: w.btn1_text || null,
    btn1_url: w.btn1_url || null,
    btn2_text: w.btn2_text || null,
    btn2_url: w.btn2_url || null,
  };

  await env.DB.prepare(
    `INSERT INTO admin_states (admin_id, state, temp_data) VALUES (?, 'welcome_photo', ?)
     ON CONFLICT(admin_id) DO UPDATE SET state='welcome_photo', temp_data=excluded.temp_data,
       edit_video_id=NULL, temp_thumbnail=NULL, temp_title=NULL, temp_category=NULL`
  ).bind(adminId, JSON.stringify(data)).run();

  await sendMessage(
    env, chatId,
    '🖼 <b>Edit Welcome Message</b>\n\nStep 1/4 — send a <b>photo or video</b> for the welcome message, or /skip to keep the current one, or /remove to remove it entirely.\n(Send /cancel anytime to stop.)'
  );
}

async function saveGenericState(env, adminId, newState, data) {
  await env.DB.prepare('UPDATE admin_states SET state = ?, temp_data = ? WHERE admin_id = ?')
    .bind(newState, JSON.stringify(data), adminId).run();
}

/** Parses "Button Text | https://url", or handles /skip and /remove. Returns false (and messages the admin) if invalid. */
async function applyButtonInput(env, text, data, textKey, urlKey, chatId) {
  if (text === '/skip') return true;
  if (text === '/remove') {
    data[textKey] = null;
    data[urlKey] = null;
    return true;
  }
  const parts = text.split('|').map((s) => s.trim());
  if (parts.length !== 2 || !parts[0] || !/^https?:\/\//i.test(parts[1])) {
    await sendMessage(env, chatId, 'Please use the format:\n<code>Button Text | https://url</code>\n\n…or /skip, or /remove.');
    return false;
  }
  data[textKey] = parts[0].slice(0, 64);
  data[urlKey] = parts[1];
  return true;
}

async function handleWelcomeEditStep(env, adminId, chatId, msg, state) {
  const text = (msg.text || '').trim();
  const data = JSON.parse(state.temp_data || '{}');
  const step = state.state;

  if (step === 'welcome_photo') {
    if (text === '/skip') {
      // keep current media
    } else if (text === '/remove') {
      data.media_type = null;
      data.media_file_id = null;
    } else if (msg.photo && msg.photo.length) {
      data.media_type = 'photo';
      data.media_file_id = msg.photo[msg.photo.length - 1].file_id;
    } else if (msg.video) {
      data.media_type = 'video';
      data.media_file_id = msg.video.file_id;
    } else {
      await sendMessage(env, chatId, 'Please send a <b>photo</b> or <b>video</b>, or /skip, or /remove.');
      return;
    }
    await saveGenericState(env, adminId, 'welcome_text', data);
    await sendMessage(env, chatId, 'Step 2/4 — send the welcome <b>text</b> (HTML formatting like &lt;b&gt;bold&lt;/b&gt; is allowed), or /skip to keep the current one.');
    return;
  }

  if (step === 'welcome_text') {
    if (text === '/skip') {
      // keep current text
    } else if (!text) {
      await sendMessage(env, chatId, 'Please send some text, or /skip.');
      return;
    } else {
      data.text = text;
    }
    await saveGenericState(env, adminId, 'welcome_btn1', data);
    await sendMessage(env, chatId, 'Step 3/4 — send Button 1 as:\n<code>Button Text | https://url</code>\n\n…or /skip to keep it, or /remove to remove it.');
    return;
  }

  if (step === 'welcome_btn1') {
    if (!(await applyButtonInput(env, text, data, 'btn1_text', 'btn1_url', chatId))) return;
    await saveGenericState(env, adminId, 'welcome_btn2', data);
    await sendMessage(env, chatId, 'Step 4/4 — send Button 2 as:\n<code>Button Text | https://url</code>\n\n…or /skip to keep it, or /remove to remove it.');
    return;
  }

  if (step === 'welcome_btn2') {
    if (!(await applyButtonInput(env, text, data, 'btn2_text', 'btn2_url', chatId))) return;
    await finishWelcomeEdit(env, adminId, chatId, data);
  }
}

async function finishWelcomeEdit(env, adminId, chatId, data) {
  await env.DB.prepare(
    `UPDATE welcome_message SET media_type=?, media_file_id=?, text=?, btn1_text=?, btn1_url=?, btn2_text=?, btn2_url=?, updated_at=datetime('now') WHERE id=1`
  ).bind(
    data.media_type || null, data.media_file_id || null, data.text || null,
    data.btn1_text || null, data.btn1_url || null, data.btn2_text || null, data.btn2_url || null
  ).run();

  await env.DB.prepare('DELETE FROM admin_states WHERE admin_id = ?').bind(adminId).run();
  await sendMessage(env, chatId, '✅ Welcome message updated. Send /start to preview it.');
}

// =====================================================================
// Broadcast to all users
// =====================================================================

async function startBroadcastFlow(env, adminId, chatId) {
  await env.DB.prepare(
    `INSERT INTO admin_states (admin_id, state, temp_data) VALUES (?, 'broadcast_content', NULL)
     ON CONFLICT(admin_id) DO UPDATE SET state='broadcast_content', temp_data=NULL,
       edit_video_id=NULL, temp_thumbnail=NULL, temp_title=NULL, temp_category=NULL`
  ).bind(adminId).run();

  const { total } = await env.DB.prepare('SELECT COUNT(*) AS total FROM users').first();
  await sendMessage(
    env, chatId,
    `📢 <b>Broadcast</b>\n\nSend the message to broadcast — plain text, or a photo/video with a caption. It will go out to all <b>${total}</b> users.\n(Send /cancel anytime to stop.)`
  );
}

async function handleBroadcastStep(env, adminId, chatId, msg, state) {
  const step = state.state;

  if (step === 'broadcast_content') {
    const text = (msg.text || msg.caption || '').trim();
    let mediaType = null;
    let mediaFileId = null;

    if (msg.photo && msg.photo.length) {
      mediaType = 'photo';
      mediaFileId = msg.photo[msg.photo.length - 1].file_id;
    } else if (msg.video) {
      mediaType = 'video';
      mediaFileId = msg.video.file_id;
    }

    if (!text && !mediaFileId) {
      await sendMessage(env, chatId, 'Please send some text, or a photo/video with a caption.');
      return;
    }

    const data = { text: text || null, media_type: mediaType, media_file_id: mediaFileId };
    await saveGenericState(env, adminId, 'broadcast_confirm', data);

    const { total } = await env.DB.prepare('SELECT COUNT(*) AS total FROM users').first();
    await sendMessage(env, chatId, `Ready to send to <b>${total}</b> users.\n\nSend /confirm to broadcast now, or /cancel to stop.`);
    return;
  }

  if (step === 'broadcast_confirm') {
    const text = (msg.text || '').trim();
    if (text !== '/confirm') {
      await sendMessage(env, chatId, 'Send /confirm to broadcast, or /cancel to stop.');
      return;
    }
    const data = JSON.parse(state.temp_data || '{}');
    await env.DB.prepare('DELETE FROM admin_states WHERE admin_id = ?').bind(adminId).run();
    await queueBroadcast(env, adminId, chatId, data);
  }
}

async function queueBroadcast(env, adminId, chatId, data) {
  const usersResult = await env.DB.prepare('SELECT telegram_id FROM users').all();
  const userIds = usersResult.results.map((r) => r.telegram_id);
  const total = userIds.length;

  const insertBroadcast = await env.DB.prepare(
    'INSERT INTO broadcasts (admin_id, text, media_type, media_file_id, total_users, status) VALUES (?, ?, ?, ?, ?, "pending")'
  ).bind(adminId, data.text || null, data.media_type || null, data.media_file_id || null, total).run();

  const broadcastId = insertBroadcast.meta.last_row_id;

  // D1 batch insert (chunked to stay well under statement limits)
  const CHUNK = 50;
  for (let i = 0; i < userIds.length; i += CHUNK) {
    const chunk = userIds.slice(i, i + CHUNK);
    const stmts = chunk.map((uid) =>
      env.DB.prepare('INSERT INTO broadcast_recipients (broadcast_id, telegram_id) VALUES (?, ?)').bind(broadcastId, uid)
    );
    if (stmts.length) await env.DB.batch(stmts);
  }

  await sendMessage(
    env, chatId,
    `📤 Broadcast queued for <b>${total}</b> users. It sends gradually in the background (every minute via cron) — check the admin panel's Broadcast panel for live progress.`
  );
}
