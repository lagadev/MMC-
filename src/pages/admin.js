import { esc } from '../lib/http.js';

export function renderAdminPage(env) {
  const appName = esc(env.APP_NAME || 'Mostakim Movie Collection');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${appName} — Admin</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
  :root{
    --bg:#f0eefb; --card:#ffffff; --pill:#f1effa;
    --ink:#221f36; --muted:#8b87a0;
    --violet:#6c4cf1; --violet-2:#8f6bff; --pink:#ff5fa2; --cyan:#3ee0e6;
    --green:#22c55e; --danger:#ff5f6d; --radius:20px;
  }
  *{box-sizing:border-box; -webkit-tap-highlight-color:transparent;}
  html,body{margin:0;padding:0;}
  body{background:var(--bg); color:var(--ink); font-family:'Inter',sans-serif; min-height:100vh; padding-bottom:88px;}
  svg{width:100%; height:100%;}
  .icon{width:18px; height:18px; display:inline-flex; flex-shrink:0;}

  /* ---- top bar ---- */
  .topbar{position:sticky; top:0; z-index:20; background:rgba(240,238,251,0.92); backdrop-filter:blur(14px); padding:16px 18px; display:flex; align-items:center; gap:10px;}
  .topbar .logo{width:38px; height:38px; border-radius:12px; background:linear-gradient(135deg,var(--violet),var(--pink)); display:flex; align-items:center; justify-content:center; color:#fff; flex-shrink:0;}
  .topbar .logo .icon{width:20px; height:20px;}
  .topbar h1{font-size:16px; font-weight:800; margin:0;}
  .topbar p{font-size:11px; color:var(--muted); margin:1px 0 0;}

  main{padding:0 18px 20px;}
  .view{display:none;}
  .view.active{display:block;}

  .section-lbl{font-size:11.5px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); margin:18px 0 10px;}
  .section-lbl:first-child{margin-top:6px;}
  .card-surface{background:var(--card); border:1px solid rgba(34,31,54,0.05); border-radius:var(--radius); box-shadow:0 10px 26px rgba(108,76,241,0.08);}

  /* ---- dashboard ---- */
  .dash-grid{display:grid; grid-template-columns:1fr 1fr; gap:10px;}
  .stat-card{padding:16px; display:flex; flex-direction:column; gap:8px; color:#fff; border-radius:18px;}
  .stat-card:nth-child(1){background:linear-gradient(135deg,#6c4cf1,#8f6bff);}
  .stat-card:nth-child(2){background:linear-gradient(135deg,#ff5fa2,#ff8fc0);}
  .stat-card:nth-child(3){background:linear-gradient(135deg,#3ee0e6,#39b8d9);}
  .stat-card:nth-child(4){background:linear-gradient(135deg,#ffb648,#ff8a3c);}
  .stat-card .icon-wrap{width:30px;height:30px;border-radius:9px; display:flex;align-items:center;justify-content:center; background:rgba(255,255,255,0.22);}
  .stat-card .num{font-size:24px; font-weight:800;}
  .stat-card .lbl{font-size:11px; opacity:.9;}
  .top-row{display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--pill); font-size:13px;}
  .top-row:last-child{border-bottom:none;}
  .top-row .rank{width:22px;height:22px;border-radius:7px;background:rgba(108,76,241,0.12);color:var(--violet); font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
  .top-row .t-title{flex:1; font-weight:700;}
  .top-row .t-views{color:var(--muted); font-size:12px;}
  .padded{padding:14px 16px;}

  /* ---- movies ---- */
  .toolbar{display:flex; gap:10px; margin-bottom:14px;}
  .primary-btn{flex:1; padding:13px; border:none; border-radius:14px; background:linear-gradient(135deg,var(--violet-2),var(--violet)); color:#fff; font-weight:700; font-size:13.5px; display:flex; align-items:center; justify-content:center; gap:8px; cursor:pointer;}
  .video-grid{display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:14px;}
  .vcard{overflow:hidden; display:flex; flex-direction:column; border-radius:18px;}
  .vcard .thumb{position:relative; width:100%; aspect-ratio:16/9; background:var(--pill); overflow:hidden;}
  .vcard .thumb img{width:100%; height:100%; object-fit:cover; display:block;}
  .vcard .views-badge{position:absolute; left:8px; bottom:8px; display:flex; align-items:center; gap:4px; background:rgba(34,31,54,0.72); backdrop-filter:blur(4px); color:#fff; border-radius:999px; padding:3px 8px; font-size:10.5px;}
  .vcard .views-badge .icon{width:12px;height:12px;}
  .vcard .body{padding:10px;}
  .vcard input{width:100%; background:var(--pill); border:1.5px solid transparent; color:var(--ink); font-size:12.5px; font-weight:600; padding:8px 10px; font-family:'Inter',sans-serif; border-radius:10px; margin-bottom:6px;}
  .vcard input.title-input{font-weight:700; font-size:13px;}
  .vcard input:focus{outline:none; border-color:var(--violet-2); background:#fff;}
  .vcard .row-actions{display:flex; gap:6px; margin-top:6px;}
  .icon-btn{flex:1; height:32px; border-radius:9px; border:none; background:var(--pill); color:var(--ink); display:flex; align-items:center; justify-content:center; cursor:pointer;}
  .icon-btn .icon{width:15px;height:15px;}
  .icon-btn.save{color:var(--violet); background:rgba(108,76,241,0.1);}
  .icon-btn.del{color:var(--danger); background:rgba(255,95,109,0.1);}

  /* ---- users / broadcast lists ---- */
  .user-row{display:flex; align-items:center; gap:10px; padding:12px 16px; border-bottom:1px solid var(--pill); font-size:13px;}
  .user-row:last-child{border-bottom:none;}
  .user-row .u-name{font-weight:700; flex:1;}
  .user-row .u-date{color:var(--muted); font-size:11px;}
  .bcast-row{padding:14px 16px; border-bottom:1px solid var(--pill);}
  .bcast-row:last-child{border-bottom:none;}
  .bcast-row .b-text{font-weight:700; font-size:13px; margin-bottom:6px;}
  .bcast-row .b-meta{font-size:11px; color:var(--muted); margin-bottom:8px;}
  .bcast-bar{height:6px; border-radius:999px; background:var(--pill); overflow:hidden;}
  .bcast-fill{height:100%; background:linear-gradient(90deg,var(--violet),var(--pink));}

  /* ---- settings ---- */
  .field{margin-bottom:14px;}
  .field label{display:flex; align-items:center; gap:6px; font-size:11.5px; font-weight:700; color:var(--muted); margin-bottom:6px; text-transform:uppercase; letter-spacing:.04em;}
  .field input{width:100%; padding:11px 14px; background:var(--pill); border:1px solid transparent; border-radius:12px; font-size:13.5px; color:var(--ink); font-family:'Inter',sans-serif;}
  .field input:focus{outline:none; border-color:var(--violet-2); background:#fff;}
  .save-full-btn{width:100%; padding:12px; border:none; border-radius:12px; margin-top:4px; background:linear-gradient(135deg,var(--violet-2),var(--violet)); color:#fff; font-weight:700; font-size:13.5px; cursor:pointer;}
  .ghost-btn{width:100%; padding:12px; border:1.5px solid rgba(108,76,241,0.25); border-radius:12px; background:#fff; color:var(--violet); font-weight:700; font-size:13.5px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;}

  .empty{text-align:center; padding:60px 20px; color:var(--muted);}
  .empty .icon{width:34px; height:34px; margin:0 auto 10px; color:var(--violet-2);}

  .toast{position:fixed; left:50%; bottom:100px; transform:translateX(-50%) translateY(20px); background:#221f36; color:#fff; border:none; padding:12px 18px; border-radius:12px; font-size:13.5px; z-index:200; opacity:0; transition:all .25s ease; max-width:88%; text-align:center;}
  .toast.show{opacity:1; transform:translateX(-50%) translateY(0);}

  /* ---- bottom menu bar ---- */
  .menubar{position:fixed; left:0; right:0; bottom:0; z-index:100; background:rgba(255,255,255,0.94); backdrop-filter:blur(16px); border-top:1px solid rgba(34,31,54,0.06); display:flex; padding:8px 6px calc(8px + env(safe-area-inset-bottom));}
  .menu-item{flex:1; display:flex; flex-direction:column; align-items:center; gap:4px; padding:8px 2px; border-radius:14px; color:var(--muted); cursor:pointer; font-size:10px; font-weight:700;}
  .menu-item .icon{width:20px; height:20px;}
  .menu-item.active{color:var(--violet); background:rgba(108,76,241,0.08);}
</style>
</head>
<body>

<div class="topbar">
  <div class="logo"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/></svg></div>
  <div><h1>${appName}</h1><p id="viewTitle">Dashboard</p></div>
</div>

<main>
  <div class="view active" id="view-dashboard">
    <div class="section-lbl">Overview</div>
    <div class="dash-grid" id="stats"></div>
    <div class="section-lbl">Top Movies</div>
    <div class="card-surface padded" id="topMovies"></div>
  </div>

  <div class="view" id="view-movies">
    <div class="toolbar">
      <button class="primary-btn" id="addBtn">＋ Add Movie</button>
    </div>
    <div class="video-grid" id="list"><div class="empty">Loading…</div></div>
  </div>

  <div class="view" id="view-users">
    <div class="section-lbl">All Users</div>
    <div class="card-surface" id="usersList"><div class="empty">Loading…</div></div>
  </div>

  <div class="view" id="view-broadcast">
    <div class="toolbar"><button class="primary-btn" id="newBroadcastBtn">📢 New Broadcast</button></div>
    <div class="section-lbl">History</div>
    <div class="card-surface" id="broadcastList"><div class="empty">Loading…</div></div>
  </div>

  <div class="view" id="view-settings">
    <div class="section-lbl">Welcome Message</div>
    <div class="card-surface padded" style="margin-bottom:6px;">
      <p style="font-size:12.5px; color:var(--muted); margin:0 0 12px; line-height:1.6;">Edit the photo/video, text, and buttons shown on every /start — done as a short chat with the bot.</p>
      <button class="ghost-btn" id="editWelcomeBtn">🖼 Edit Welcome Message</button>
    </div>

    <div class="section-lbl">Floating Buttons</div>
    <div class="card-surface padded">
      <div class="field">
        <label>Telegram floating button link</label>
        <input type="text" id="telegramLinkInput" placeholder="https://t.me/yourchannel">
      </div>
      <div class="field">
        <label>18+ floating button link</label>
        <input type="text" id="plus18LinkInput" placeholder="https://example.com/18plus">
      </div>
      <button class="save-full-btn" id="saveLinksBtn">Save Links</button>
    </div>

    <div class="section-lbl">App Info</div>
    <div class="card-surface" id="appInfo"></div>
  </div>
</main>

<div class="menubar" id="menubar">
  <div class="menu-item active" data-view="dashboard">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
    <span>Dashboard</span>
  </div>
  <div class="menu-item" data-view="movies">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/></svg>
    <span>Movies</span>
  </div>
  <div class="menu-item" data-view="users">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    <span>Users</span>
  </div>
  <div class="menu-item" data-view="broadcast">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
    <span>Broadcast</span>
  </div>
  <div class="menu-item" data-view="settings">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
    <span>Settings</span>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
const ICONS = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
};

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const API = '/api';
const initData = tg?.initData || '';
let botUsername = '';
let videos = [];
let categoriesCache = [];

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showToast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ---- menu bar navigation ----
const viewTitles = { dashboard: 'Dashboard', movies: 'Movies', users: 'Users', broadcast: 'Broadcast', settings: 'Settings' };
document.getElementById('menubar').addEventListener('click', (e) => {
  const item = e.target.closest('.menu-item');
  if (!item) return;
  switchView(item.dataset.view);
});
function switchView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  document.querySelectorAll('.menu-item').forEach(m => m.classList.toggle('active', m.dataset.view === name));
  document.getElementById('viewTitle').textContent = viewTitles[name];
  if (name === 'users') loadUsers();
  if (name === 'broadcast') loadBroadcasts();
  if (name === 'settings') loadSettings();
}

async function loadCore() {
  try {
    const res = await fetch(\`\${API}/admin/list?initData=\${encodeURIComponent(initData)}\`);
    const data = await res.json();
    if (!data.ok) {
      document.querySelector('main').innerHTML = \`<div class="empty">\${ICONS.lock}\${esc(data.error || 'Not authorized.')}</div>\`;
      document.getElementById('menubar').style.display = 'none';
      return;
    }
    botUsername = data.bot_username;
    videos = data.videos;
    renderStats(data.stats);
    renderTopMovies();
    renderMovies();
    loadCategoriesCache();
  } catch (e) {
    document.getElementById('list').innerHTML = '<div class="empty">Could not load admin data.</div>';
  }
}

function renderStats(s) {
  document.getElementById('stats').innerHTML = \`
    <div class="stat-card"><div class="icon-wrap icon">\${ICONS.users}</div><div class="num">\${s.total_users}</div><div class="lbl">Total Users</div></div>
    <div class="stat-card"><div class="icon-wrap icon">\${ICONS.film}</div><div class="num">\${s.total_videos}</div><div class="lbl">Total Movies</div></div>
    <div class="stat-card"><div class="icon-wrap icon">\${ICONS.calendar}</div><div class="num">\${s.today_users}</div><div class="lbl">Today's Users</div></div>
    <div class="stat-card"><div class="icon-wrap icon">\${ICONS.eye}</div><div class="num">\${s.today_views}</div><div class="lbl">Today's Views</div></div>
  \`;
}

function renderTopMovies() {
  const top = [...videos].sort((a, b) => b.views - a.views).slice(0, 5);
  document.getElementById('topMovies').innerHTML = top.length
    ? top.map((v, i) => \`<div class="top-row"><div class="rank">\${i + 1}</div><div class="t-title">\${esc(v.title)}</div><div class="t-views">\${v.views} views</div></div>\`).join('')
    : '<div class="empty">No data yet.</div>';
}

async function loadCategoriesCache() {
  try {
    const res = await fetch(\`\${API}/categories\`);
    const data = await res.json();
    categoriesCache = data.categories || [];
    let dl = document.getElementById('categoryOptions');
    if (!dl) { dl = document.createElement('datalist'); dl.id = 'categoryOptions'; document.body.appendChild(dl); }
    dl.innerHTML = categoriesCache.map(c => \`<option value="\${esc(c)}">\`).join('');
  } catch (e) {}
}

function renderMovies() {
  const listEl = document.getElementById('list');
  if (!videos.length) { listEl.innerHTML = \`<div class="empty">\${ICONS.film}No movies yet. Tap "Add Movie" to get started.</div>\`; return; }
  listEl.innerHTML = videos.map(v => \`
    <div class="vcard card-surface" data-id="\${v.id}">
      <div class="thumb"><img src="\${v.thumb}" loading="lazy" alt=""><div class="views-badge"><span class="icon">\${ICONS.eye}</span>\${v.views}</div></div>
      <div class="body">
        <input type="text" class="title-input" value="\${esc(v.title)}" data-title-for="\${v.id}" placeholder="Title">
        <input type="text" list="categoryOptions" value="\${esc(v.category || 'General')}" data-cat-for="\${v.id}" placeholder="Category">
        <div class="row-actions">
          <button class="icon-btn save" onclick="saveMeta(\${v.id})" title="Save">\${ICONS.edit}</button>
          <button class="icon-btn" onclick="replaceMedia(\${v.id})" title="Replace thumbnail/video">\${ICONS.film}</button>
          <button class="icon-btn del" onclick="deleteVideo(\${v.id})" title="Delete">\${ICONS.trash}</button>
        </div>
      </div>
    </div>
  \`).join('');
}

async function saveMeta(id) {
  const title = document.querySelector(\`input[data-title-for="\${id}"]\`).value.trim();
  const category = document.querySelector(\`input[data-cat-for="\${id}"]\`).value.trim();
  if (!title || !category) { showToast('Title and category are required.'); return; }
  const res = await fetch(\`\${API}/admin/edit\`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ initData, id, title, category }) });
  const data = await res.json();
  showToast(data.ok ? 'Saved' : (data.error || 'Failed'));
  if (data.ok) loadCategoriesCache();
}

function replaceMedia(id) { tg?.openTelegramLink(\`https://t.me/\${botUsername}?start=editvideo_\${id}\`); }

async function deleteVideo(id) {
  if (!confirm('Delete this movie? This cannot be undone.')) return;
  const res = await fetch(\`\${API}/admin/delete\`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ initData, id }) });
  const data = await res.json();
  if (data.ok) { videos = videos.filter(v => v.id !== id); renderMovies(); renderTopMovies(); showToast('Deleted'); }
  else showToast(data.error || 'Failed');
}

document.getElementById('addBtn').addEventListener('click', () => {
  if (!botUsername) return;
  tg?.openTelegramLink(\`https://t.me/\${botUsername}?start=addvideo\`);
});

async function loadUsers() {
  const el = document.getElementById('usersList');
  el.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const res = await fetch(\`\${API}/admin/users?initData=\${encodeURIComponent(initData)}\`);
    const data = await res.json();
    if (!data.ok) { el.innerHTML = \`<div class="empty">\${esc(data.error)}</div>\`; return; }
    el.innerHTML = data.users.length
      ? data.users.map(u => \`<div class="user-row"><div class="u-name">\${esc(u.username ? '@' + u.username : (u.first_name || 'User'))}</div><div class="u-date">\${u.created_at}</div></div>\`).join('')
      : '<div class="empty">No users yet.</div>';
  } catch (e) { el.innerHTML = '<div class="empty">Could not load users.</div>'; }
}

async function loadBroadcasts() {
  const el = document.getElementById('broadcastList');
  el.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const res = await fetch(\`\${API}/admin/broadcasts?initData=\${encodeURIComponent(initData)}\`);
    const data = await res.json();
    if (!data.ok) { el.innerHTML = \`<div class="empty">\${esc(data.error)}</div>\`; return; }
    el.innerHTML = data.broadcasts.length
      ? data.broadcasts.map(b => {
          const pct = b.total_users ? Math.round((b.sent_count / b.total_users) * 100) : 0;
          const preview = (b.text || (b.media_type ? \`[\${b.media_type}]\` : '(empty)')).slice(0, 70);
          return \`<div class="bcast-row">
            <div class="b-text">\${esc(preview)}</div>
            <div class="b-meta">\${b.sent_count}/\${b.total_users} sent · \${b.status} · \${b.created_at}</div>
            <div class="bcast-bar"><div class="bcast-fill" style="width:\${pct}%"></div></div>
          </div>\`;
        }).join('')
      : '<div class="empty">No broadcasts sent yet.</div>';
  } catch (e) { el.innerHTML = '<div class="empty">Could not load broadcasts.</div>'; }
}

document.getElementById('newBroadcastBtn').addEventListener('click', () => {
  if (!botUsername) return;
  tg?.openTelegramLink(\`https://t.me/\${botUsername}?start=broadcast\`);
});

document.getElementById('editWelcomeBtn').addEventListener('click', () => {
  if (!botUsername) return;
  tg?.openTelegramLink(\`https://t.me/\${botUsername}?start=editwelcome\`);
});

async function loadSettings() {
  try {
    const res = await fetch(\`\${API}/settings\`);
    const data = await res.json();
    document.getElementById('telegramLinkInput').value = data.telegram_link || '';
    document.getElementById('plus18LinkInput').value = data.plus18_link || '';
  } catch (e) {}
  document.getElementById('appInfo').innerHTML = \`
    <div class="user-row"><div class="u-name">Bot</div><div class="u-date">@\${esc(botUsername)}</div></div>
    <div class="user-row"><div class="u-name">Re-click lock</div><div class="u-date">24h per user</div></div>
    <div class="user-row"><div class="u-name">Auto-delete</div><div class="u-date">1h after delivery</div></div>
  \`;
}

document.getElementById('saveLinksBtn').addEventListener('click', async () => {
  const telegram_link = document.getElementById('telegramLinkInput').value.trim();
  const plus18_link = document.getElementById('plus18LinkInput').value.trim();
  const res = await fetch(\`\${API}/admin/links\`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ initData, telegram_link, plus18_link }) });
  const data = await res.json();
  showToast(data.ok ? 'Links saved' : (data.error || 'Failed'));
});

loadCore();
</script>
</body>
</html>`;
}
