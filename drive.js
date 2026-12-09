'use strict';
/* حصيف على الجوال (آيفون وغيره): واجهة حصيف نفسها، تقرأ بياناتك وتحفظها في مجلد «Haseef - حصيف»
   على Google Drive مباشرة، وهو المجلد نفسه الذي يستعمله حصيف على الكمبيوتر.

   - الدخول: تحويل إلى صفحة Google ثم العودة برمز دخول صالح ساعة (لا كلمة مرور ولا مفتاح سري هنا).
     إذا انتهى الرمز جُدّد بهدوء عند الحاجة، وما لم يُحفظ بعدُ يُحفظ على الجهاز حتى يعود.
   - تقوم هذه الطبقة مقام واجهة بايثون في نسخة الكمبيوتر (pywebview.api): load و save وأمثالهما،
     فيعمل الباقي كما هو، ومنه كشف تعديلات الجهاز الآخر والدمج (sync.js).
   - ما يحتاج الكمبيوتر (ملفات PDF والتعرّف الضوئي والتصدير إلى Word) لا يظهر هنا. */

window.HASEEF_WAIT = true;

const GD = {
  token: null, exp: 0, hint: '', name: '',
  fileId: null, version: null,
  demo: /[?&]demo\b/.test(location.search),
};
const GD_FOLDER = 'Haseef - حصيف';
const GD_SCOPE = 'https://www.googleapis.com/auth/drive';
const GD_LS = { tok: 'haseef.gd.token', hint: 'haseef.gd.hint', state: 'haseef.gd.state', pending: 'haseef.gd.pending', lang: 'haseef.lang', backup: 'haseef.gd.backup' };
const gdCfg = () => window.HASEEF_CONFIG || {};
const gdHere = () => location.origin + location.pathname.replace(/index\.html$/, '');

/* ---------- الدخول ---------- */
function gdSignIn(silent) {
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem(GD_LS.state, state);
  const p = new URLSearchParams({
    client_id: gdCfg().clientId, redirect_uri: gdHere(), response_type: 'token',
    scope: GD_SCOPE, state, include_granted_scopes: 'true',
  });
  if (silent) p.set('prompt', 'none');
  if (GD.hint) p.set('login_hint', GD.hint);
  location.replace('https://accounts.google.com/o/oauth2/v2/auth?' + p);
}
/* العودة من صفحة Google: الرمز في عنوان الصفحة بعد # */
function gdTakeToken() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has('access_token') && !h.has('error')) return null;
  history.replaceState(null, '', gdHere() + location.search);
  const want = localStorage.getItem(GD_LS.state);
  localStorage.removeItem(GD_LS.state);
  if (h.get('state') !== want) return 'state';
  if (h.has('error')) return h.get('error');
  GD.token = h.get('access_token');
  GD.exp = Date.now() + (+h.get('expires_in') || 3600) * 1000 - 120000;
  localStorage.setItem(GD_LS.tok, JSON.stringify({ t: GD.token, exp: GD.exp }));
  return null;
}
function gdRestoreToken() {
  GD.hint = localStorage.getItem(GD_LS.hint) || '';
  if (GD.token) return;
  try {
    const x = JSON.parse(localStorage.getItem(GD_LS.tok) || 'null');
    if (x && x.t && x.exp > Date.now()) { GD.token = x.t; GD.exp = x.exp; }
  } catch { /* */ }
}
const gdValid = () => !!GD.token && Date.now() < GD.exp;
function gdSignOut() {
  const t = GD.token;
  [GD_LS.tok, GD_LS.hint, GD_LS.pending].forEach((k) => localStorage.removeItem(k));
  if (t) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST', mode: 'no-cors' }).catch(() => {});
  location.replace(gdHere());
}
/* انتهت صلاحية الدخول أثناء العمل: يُحفظ ما لم يُرفع بعدُ على الجهاز، ثم يُجدَّد الدخول ويُكمل */
function gdRenew(pendingText) {
  if (pendingText) localStorage.setItem(GD_LS.pending, JSON.stringify({ text: pendingText, version: GD.version, at: Date.now() }));
  gdSignIn(!!GD.hint);
  return new Promise(() => {});   // الصفحة تنتقل الآن
}

/* ---------- Google Drive ---------- */
async function gd(path, opt = {}) {
  if (!gdValid()) throw Object.assign(new Error('auth'), { auth: true });
  const url = path.startsWith('http') ? path : 'https://www.googleapis.com/drive/v3/' + path;
  const r = await fetch(url, { ...opt, cache: 'no-store', headers: { Authorization: 'Bearer ' + GD.token, ...(opt.headers || {}) } });
  if (r.status === 401) { GD.exp = 0; throw Object.assign(new Error('auth'), { auth: true }); }
  if (!r.ok) throw new Error('Google Drive: ' + r.status);
  return r;
}
const gdQ = (q, fields) => gd('files?' + new URLSearchParams({ q, fields: `files(${fields})`, spaces: 'drive', pageSize: '20' })).then((r) => r.json()).then((j) => j.files || []);
const gdMeta = () => gd(`files/${GD.fileId}?fields=version,modifiedTime`).then((r) => r.json());

/* مجلد حصيف وملف بياناته: المجلد الذي فيه data.json، والأحدث إن تعدد */
async function gdFind() {
  try {
    const me = await gd('about?fields=user(emailAddress,displayName)').then((r) => r.json());
    GD.hint = (me.user && me.user.emailAddress) || '';
    GD.name = (me.user && me.user.displayName) || '';
    if (GD.hint) localStorage.setItem(GD_LS.hint, GD.hint);
  } catch (e) { if (e.auth) throw e; }
  const folders = await gdQ(`name = '${GD_FOLDER}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, 'id');
  let best = null;
  for (const f of folders) {
    const files = await gdQ(`'${f.id}' in parents and name = 'data.json' and trashed = false`, 'id,version,modifiedTime');
    files.forEach((x) => { if (!best || x.modifiedTime > best.modifiedTime) best = x; });
  }
  if (!best) throw Object.assign(new Error('nofolder'), { nofolder: true, folders: folders.length });
  GD.fileId = best.id;
  GD.version = best.version;
}

/* ---------- البحث عن الكتب في الإنترنت (مثل نسخة الكمبيوتر: Google Books و Open Library) ---------- */
const gdClean = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const gdYear = (s) => ((String(s || '').match(/\d{3,4}/) || [''])[0]);
async function gdSearchBooks(q, lang) {
  const out = [], errors = [];
  const google = async () => {
    const j = await fetch('https://www.googleapis.com/books/v1/volumes?' + new URLSearchParams({ q, maxResults: '12', printType: 'books' })).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    (j.items || []).forEach((it) => {
      const v = it.volumeInfo || {}, im = v.imageLinks || {};
      let cover = im.thumbnail || im.smallThumbnail || '';
      if (cover) cover = cover.replace('http://', 'https://').replace('&edge=curl', '').replace(/zoom=\d/, 'zoom=1');
      const isbn = ((v.industryIdentifiers || []).find((x) => x.type === 'ISBN_13' || x.type === 'ISBN_10') || {}).identifier || '';
      out.push({ source: 'Google Books', title: gdClean((v.title || '') + (v.subtitle ? ': ' + v.subtitle : '')), author: (v.authors || []).join(lang === 'ar' ? '، ' : ', '),
        publisher: gdClean(v.publisher), year: gdYear(v.publishedDate), pages: v.pageCount || '', category: (v.categories || []).join(' / '),
        description: gdClean(v.description).slice(0, 1500), isbn, cover });
    });
  };
  const openlib = async () => {
    const j = await fetch('https://openlibrary.org/search.json?' + new URLSearchParams({ q, limit: '12', fields: 'title,subtitle,author_name,publisher,first_publish_year,number_of_pages_median,subject,isbn,cover_i' })).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    (j.docs || []).forEach((d) => out.push({ source: 'Open Library', title: gdClean((d.title || '') + (d.subtitle ? ': ' + d.subtitle : '')), author: (d.author_name || []).slice(0, 3).join(', '),
      publisher: (d.publisher || [''])[0], year: String(d.first_publish_year || ''), pages: d.number_of_pages_median || '', category: (d.subject || []).slice(0, 3).join(', '),
      description: '', isbn: (d.isbn || [''])[0], cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '' }));
  };
  for (const [name, fn] of [['Google Books', google], ['Open Library', openlib]]) {
    try { await fn(); } catch (e) { errors.push(`${name}: ${e.message || e}`); }
  }
  const seen = new Set(), uniq = [];
  out.forEach((r) => {
    const k = r.title.toLowerCase().replace(/\W+/g, '') + '|' + r.author.toLowerCase().replace(/\W+/g, '').slice(0, 12);
    if (!r.title || seen.has(k)) return;
    seen.add(k); uniq.push(r);
  });
  uniq.sort((a, b) => (a.cover ? 0 : 1) - (b.cover ? 0 : 1));
  return { results: uniq.slice(0, 20), errors, failed: errors.length, sources: 2 };
}
async function gdFetchImage(url) {
  const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  if (!['books.google.com', 'books.googleusercontent.com', 'covers.openlibrary.org', 'archive.org'].some((h) => host === h || host.endsWith('.' + h))) return null;
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) return null;
    const b = await r.blob();
    if (b.size < 1200 || !b.type.startsWith('image/')) return null;
    return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); });
  } catch { return null; }
}

/* ---------- ما يقوم مقام واجهة الكمبيوتر ---------- */
const gdApi = {
  async load() {
    const m = await gdMeta();
    const text = await gd(`files/${GD.fileId}?alt=media`).then((r) => r.text());
    GD.version = m.version;
    // تعديلات لم تُرفع قبل تجديد الدخول: تُستعاد، وإن تغيّر الملف من جهاز آخر في الأثناء سُئل المستخدم عند الحفظ
    const pend = (() => { try { return JSON.parse(localStorage.getItem(GD_LS.pending) || 'null'); } catch { return null; } })();
    if (pend && pend.text) {
      GD.version = pend.version || GD.version;
      GD.pendingSave = true;
      return pend.text;
    }
    return text;
  },
  async save(text, force) {
    JSON.parse(text);
    if (!gdValid()) return gdRenew(text);
    try {
      const m = await gdMeta();
      if (!force && m.version !== GD.version) return 'conflict';
      const j = await gd(`https://www.googleapis.com/upload/drive/v3/files/${GD.fileId}?uploadType=media&fields=version,modifiedTime`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: text,
      }).then((r) => r.json());
      GD.version = j.version;
      localStorage.removeItem(GD_LS.pending);
      return true;
    } catch (e) {
      if (e.auth) return gdRenew(text);
      throw e;
    }
  },
  async sync_info() {
    return JSON.stringify({ dir: 'Google Drive / ' + GD_FOLDER, local: '', synced: true, device: 'iPhone', missing: null, clouds: [], other: null });
  },
  async sync_poll() {
    if (!gdValid()) return false;
    const m = await gdMeta();
    return m.version !== GD.version;
  },
  async sync_backup(text) {
    try { localStorage.setItem(GD_LS.backup, text); } catch { /* */ }
    return true;
  },
  async search_books(q, lang) { return JSON.stringify(await gdSearchBooks(q, lang)); },
  async fetch_image(url) { return gdFetchImage(url); },
};

/* نسخة تجريبية للتجربة على الكمبيوتر فقط (?demo): بيانات من demo.json، والحفظ في ذاكرة المتصفح */
const gdDemoApi = {
  ...gdApi,
  async load() { return localStorage.getItem('haseef.demo') || fetch('demo.json', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)); },
  async save(text) { JSON.parse(text); localStorage.setItem('haseef.demo', text); return true; },
  async sync_poll() { return false; },
};

/* ---------- شاشة الدخول ---------- */
function gdGate(kind, detail) {
  const b = $('#boot');
  const logo = '<span class="gate-mark"><svg class="ic" viewBox="0 0 24 24"><path d="M3 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0zM12 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0z"/></svg></span>';
  const msg = {
    signin: '<p>سجّل الدخول بحساب Google الذي ربطت به حصيف على الكمبيوتر، ليقرأ بياناتك من مجلد «Haseef - حصيف» في Google Drive.</p>',
    denied: '<p class="gate-err">لم يكتمل الدخول. حاول مرة أخرى، ووافق على السماح لحصيف بالوصول إلى Google Drive.</p>',
    nofolder: '<p class="gate-err">لم أجد مجلد «Haseef - حصيف» وفيه بياناتك في Google Drive هذا الحساب.</p><p class="hint">على الكمبيوتر: افتح حصيف، ثم «المزامنة» واضغط «اربط بـ Google Drive». وتأكد أنك سجّلت الدخول هنا بالحساب نفسه.</p>',
    net: '<p class="gate-err">تعذّر الاتصال بـ Google Drive. تأكد من الإنترنت ثم حاول مرة أخرى.</p>',
    setup: '<p class="gate-err">لم يُضبط مفتاح الدخول إلى Google لهذه النسخة بعد (config.js).</p>',
  }[kind] || '';
  const btns = kind === 'setup' ? '' : kind === 'nofolder' || kind === 'net'
    ? `<button type="button" class="btn primary gate-btn" data-gate="retry">حاول مرة أخرى</button>${kind === 'nofolder' ? '<button type="button" class="btn ghost gate-btn" data-gate="out">ادخل بحساب آخر</button>' : ''}`
    : `<button type="button" class="btn primary gate-btn" data-gate="in"><span class="g-logo">G</span>تسجيل الدخول بـ Google</button>`;
  b.className = 'boot gate';
  b.innerHTML = `<div class="gate-card">${logo}<h1>حصيف</h1><p class="gate-sub">رفيقك في القراءة والتلخيص</p>${msg}${detail ? `<p class="hint" dir="ltr" data-noi18n>${esc(detail)}</p>` : ''}<div class="gate-btns">${btns}</div></div>`;
  b.hidden = false;
  b.onclick = (e) => {
    const x = e.target.closest('[data-gate]');
    if (!x) return;
    if (x.dataset.gate === 'in') gdSignIn(false);
    else if (x.dataset.gate === 'out') { GD.hint = ''; gdSignOut(); }
    else location.reload();
  };
}
function gdReady(apiObj) {
  const go = () => {   // بعد تحميل كل ملفات الصفحة (ومنها mobile.js)
    window.pywebview = { api: apiObj };
    window.dispatchEvent(new Event('pywebviewready'));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}

async function gdStart() {
  const lang = localStorage.getItem(GD_LS.lang);
  if (lang && lang !== 'ar') { try { await applyLang(lang, true); } catch { /* */ } }
  if (GD.demo) return gdReady(gdDemoApi);
  if (!gdCfg().clientId) return gdGate('setup');
  const err = gdTakeToken();
  gdRestoreToken();
  if (!gdValid()) {
    if (err === 'interaction_required' || err === 'login_required' || err === 'consent_required') return gdGate('signin');
    if (err) return gdGate('denied', err === 'access_denied' ? '' : err);
    if (GD.hint) return gdSignIn(true);   // دخل من قبل: تجديد بهدوء دون سؤال
    return gdGate('signin');
  }
  $('#boot').textContent = 'جارٍ فتح بياناتك من Google Drive…';
  try { await gdFind(); } catch (e) {
    if (e.auth) return GD.hint ? gdSignIn(true) : gdGate('signin');
    if (e.nofolder) return gdGate('nofolder');
    return gdGate('net', e.message);
  }
  gdReady(gdApi);
  if (GD.pendingSave !== undefined || localStorage.getItem(GD_LS.pending)) {
    // تعديلات حُفظت على الجهاز قبل تجديد الدخول: تُرفع الآن
    const t = setInterval(() => { if (typeof store !== 'undefined' && store) { clearInterval(t); saveNow(); } }, 300);
  }
}

/* لغة الواجهة تُحفظ على الجهاز لتظهر شاشة الدخول بها */
const gdApplyLang0 = applyLang;
applyLang = async function (code, initial) {   // eslint-disable-line no-global-assign
  try { localStorage.setItem(GD_LS.lang, code); } catch { /* */ }
  return gdApplyLang0(code, initial);
};

/* نافذة «المزامنة» في الجوال: الحساب المتصل وتسجيل الخروج */
syncDialog = async function () {   // eslint-disable-line no-global-assign
  const r = await modal({
    title: 'متصل بـ Google Drive',
    body: `<div class="sync-box">${icon('cloud')}<div><p>بياناتك تُقرأ وتُحفظ مباشرة في مجلد «${GD_FOLDER}» على Google Drive، فتصل إلى حصيف على الكمبيوتر.</p>
      ${GD.hint ? `<p class="sync-path" dir="ltr" data-noi18n>${esc(GD.hint)}</p>` : ''}
      <p class="hint">لا تعدّل الكتاب نفسه على الجهازين في الوقت نفسه. وإن حدث سألك حصيف قبل الحفظ.</p></div></div>`,
    size: 'small',
    buttons: [{ label: 'تم', value: 'ok', cls: 'primary' }, { label: 'تسجيل الخروج', value: 'out', cls: 'ghost' }],
  });
  if (r === 'out' && await confirmBox('تسجيل الخروج؟', 'تبقى بياناتك في Google Drive كما هي، وتحتاج إلى الدخول مرة أخرى لفتحها هنا.', 'اخرج')) {
    try { await saveNow(); } catch { /* */ }
    gdSignOut();
  }
};

gdStart();
