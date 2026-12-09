'use strict';
/* يوميات القراءة — الأساس: أدوات، أيقونات، البيانات والحفظ، النوافذ، وحسابات القراءة */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 864e5;
const VKEY = 'haseef';

/* ---------- أيقونات خطية بسيطة للأزرار ---------- */
const ICONS = {
  today: '<path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/><circle cx="12" cy="12" r="4"/>',
  books: '<path d="M4 5h4v14H4zM10 5h4v14h-4zM16 6l3.5-1 3 13.5-3.5 1z"/>',
  desk: '<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
  stats: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  back: '<path d="M9 5l7 7-7 7"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.4-5.4 3.6-8.4.4 1.9 1.4 3 2.6 3.6C11.9 7 13 4.6 15.2 3c-.3 2.6.6 4.5 1.9 6.1 1.1 1.4 1.4 2.8 1.4 4.9C18.5 18.1 15.9 21 12 21z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  note: '<path d="M4 5h16v11H10l-4 3.5V16H4z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  sort: '<path d="M8 4v16M8 20l-3.5-3.5M8 20l3.5-3.5M16 20V4M16 4l-3.5 3.5M16 4l3.5 3.5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  export: '<path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/>',
  series: '<path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  topic: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  study: '<path d="M12 4l9 4.5-9 4.5-9-4.5z"/><path d="M6.5 10.8v4.4c3.2 2.4 7.8 2.4 11 0v-4.4M21 8.5v5"/>',
  open: '<path d="M3 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0zM12 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0z"/>',
  star: '<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
  restore: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6.2 3M4 4v4h4"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l5-5 4 4 2-2 3 3"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 7.4 9.06 4.75 4.75 0 0 0 7 18.5z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  dots: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  expand: '<path d="M7 10l5-5 5 5M7 14l5 5 5-5"/>',
  collapse: '<path d="M7 5l5 5 5-5M7 19l5-5 5 5"/>',
  toc: '<path d="M9 6h11M9 12h11M13 18h7M4.5 6h.01M4.5 12h.01M8.5 18h.01"/>',
  focus: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="2.5"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  word: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M8.5 11l1.3 5 1.7-4 1.7 4 1.3-5"/>',
  html: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M10.5 11.5L8.5 14l2 2.5M13.5 11.5l2 2.5-2 2.5"/>',
  template: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M9 9v11"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M8.5 17v-4h1.3a1.2 1.2 0 010 2.4H8.5M13 13v4h.8a2 2 0 000-4z"/>',
  zin: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>',
  zout: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5"/>',
  fit: '<path d="M4 12h16M4 12l3-3M4 12l3 3M20 12l-3-3M20 12l-3 3"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  quote: '<path d="M10 7H6a2 2 0 0 0-2 2v3h5v5H4M20 7h-4a2 2 0 0 0-2 2v3h5v5h-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
  lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
};
const icon = (n, cls = '') => `<svg class="ic i-${n} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- الأرقام والتواريخ ---------- */
const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
function norm(s) {   // يستعمله dates.js أيضاً
  return String(s ?? '')
    .replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d])
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
const toNum = (v) => { const n = parseInt(norm(v), 10); return Number.isFinite(n) ? n : 0; };
const nf = (n) => Number(n || 0).toLocaleString('en-US');
const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const startOfDay = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
const keyToTs = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WD_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const GMONTHS = GM.ar;
const HMONTHS = HM.ar;
function hijriOf(ts) {
  const d = new Date(ts);
  return convertDate({ cal: 'g', y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }, 'h');
}
const gregText = (ts) => { const d = new Date(ts); return `${d.getDate()} ${GMONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const hijriText = (ts) => formatDate(hijriOf(ts));
const shortDate = (ts) => { const d = new Date(ts); const y = d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear(); return `${d.getDate()} ${GMONTHS[d.getMonth()]}${y}`; };
const timeText = (ts) => { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function relDay(ts) {
  if (!ts) return '';
  const diff = Math.round((startOfDay() - startOfDay(ts)) / DAY);
  if (diff <= 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  if (diff === 2) return 'قبل يومين';
  if (diff <= 10) return `قبل ${diff} أيام`;
  if (diff < 30) return `قبل ${diff} يوماً`;
  return shortDate(ts);
}
const isoToTs = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
const todayIso = () => dayKey(Date.now());
function plural(n, one, two, few, many) {   // صيغ العدد بالعربية
  if (n === 0) return `لا ${many}`;
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${nf(n)} ${few}`;
  return `${nf(n)} ${many}`;
}
const pagesWord = (n) => (!n ? 'لا صفحات' : n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : n >= 3 && n <= 10 ? `${nf(n)} صفحات` : `${nf(n)} صفحة`);
const daysWord = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n >= 3 && n <= 10 ? `${nf(n)} أيام` : `${nf(n)} يوماً`);
const booksWord = (n) => (!n ? 'لا كتب' : n === 1 ? 'كتاب واحد' : n === 2 ? 'كتابان' : n >= 3 && n <= 10 ? `${nf(n)} كتب` : `${nf(n)} كتاباً`);

/* ---------- النماذج ---------- */
const TYPES = ['books', 'series', 'topics', 'studies'];
const TYPE_INFO = {
  books: { name: 'ملخصات الكتب', one: 'ملخص كتاب', icon: 'open', desc: 'لخّص كتاباً من مكتبتك فصلاً فصلاً أو بالأفكار.' },
  series: { name: 'السلاسل', one: 'سلسلة', icon: 'series', desc: 'دروس ومحاضرات وبودكاست: حلقة بعد حلقة.' },
  topics: { name: 'المواضيع', one: 'موضوع', icon: 'topic', desc: 'موضوع تجمع جوانبه من مصادر مختلفة.' },
  studies: { name: 'الدراسات', one: 'دراسة', icon: 'study', desc: 'خطة بحث أو دراسة علمية تتقدّم قسماً قسماً.' },
};
const STATUS = { reading: 'أقرؤه', want: 'أريد قراءته', read: 'مقروء' };
const LEVELS = ['stage', 'event', 'row'];
/* «ورقة فارغة»: أبسط هيكل ممكن، قسم ← نقطة ← ملاحظة */
const BLANK_TPL = {
  id: 'blank', type: 'books', also: ['series', 'topics', 'studies'], name: 'ورقة فارغة',
  desc: 'قسم ونقطة وملاحظة فقط؛ تبني ما تشاء بلا نموذج.', units: ['قسم', 'نقطة'],
  cols: [{ title: 'القسم', level: 'stage', role: 'stage', width: 200 }, { title: 'النقطة', level: 'event', width: 320 }, { title: 'الملاحظة', level: 'row', width: 360 }],
  seed: [],
};
const tplById = (id) => TEMPLATES.find((x) => x.id === id) || (store && store.templates.find((x) => x.id === id)) || (id === 'blank' ? BLANK_TPL : undefined);
const templatesOf = (type) => [...TEMPLATES.filter((x) => x.type === type || (x.also || []).includes(type)),
  ...(store ? store.templates.filter((x) => x.type === type) : [])];
const myTemplatesOf = (type) => (store ? store.templates.filter((x) => x.type === type) : []);
const buildColumns = (tp) => tp.cols.map((c) => ({ ...c, id: uid() }));
const newRow = () => ({ id: uid(), cells: {} });
const newEvent = () => ({ id: uid(), cells: {}, rows: [newRow()] });
const newStage = () => ({ id: uid(), cells: {}, events: [newEvent()] });
function sheetFromTpl(title, tp) {
  const columns = buildColumns(tp);
  const S = { id: uid(), title, columns, stages: [newStage()] };
  if (Array.isArray(tp.units) && tp.units.length === 2) S.units = tp.units.slice();   // حقل إضافي: يبقى اسم الوحدتين ولو حُذف النموذج
  if (tp.seed && tp.seed.length) {
    S.stages = tp.seed.map((vals) => {
      const st = newStage();
      vals.forEach((k, j) => { if (k && columns[j]) st.cells[columns[j].id] = k; });
      return st;
    });
  }
  return S;
}

/* ---------- تنظيف البيانات (متوافق مع البرنامج الأصلي) ---------- */
function normalizeProject(p) {
  p = p && typeof p === 'object' ? p : {};
  p.id ||= uid();
  p.type = TYPES.includes(p.type) ? p.type : 'books';
  p.name = String(p.name || '').trim() || (p.type === 'books' ? 'كتاب بلا عنوان' : 'بلا عنوان');
  p.created ||= Date.now();
  p.updated ||= p.created;
  p.info = p.info && typeof p.info === 'object' ? p.info : {};
  if (p.type === 'books' && !STATUS[p.info.status]) p.info.status = 'reading';
  p.comments = Array.isArray(p.comments) ? p.comments.filter((c) => c && typeof c === 'object') : [];
  p.comments.forEach((c) => { c.id ||= uid(); c.at ||= p.created; c.text = String(c.text ?? ''); });
  if (p.quotes !== undefined) p.quotes = Array.isArray(p.quotes) ? p.quotes.filter((q) => q && q.text) : [];
  if (p.progress && typeof p.progress === 'object') {
    p.progress.log = Array.isArray(p.progress.log) ? p.progress.log.filter((x) => x && x.at).sort((a, b) => a.at - b.at) : [];
    p.progress.page = +p.progress.page || 0;
  }
  if (p.sessions !== undefined) p.sessions = Array.isArray(p.sessions) ? p.sessions.filter((x) => x && x.at) : [];
  if (!Array.isArray(p.sheets)) p.sheets = [];
  if (!p.sheets.length && p.type !== 'books') {
    const tp = tplById(p.template) || templatesOf(p.type)[0] || TEMPLATES[0];
    p.sheets = [sheetFromTpl(p.name, tp)];
  }
  p.sheets.forEach((S) => {
    S.id ||= uid(); S.title ||= p.name;
    if (!Array.isArray(S.columns) || !S.columns.length) S.columns = buildColumns(tplById(p.template) || TEMPLATES[0]);
    S.columns.forEach((c) => { c.id ||= uid(); c.title = String(c.title ?? ''); c.level = LEVELS.includes(c.level) ? c.level : 'row'; c.width ||= 200; });
    S.stages = Array.isArray(S.stages) ? S.stages : [];
    S.stages.forEach((s) => {
      s.id ||= uid(); s.cells ||= {};
      if (!Array.isArray(s.events) || !s.events.length) s.events = [newEvent()];
      s.events.forEach((e) => {
        e.id ||= uid(); e.cells ||= {};
        if (!Array.isArray(e.rows) || !e.rows.length) e.rows = [newRow()];
        e.rows.forEach((r) => { r.id ||= uid(); r.cells ||= {}; });
      });
    });
  });
  p.active = p.sheets.length ? clamp(p.active | 0, 0, p.sheets.length - 1) : 0;
  return p;
}
function normalizeStore(s) {
  if (!s || typeof s !== 'object') s = {};
  if (Array.isArray(s.sheets) && !s.projects) s = { projects: [{ name: 'مشروعي', type: 'series', template: 'legacy', sheets: s.sheets, active: s.active }] };
  s.version = 2;
  s.settings = s.settings && typeof s.settings === 'object' ? s.settings : {};
  s.settings.vc = s.settings.vc && typeof s.settings.vc === 'object' ? s.settings.vc : {};
  s.templates = Array.isArray(s.templates) ? s.templates.filter((x) => x && x.id && Array.isArray(x.cols)) : [];
  const limit = Date.now() - 30 * DAY;
  s.projects = (Array.isArray(s.projects) ? s.projects : []).map(normalizeProject).filter((p) => !p.deletedAt || p.deletedAt > limit);
  return s;
}

/* ---------- الحفظ ---------- */
let store = null;
let mode = 'browser';
const hasApi = () => mode === 'app';
const api = {
  async load() { return hasApi() ? pywebview.api.load() : localStorage.getItem(VKEY); },
  async save(txt) { return hasApi() ? pywebview.api.save(txt) : localStorage.setItem(VKEY, txt); },
  async original() { if (!hasApi()) return null; try { return await pywebview.api.load_original(); } catch { return null; } },
  async sample() {
    if (hasApi()) return pywebview.api.load_sample();
    try { const r = await fetch('sample.json'); return r.ok ? r.text() : null; } catch { return null; }
  },
  /* بيانات نسخة سابقة (A أو C)؛ لا شيء في المتصفح أو إن لم تكن الدالة موجودة */
  async previous(k) {
    if (!hasApi() || typeof pywebview.api.load_previous !== 'function') return null;
    try { return await pywebview.api.load_previous(k); } catch { return null; }
  },
  has(name) { return hasApi() && typeof pywebview.api[name] === 'function'; },
};
let saveTimer = null;
function setSaveState(s) {
  const el = $('#saveState');
  if (!el) return;
  el.dataset.s = s;
  el.textContent = s === 'saving' ? 'جارٍ الحفظ…' : s === 'error' ? 'تعذّر الحفظ' : 'محفوظ';
  $$('.save-mirror').forEach((m) => { m.dataset.s = s; m.textContent = el.textContent; });
}
function scheduleSave(p) {
  if (p) p.updated = Date.now();
  clearTimeout(saveTimer);
  setSaveState('saving');
  saveTimer = setTimeout(saveNow, 500);
}
async function saveNow() {
  clearTimeout(saveTimer);
  try {
    const r = await api.save(JSON.stringify(store));
    if (r === 'conflict') return syncConflict();   // تغيّر الملف من جهاز آخر (sync.js)
    setSaveState('saved');
  } catch (err) { setSaveState('error'); toast('تعذّر الحفظ: ' + err, 5000); }
}
window.addEventListener('beforeunload', () => { if (saveTimer && store && !hasApi()) { try { localStorage.setItem(VKEY, JSON.stringify(store)); } catch { /* */ } } });

/* ---------- الوصول إلى البيانات ---------- */
const live = () => store.projects.filter((p) => !p.deletedAt);
const books = () => live().filter((p) => p.type === 'books');
const byId = (id) => store.projects.find((p) => p.id === id);
const vc = () => store.settings.vc;

/* ---------- التقدّم والجلسات ---------- */
function progressOf(p) {
  const page = +(p.progress && p.progress.page) || 0;
  const total = toNum(p.info.pages);
  const pct = p.info.status === 'read' ? 100 : total ? clamp(Math.round((page / total) * 100), 0, 100) : 0;
  return { page, total, pct };
}
const logOf = (p) => (p.progress && p.progress.log) || [];
/* آخر قراءة: آخر يوم تقدّمت فيه الصفحات، أو آخر جلسة مسجّلة */
function lastRead(p) {
  let prev = 0, last = 0;
  for (const x of logOf(p)) { if ((+x.page || 0) > prev) last = x.at; prev = Math.max(prev, +x.page || 0); }
  for (const s of p.sessions || []) last = Math.max(last, s.at);
  return last;
}
/* الصفحات المقروءة في كل يوم = الفرق بين صفحتين متتاليتين في السجل */
function dailyPages(list = books()) {
  const map = new Map();
  for (const p of list) {
    let prev = 0;
    for (const x of logOf(p)) {
      const d = Math.max(0, (+x.page || 0) - prev);
      prev = Math.max(prev, +x.page || 0);
      if (!d) continue;
      const k = dayKey(x.at);
      map.set(k, (map.get(k) || 0) + d);
    }
  }
  return map;
}
function streaks(map) {
  const today = startOfDay();
  let cur = 0;
  let t = map.has(dayKey(today)) ? today : addDays(today, -1);
  while (map.has(dayKey(t))) { cur++; t = addDays(t, -1); }
  const keys = [...map.keys()].sort();
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    const ts = keyToTs(k);
    run = prev !== null && Math.round((ts - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = ts;
  }
  return { cur, best, readToday: map.has(dayKey(today)) };
}
const finishedTs = (p) => isoToTs(p.info.finished) || (p.info.status === 'read' && logOf(p).length ? logOf(p)[logOf(p).length - 1].at : 0);

/* ملخص الكتاب: الأقسام وحالتها */
const stageCol = (S) => S.columns.find((c) => c.role === 'stage') || S.columns.find((c) => c.level === 'stage');
const dateColOf = (S) => S.columns.find((c) => c.role === 'date');
const filled = (v) => String(v ?? '').trim() !== '';
function stageTitle(S, s, i) {
  const c = stageCol(S);
  const t = c && s.cells[c.id];
  if (filled(t)) return String(t).trim();
  const d = dateColOf(S);
  if (d && filled(s.cells[d.id])) return String(s.cells[d.id]).trim();
  return `القسم ${i + 1}`;
}
function stageFill(S, s) {   // الحقول المكتوبة في القسم من حقول الأحداث والأسطر
  const cols = S.columns.filter((c) => c.level !== 'stage');
  let n = 0;
  for (const c of cols) {
    const has = s.events.some((e) => (c.level === 'event' ? filled(e.cells[c.id]) : e.rows.some((r) => filled(r.cells[c.id]))));
    if (has) n++;
  }
  return { n, total: cols.length };
}
const stageAnswered = (S, s) => stageFill(S, s).n > 0;
function sheetStats(S) {
  const total = S.stages.length;
  let answered = 0, done = 0, items = 0;
  S.stages.forEach((s) => {
    if (stageAnswered(S, s)) answered++;
    if (s.doneAt) done++;
    items += s.events.filter((e) => Object.values(e.cells).some(filled) || e.rows.some((r) => Object.values(r.cells).some(filled))).length;
  });
  return { total, answered, done, items, pct: total ? Math.round((answered / total) * 100) : 0 };
}
const unitsOf = (p) => {
  const S = p.sheets && (p.sheets[p.active] || p.sheets[0]);
  if (S && Array.isArray(S.units) && S.units.length === 2 && S.units.every(filled)) return S.units;
  const tp = tplById(p.template); return tp && tp.units ? tp.units : ['قسم', 'بند'];
};

/* ---------- النوافذ والرسائل ---------- */
function modal({ title, body, buttons, size, focus, onOpen, noEnter }) {
  return new Promise((resolve) => {
    const back = $('#modalBack');
    $('#modalTitle').innerHTML = title;
    $('#modalBody').innerHTML = body;
    $('#modal').className = 'modal ' + (size || '');
    $('#modalBtns').innerHTML = (buttons || []).map((b, i) => `<button type="button" data-i="${i}" class="btn ${b.cls || ''}">${b.label}</button>`).join('');
    back.hidden = false;
    const close = (v) => {
      if (v === 'ok' && modal.validate && modal.validate() === false) return;
      modal.validate = null;
      back.hidden = true;
      document.removeEventListener('keydown', onKey, true);
      resolve(v);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      if (e.key === 'Enter' && !noEnter && !e.shiftKey && !['TEXTAREA', 'BUTTON'].includes(e.target.tagName) && buttons && buttons.length) { e.preventDefault(); close(buttons[0].value); }
    };
    modal.close = close;
    modal.validate = null;
    document.addEventListener('keydown', onKey, true);
    $('#modalBtns').onclick = (e) => { const b = e.target.closest('button'); if (b) close(buttons[+b.dataset.i].value); };
    $('#modalX').onclick = () => close(null);
    back.onmousedown = (e) => { if (e.target === back) close(null); };
    if (onOpen) onOpen();
    setTimeout(() => { const f = focus ? $(focus) : null; if (f) { f.focus(); if (f.select && f.tagName === 'INPUT' && f.type !== 'number') f.select(); } }, 40);
  });
}
async function confirmBox(msg, hint, label = 'احذف') {
  const r = await modal({ title: esc(msg), body: hint ? `<p class="hint">${esc(hint)}</p>` : '', size: 'small',
    buttons: [{ label, value: 'ok', cls: 'danger' }, { label: 'إلغاء', value: null, cls: 'ghost' }] });
  return r === 'ok';
}
let toastTimer;
/* toast(msg, 3000) أو toast(msg, {ms, action: {label, fn}}) */
function toast(msg, opt = 2800) {
  const o = typeof opt === 'number' ? { ms: opt } : (opt || {});
  const ms = o.ms || 2800;
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${o.action ? `<button type="button" class="toast-act">${esc(o.action.label)}</button>` : ''}`;
  el.hidden = false;
  if (o.action) el.querySelector('.toast-act').onclick = () => { el.hidden = true; o.action.fn(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, o.action ? Math.max(ms, 6000) : ms);
}

/* قائمة منبثقة صغيرة: items = [{label, icon, fn, danger, hint}] أو '-' */
function popMenu(anchor, items) {
  const el = $('#pop');
  el.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button type="button" data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</span></button>`)).join('');
  el.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight;
  let left = r.right - w, top = r.bottom + 6;   // يُحاذى إلى يمين الزر (واجهة عربية)
  if (left < 8) left = Math.min(r.left, innerWidth - w - 8);
  if (top + h > innerHeight - 8) top = r.top - h - 6;
  el.style.left = Math.max(8, left) + 'px';
  el.style.top = Math.max(8, top) + 'px';
  $$('button', el).forEach((b) => { b.onclick = (e) => { e.stopPropagation(); closePop(); items[+b.dataset.i].fn(); }; });
  setTimeout(() => document.addEventListener('mousedown', outsidePop), 0);
}
function outsidePop(e) { if (!e.target.closest('#pop')) closePop(); }
function closePop() { const el = $('#pop'); if (el) el.hidden = true; document.removeEventListener('mousedown', outsidePop); }
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/* مربع نص يكبر مع المحتوى */
function autoGrow(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; }

/* ---------- الغلاف ---------- */
function hashHue(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 360; }
const COVER_TONES = [['#e6dcc6', '#6b5b3e'], ['#dfe7da', '#46604b'], ['#eedbd0', '#7a4b35'], ['#dde3e6', '#45565e'], ['#ece2cf', '#6a5530'], ['#e3dbe6', '#5a4866']];
/* غلاف من العنوان: يظهر حين لا توجد صورة غلاف، بلون هادئ مشتق من العنوان */
function titleTileHTML(title, author, cls = '') {
  const [bg, fg] = COVER_TONES[hashHue(title || '') % COVER_TONES.length];
  const len = String(title || '').length;
  return `<div class="cover plain ${cls} ${len > 38 ? 'long' : len > 18 ? 'mid' : ''}" style="--cb:${bg};--cf:${fg}"><span class="ct" dir="auto">${esc(title || 'كتاب')}</span>${filled(author) ? `<span class="ca" dir="auto">${esc(author)}</span>` : ''}</div>`;
}
function coverHTML(p, cls = '') {
  if (p.info.cover) return `<div class="cover ${cls}"><img src="${esc(p.info.cover)}" alt=""></div>`;
  return titleTileHTML(p.name, p.info.author, cls);
}
const starsHTML = (n, edit) => {
  n = +n || 0;
  let h = '';
  for (let i = 1; i <= 5; i++) h += `<span class="st ${i <= n ? 'on' : ''}" ${edit ? `data-star="${i}" role="button" title="${i} من 5"` : ''}>★</span>`;
  return `<span class="stars ${edit ? 'edit' : ''}">${h}</span>`;
};
const statusPill = (st) => (STATUS[st] ? `<span class="pill s-${st}">${STATUS[st]}</span>` : '');
const ring = (pct, size = 64, stroke = 7, label = '') => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 100) / 100);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rb" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rf" stroke-width="${stroke}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    ${label ? `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle">${label}</text>` : ''}</svg>`;
};
const plusN = (n) => `<bdi dir="ltr">+${nf(n)}</bdi>`;
const bar = (pct, cls = '') => `<div class="pbar ${cls}"><span style="width:${clamp(pct, 0, 100)}%"></span></div>`;
