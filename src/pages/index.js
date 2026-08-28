import { esc } from '../lib/http.js';

export function renderIndexPage(env) {
  const appName = esc(env.APP_NAME || 'Mostakim Movie Collection');
  const zone = esc(env.MONETAG_ZONE || '11007747');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${appName}</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<script src='//libtl.com/sdk.js' data-zone='${zone}' data-sdk='show_${zone}'></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
  :root{
    --bg:#f4f3fb; --card:#ffffff; --pill:#eeedf7;
    --ink:#221f36; --muted:#8b87a0;
    --violet:#6c4cf1; --violet-2:#8f6bff; --pink:#ff5fa2; --cyan:#3ee0e6;
    --green:#22c55e; --radius:20px;
  }
  *{box-sizing:border-box; -webkit-tap-highlight-color:transparent;}
  html,body{margin:0;padding:0;}
  body{background:var(--bg); color:var(--ink); font-family:'Inter',sans-serif; min-height:100vh; padding-bottom:28px;}

  header{position:sticky; top:0; z-index:20; background:rgba(244,243,251,0.92); backdrop-filter:blur(14px); padding:16px 16px 12px;}
  .topbar{display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;}
  .brand{display:flex; align-items:center; gap:10px; min-width:0;}
  .menu-btn{width:36px; height:36px; border-radius:12px; background:var(--card); border:1px solid rgba(34,31,54,0.08); display:flex; align-items:center; justify-content:center; flex-shrink:0; cursor:pointer;}
  .menu-btn .icon{width:18px; height:18px;}
  .brand-text{font-size:19px; font-weight:900; letter-spacing:-0.01em; line-height:1.15; background:linear-gradient(120deg,var(--violet) 10%,var(--pink) 55%,var(--violet-2)); -webkit-background-clip:text; background-clip:text; color:transparent; white-space:nowrap;}
  .avatar-only{width:42px;height:42px;border-radius:50%; flex-shrink:0; cursor:pointer; background:linear-gradient(145deg,var(--violet-2),var(--violet)); display:flex;align-items:center;justify-content:center; font-weight:700; font-size:15px; color:#fff; border:2.5px solid #fff; outline:2px solid var(--violet-2); overflow:hidden;}
  .avatar-only img{width:100%;height:100%;object-fit:cover;}

  .cat-row{display:flex; gap:8px; overflow-x:auto; padding:2px 0 12px; scrollbar-width:none;}
  .cat-row::-webkit-scrollbar{display:none;}
  .cat-chip{flex-shrink:0; padding:8px 16px; border-radius:999px; font-size:12.5px; font-weight:700; background:var(--card); color:var(--ink); border:1px solid rgba(34,31,54,0.08); cursor:pointer; white-space:nowrap;}
  .cat-chip.active{background:linear-gradient(120deg,var(--violet),var(--pink)); color:#fff; border-color:transparent;}

  .search-wrap{position:relative;}
  .search-wrap input{width:100%; padding:13px 46px 13px 42px; background:var(--pill); border:1px solid transparent; border-radius:999px; color:var(--ink); font-size:14px; outline:none; font-family:'Inter',sans-serif;}
  .search-wrap input:focus{border-color:var(--violet-2); background:#fff;}
  .search-wrap input::placeholder{color:var(--muted);}
  .search-wrap .icon-left{position:absolute; left:15px; top:50%; transform:translateY(-50%); color:var(--muted); width:17px; height:17px; pointer-events:none;}
  .filter-btn{position:absolute; right:6px; top:50%; transform:translateY(-50%); width:32px; height:32px; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; border:none; cursor:pointer;}
  .filter-btn .icon{width:16px; height:16px; color:var(--violet);}

  .feed{padding:16px; display:flex; flex-direction:column; gap:20px;}
  .card{position:relative; border-radius:var(--radius); overflow:hidden; cursor:pointer; background:var(--card); padding:2px; background-image:linear-gradient(#fff,#fff), linear-gradient(135deg,var(--pink),var(--violet-2) 45%,var(--cyan)); background-origin:border-box; background-clip:content-box, border-box; box-shadow:0 10px 26px rgba(108,76,241,0.10);}
  .card.is-locked{background-image:linear-gradient(#fff,#fff), linear-gradient(135deg,#c9c6dd,#c9c6dd);}
  .card-inner{border-radius:calc(var(--radius) - 2px); overflow:hidden;}
  .new-badge{position:absolute; top:12px; left:12px; z-index:2; display:flex; align-items:center; gap:5px; background:linear-gradient(120deg,var(--violet),var(--pink)); color:#fff; font-size:11px; font-weight:700; letter-spacing:.03em; padding:5px 10px 5px 8px; border-radius:999px;}
  .new-badge .icon{width:11px; height:11px;}
  .cat-badge{position:absolute; top:12px; right:12px; z-index:2; background:rgba(34,31,54,0.68); backdrop-filter:blur(4px); color:#fff; font-size:10.5px; font-weight:700; padding:4px 10px; border-radius:999px;}
  .thumb-box{position:relative; width:100%; aspect-ratio:16/9; background:var(--pill); overflow:hidden;}
  .thumb-box img{width:100%; height:100%; object-fit:cover; display:block;}
  .card.is-locked .thumb-box img{filter:grayscale(0.9) brightness(0.45);}
  .lock-center{position:absolute; inset:0; z-index:3; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; color:#fff;}
  .lock-center .icon{width:34px; height:34px;}
  .lock-center .lbl{font-size:13px; font-weight:800; letter-spacing:.02em;}
  .send-btn{position:absolute; right:10px; bottom:-18px; z-index:3; width:44px; height:44px; border-radius:50%; background:linear-gradient(135deg,var(--violet-2),var(--violet)); display:flex; align-items:center; justify-content:center; box-shadow:0 8px 18px rgba(108,76,241,0.4); border:3px solid #fff;}
  .card.is-locked .send-btn{background:linear-gradient(135deg,#a29dc2,#8b87a0);}
  .send-btn .icon{width:19px; height:19px; color:#fff; margin-left:-2px;}
  .card-body{display:flex; align-items:center; gap:10px; padding:14px 14px 14px;}
  .card-title{flex:1; min-width:0; display:flex; align-items:center; gap:6px;}
  .card-title h3{margin:0; font-size:14px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;}
  .card-title .icon{width:14px; height:14px; color:var(--muted); flex-shrink:0;}
  .card-views{font-size:11px; color:var(--muted); flex-shrink:0;}
  .more-btn{width:28px; height:28px; border-radius:50%; border:none; background:transparent; display:flex; align-items:center; justify-content:center; color:var(--muted); flex-shrink:0; cursor:pointer;}
  .more-btn .icon{width:17px; height:17px;}

  .empty{text-align:center; padding:70px 20px; color:var(--muted);}
  .empty .icon{width:38px; height:38px; margin:0 auto 10px; color:var(--violet-2);}

  .fab-stack{position:fixed; right:16px; bottom:26px; z-index:40; display:flex; flex-direction:column; gap:12px;}
  .fab-btn{width:52px; height:52px; border-radius:50%; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; color:#fff; box-shadow:0 10px 24px rgba(0,0,0,0.22);}
  .fab-btn .icon{width:24px; height:24px;}
  .fab-btn.telegram{background:linear-gradient(135deg,#4fb4f8,#0d84e0);}
  .fab-btn.plus18{background:linear-gradient(135deg,#ff5f6d,#c4433e); font-weight:800; font-size:13px;}

  .toast{position:fixed; left:50%; bottom:26px; transform:translateX(-50%) translateY(20px); background:#221f36; color:#fff; border:none; padding:12px 18px; border-radius:12px; font-size:13.5px; z-index:200; opacity:0; transition:all .25s ease; max-width:88%; text-align:center;}
  .toast.show{opacity:1; transform:translateX(-50%) translateY(0);}

  /* ---- Ad-gate modal ---- */
  .ad-overlay{position:fixed; inset:0; z-index:300; background:rgba(15,12,28,0.72); backdrop-filter:blur(6px); display:none; align-items:center; justify-content:center; padding:18px;}
  .ad-overlay.show{display:flex;}
  .ad-modal{width:100%; max-width:360px; background:#1b1830; border-radius:24px; overflow:hidden; position:relative; color:#fff; text-align:center;}
  .ad-close{position:absolute; top:14px; right:14px; z-index:5; width:30px; height:30px; border-radius:50%; background:rgba(255,255,255,0.12); border:none; color:#fff; display:flex; align-items:center; justify-content:center; cursor:pointer;}
  .ad-progress{display:flex; align-items:center; justify-content:center; gap:8px; padding:22px 24px 4px;}
  .ad-dot{height:5px; flex:1; max-width:70px; border-radius:999px; background:rgba(255,255,255,0.16);}
  .ad-dot.done{background:var(--green);}
  .ad-dot.active{background:linear-gradient(90deg,var(--violet-2),var(--pink));}
  .ad-banner{margin:16px 20px 0; border-radius:14px; padding:22px 14px; font-size:12px; font-weight:700; letter-spacing:.03em; color:rgba(255,255,255,0.55); border:1.5px dashed rgba(255,255,255,0.18);}
  .ad-icon-wrap{width:56px; height:56px; margin:20px auto 6px; color:var(--violet-2);}
  .ad-title{font-size:19px; font-weight:800; margin:6px 24px 10px;}
  .ad-desc{font-size:12.5px; color:rgba(255,255,255,0.65); margin:0 24px 20px; line-height:1.6;}
  .ad-desc b{color:#fff;}
  .ad-main-btn{display:block; width:calc(100% - 40px); margin:0 20px 18px; padding:15px; border:none; border-radius:14px; background:linear-gradient(120deg,#ff9a3c,#ff5f6d); color:#fff; font-size:14.5px; font-weight:800; cursor:pointer;}
  .ad-main-btn:disabled{opacity:.6; cursor:not-allowed;}
  .ad-footer{background:rgba(0,0,0,0.22); padding:14px 16px; display:flex; align-items:center; gap:10px;}
  .ad-join-pill{flex:1; display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.08); border-radius:999px; padding:8px 12px; font-size:11.5px; font-weight:700; color:#fff; text-align:left; cursor:pointer;}
  .ad-join-pill .icon{width:16px; height:16px; color:#4fb4f8; flex-shrink:0;}
  .ad-badge{font-size:10px; font-weight:800; background:rgba(255,255,255,0.1); padding:6px 9px; border-radius:8px; color:rgba(255,255,255,0.75); white-space:nowrap;}

  .ad-success{padding:30px 26px 26px;}
  .success-ring{width:78px; height:78px; border-radius:50%; margin:0 auto 20px; background:rgba(34,197,94,0.14); display:flex; align-items:center; justify-content:center;}
  .success-ring .icon{width:38px; height:38px; color:var(--green);}
  .ad-success h3{font-size:20px; font-weight:800; margin:0 0 12px;}
  .ad-success p{font-size:13px; color:rgba(255,255,255,0.68); line-height:1.6; margin:0 0 22px;}
  .inbox-btn{width:100%; padding:15px; border:none; border-radius:14px; cursor:pointer; background:linear-gradient(120deg,#22c55e,#16a34a); color:#fff; font-size:14.5px; font-weight:800; display:flex; align-items:center; justify-content:center; gap:8px;}
  .inbox-btn:disabled{opacity:.6; cursor:not-allowed;}
  .inbox-btn .icon{width:18px; height:18px;}

  /* ---- Periodic promo banner (env-configured) ---- */
  .promo-banner{position:fixed; left:16px; right:16px; bottom:-140px; z-index:250; transition:bottom .35s ease; cursor:pointer;}
  .promo-banner.show{bottom:26px;}
  .promo-banner img{width:100%; display:block; border-radius:16px; box-shadow:0 12px 30px rgba(0,0,0,0.28);}
  .promo-close{position:absolute; top:-10px; right:-10px; width:26px; height:26px; border-radius:50%; background:#221f36; color:#fff; border:2px solid #fff; display:flex; align-items:center; justify-content:center; font-size:13px; cursor:pointer;}
</style>
</head>
<body>

<header>
  <div class="topbar">
    <div class="brand">
      <div class="menu-btn" onclick="showToast('Menu coming soon')">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </div>
      <div class="brand-text">${appName}</div>
    </div>
    <div class="avatar-only" id="avatar" onclick="showToast('Profile coming soon')">?</div>
  </div>
  <div class="cat-row" id="catRow"></div>
  <div class="search-wrap">
    <svg class="icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
    <input id="search" type="text" placeholder="Search movies…" autocomplete="off">
    <button class="filter-btn" id="sortBtn" title="Sort">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2" fill="currentColor" stroke="none"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2" fill="currentColor" stroke="none"/></svg>
    </button>
  </div>
</header>

<main class="feed" id="feed"><div class="empty">Loading…</div></main>

<div class="fab-stack" id="fabStack"></div>

<div class="ad-overlay" id="adOverlay"><div class="ad-modal" id="adModal"></div></div>

<div class="promo-banner" id="promoBanner">
  <div class="promo-close" id="promoClose">&times;</div>
  <img id="promoImg" src="" alt="">
</div>

<div class="toast" id="toast"></div>

<script>
const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const API = '/api';
let videos = [];
let sortMode = 'new';
let activeCategory = 'All';
let appLinks = { telegram_link: null, plus18_link: null };

const ICON_FILM = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/></svg>';
const ICON_SEND = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>';
const ICON_MORE = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';
const ICON_SPARK = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/></svg>';
const ICON_LOCK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
const ICON_TELEGRAM = '<svg class="icon" viewBox="0 0 240 240" fill="currentColor" stroke="none"><path d="M180 72l-19 96c-1.4 6.4-5.3 8-10.7 5l-29.6-21.8-14.3 13.8c-1.6 1.6-2.9 2.9-6 2.9l2.1-30.4L176 88.4c2.4-2.1-.5-3.3-3.7-1.2l-71.3 44.9-30.7-9.6c-6.7-2.1-6.8-6.7 1.4-9.9L172 68.5c5.6-2 10.5 1.3 8 3.5z"/></svg>';
const ICON_CHECK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
const ICON_DOWNLOAD = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
const ICON_CLAPPER = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 6L3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.9-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M6.4 6.4l4.2 3.5"/><path d="M11.7 4.5l4.2 3.5"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

(function initUser(){
  const u = tg?.initDataUnsafe?.user;
  const avEl = document.getElementById('avatar');
  if (u) {
    if (u.photo_url) avEl.innerHTML = \`<img src="\${u.photo_url}" alt="">\`;
    else avEl.textContent = (u.first_name || 'U').charAt(0).toUpperCase();
  }
})();

(async function initLinks(){
  try {
    const res = await fetch(\`\${API}/settings\`);
    appLinks = await res.json();
    const stack = document.getElementById('fabStack');
    let html = '';
    if (appLinks.telegram_link) html += \`<button class="fab-btn telegram" onclick="openExternal('\${appLinks.telegram_link}')">\${ICON_TELEGRAM}</button>\`;
    if (appLinks.plus18_link) html += \`<button class="fab-btn plus18" onclick="openExternal('\${appLinks.plus18_link}')">18+</button>\`;
    stack.innerHTML = html;
  } catch (e) {}
})();

function openExternal(url) { if (tg?.openLink) tg.openLink(url); else window.open(url, '_blank'); }

// ---- periodic promo banner (env-configured, every N seconds for N seconds) ----
(async function initBanner(){
  try {
    const res = await fetch(\`\${API}/banner\`);
    const b = await res.json();
    if (!b.image_url) return;
    const banner = document.getElementById('promoBanner');
    const img = document.getElementById('promoImg');
    img.src = b.image_url;
    banner.onclick = (e) => { if (e.target.id !== 'promoClose' && b.redirect_url) openExternal(b.redirect_url); };
    document.getElementById('promoClose').onclick = (e) => { e.stopPropagation(); banner.classList.remove('show'); };

    const show = () => {
      banner.classList.add('show');
      setTimeout(() => banner.classList.remove('show'), (b.duration_seconds || 10) * 1000);
    };
    setTimeout(show, 3000); // first appearance shortly after load
    setInterval(show, (b.interval_seconds || 60) * 1000);
  } catch (e) {}
})();

async function loadCategories() {
  try {
    const res = await fetch(\`\${API}/categories\`);
    const data = await res.json();
    const cats = ['All', ...(data.categories || [])];
    document.getElementById('catRow').innerHTML = cats.map(c => \`
      <div class="cat-chip \${c === activeCategory ? 'active' : ''}" data-cat="\${escapeHtml(c)}">\${escapeHtml(c)}</div>
    \`).join('');
  } catch (e) {}
}
document.getElementById('catRow').addEventListener('click', (e) => {
  const chip = e.target.closest('.cat-chip');
  if (!chip) return;
  activeCategory = chip.dataset.cat;
  [...document.querySelectorAll('.cat-chip')].forEach(c => c.classList.toggle('active', c.dataset.cat === activeCategory));
  loadVideos(document.getElementById('search').value);
});

async function loadVideos(q = '') {
  const feed = document.getElementById('feed');
  feed.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const params = new URLSearchParams({ q, category: activeCategory, initData: tg?.initData || '' });
    const res = await fetch(\`\${API}/videos?\${params.toString()}\`);
    const data = await res.json();
    videos = data.videos || [];
    renderFeed();
  } catch (e) {
    feed.innerHTML = \`<div class="empty">\${ICON_FILM}Could not load movies.</div>\`;
  }
}

function sortedVideos() {
  const list = [...videos];
  if (sortMode === 'views') list.sort((a, b) => b.views - a.views);
  return list;
}

function isNew(createdAt) {
  if (!createdAt) return false;
  const created = new Date(createdAt.replace(' ', 'T') + 'Z');
  return (Date.now() - created.getTime()) < 1000 * 60 * 60 * 72;
}

function renderFeed() {
  const feed = document.getElementById('feed');
  if (!videos.length) { feed.innerHTML = \`<div class="empty">\${ICON_FILM}No movies found.</div>\`; return; }
  feed.innerHTML = sortedVideos().map(v => \`
    <div class="card \${v.locked ? 'is-locked' : ''}">
      <div class="card-inner">
        <div class="thumb-box" onclick="onThumbClick(\${v.id})">
          \${v.category ? \`<div class="cat-badge">\${escapeHtml(v.category)}</div>\` : ''}
          \${!v.locked && isNew(v.created_at) ? \`<div class="new-badge">\${ICON_SPARK} NEW</div>\` : ''}
          <img src="\${v.thumb}" loading="lazy" alt="">
          \${v.locked ? \`<div class="lock-center">\${ICON_LOCK}<div class="lbl">২৪ ঘণ্টা</div></div>\` : ''}
          <div class="send-btn" onclick="event.stopPropagation(); onThumbClick(\${v.id})" title="Send to my chat">\${v.locked ? ICON_LOCK : ICON_SEND}</div>
        </div>
        <div class="card-body">
          <div class="card-title" onclick="onThumbClick(\${v.id})"><h3>\${escapeHtml(v.title)}</h3>\${ICON_FILM}</div>
          <div class="card-views">\${v.views}</div>
          <button class="more-btn" onclick="event.stopPropagation(); showToast('Tap the movie to get it in your chat')">\${ICON_MORE}</button>
        </div>
      </div>
    </div>
  \`).join('');
}

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

let searchTimer;
document.getElementById('search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  const val = e.target.value;
  searchTimer = setTimeout(() => loadVideos(val), 350);
});

document.getElementById('sortBtn').addEventListener('click', () => {
  sortMode = sortMode === 'new' ? 'views' : 'new';
  renderFeed();
  showToast(sortMode === 'views' ? 'Sorted by most viewed' : 'Sorted by newest');
});

function showToast(text) {
  const t = document.getElementById('toast');
  t.textContent = text;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

const adOverlay = document.getElementById('adOverlay');
const adModal = document.getElementById('adModal');
let currentVideoId = null;
let adStep = 1;

function joinPillHtml() {
  if (!appLinks.telegram_link) return '';
  return \`<div class="ad-join-pill" onclick="openExternal('\${appLinks.telegram_link}')">\${ICON_TELEGRAM}<span>Join our Telegram channel</span></div><div class="ad-badge">⭐ HD Quality</div>\`;
}

function renderAdStep() {
  const isFirst = adStep === 1;
  adModal.innerHTML = \`
    <button class="ad-close" onclick="closeAdModal()">&times;</button>
    <div class="ad-progress"><div class="ad-dot \${isFirst ? 'active' : 'done'}"></div><div class="ad-dot \${isFirst ? '' : 'active'}"></div></div>
    <div class="ad-banner">Sponsored Ad Space</div>
    <div class="ad-icon-wrap">\${ICON_CLAPPER}</div>
    <div class="ad-title">\${isFirst ? '১ম বিজ্ঞাপন দেখুন' : '২য় বিজ্ঞাপন দেখুন'}</div>
    <div class="ad-desc">নিচের বাটনে ক্লিক করুন এবং কমপক্ষে <b>৭ সেকেন্ড</b> অপেক্ষা করুন।<br>এর আগে বন্ধ করলে আবার দেখতে হবে।</div>
    <button class="ad-main-btn" id="adMainBtn" onclick="playAdStep()">🎬 Ad \${adStep}/2 দেখুন</button>
    <div class="ad-footer">\${joinPillHtml()}</div>
  \`;
}

function renderAdSuccess() {
  adModal.innerHTML = \`
    <button class="ad-close" onclick="closeAdModal()">&times;</button>
    <div class="ad-success">
      <div class="success-ring">\${ICON_CHECK}</div>
      <h3>দুটি বিজ্ঞাপন দেখা সম্পন্ন হয়েছে!</h3>
      <p>অভিনন্দন! এখন নিচের বাটনে ক্লিক করলে ভিডিওটি সরাসরি আপনার টেলিগ্রাম ইনবক্সে চলে যাবে।</p>
      <button class="inbox-btn" id="inboxBtn" onclick="confirmSend()">\${ICON_DOWNLOAD} ইনবক্সে পাঠান</button>
    </div>
    <div class="ad-footer">\${joinPillHtml()}</div>
  \`;
}

function onThumbClick(id) {
  const video = videos.find(v => v.id === id);
  if (video?.locked) { showToast('এই ভিডিওটি লক করা আছে — ২৪ ঘণ্টা পর আবার চেষ্টা করুন।'); return; }
  currentVideoId = id;
  adStep = 1;
  renderAdStep();
  adOverlay.classList.add('show');
}

function closeAdModal() { adOverlay.classList.remove('show'); currentVideoId = null; }

async function playAdStep() {
  const btn = document.getElementById('adMainBtn');
  btn.disabled = true;
  btn.textContent = 'বিজ্ঞাপন চলছে…';

  const started = Date.now();
  try { if (typeof window['show_${zone}'] === 'function') await window['show_${zone}'](); } catch (e) {}
  const elapsed = Date.now() - started;
  const minWait = 7000;
  if (elapsed < minWait) await new Promise(r => setTimeout(r, minWait - elapsed));

  if (adStep === 1) { adStep = 2; renderAdStep(); } else { renderAdSuccess(); }
}

async function confirmSend() {
  const btn = document.getElementById('inboxBtn');
  btn.disabled = true;
  btn.innerHTML = 'পাঠানো হচ্ছে…';
  try {
    const res = await fetch(\`\${API}/send_video\`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: tg?.initData || '', video_id: currentVideoId }),
    });
    const data = await res.json();
    if (data.ok) {
      const video = videos.find(v => v.id === currentVideoId);
      if (video) { video.locked = true; video.locked_until = data.locked_until; }
      renderFeed(); closeAdModal();
      showToast('✅ ভিডিওটি আপনার ইনবক্সে পাঠানো হয়েছে!');
      tg?.HapticFeedback?.notificationOccurred('success');
    } else if (data.locked) {
      const video = videos.find(v => v.id === currentVideoId);
      if (video) { video.locked = true; video.locked_until = data.locked_until; }
      renderFeed(); closeAdModal();
      showToast(data.error);
    } else {
      btn.disabled = false;
      btn.innerHTML = \`\${ICON_DOWNLOAD} ইনবক্সে পাঠান\`;
      showToast(data.error || 'Something went wrong.');
    }
  } catch (e) {
    btn.disabled = false;
    btn.innerHTML = \`\${ICON_DOWNLOAD} ইনবক্সে পাঠান\`;
    showToast('Network error. Try again.');
  }
}

loadCategories();
loadVideos();
</script>
</body>
</html>`;
}
