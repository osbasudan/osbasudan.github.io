'use strict';
/* المكتبة وصفحة الكتاب (الخط الزمني) ونافذة معلومات الكتاب */

const bookYear = (p) => { const m = String(p.info.year || '').match(/-?\d+/); return m ? +m[0] : null; };
const categoriesOf = (list) => {
  const m = new Map();
  list.forEach((p) => { const c = String(p.info.category || '').trim(); if (c) m.set(c, (m.get(c) || 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'));
};
const SORTS = { name: 'الاسم', category: 'التصنيف', year: 'سنة الكتاب', rating: 'التقييم', last: 'آخر قراءة', progress: 'نسبة التقدّم' };
const SORT_DIR = { name: 1, category: 1, year: 1, rating: -1, last: -1, progress: -1 };
/* «أقرؤه الآن»: الكتب التي بين يديك هذه الأيام، من بين كل ما بدأته */
const isNow = (p) => !!p.info.now && p.info.status !== 'read';
function setNow(p, on) {
  if (on) { p.info.now = true; if (p.info.status !== 'reading') p.info.status = 'reading'; p.info.started ||= todayIso(); } else delete p.info.now;
  scheduleSave(p);
}
const bookPill = (p) => (isNow(p) ? `<span class="pill now">${icon('play')}أقرؤه الآن</span>` : statusPill(p.info.status));

function libraryList() {
  const s = vc();
  const status = s.libStatus || 'all';
  const cat = s.libCat || '';
  const q = norm(s.libQ || '');
  let list = books();
  if (status === 'now') list = list.filter(isNow);
  else if (status !== 'all') list = list.filter((p) => p.info.status === status);
  if (cat) list = list.filter((p) => String(p.info.category || '').trim() === cat);
  if (q) list = list.filter((p) => norm([p.name, p.info.author, p.info.category, p.info.publisher].join(' ')).includes(q));
  const key = SORTS[s.libSort] ? s.libSort : 'last';
  const dir = s.libDir || SORT_DIR[key];
  const cmpName = (a, b) => a.name.localeCompare(b.name, 'ar');
  const val = {
    name: () => 0,
    category: (p) => String(p.info.category || ''),
    year: (p) => bookYear(p),
    rating: (p) => +p.info.rating || 0,
    last: (p) => lastRead(p) || 0,
    progress: (p) => progressOf(p).pct,
  }[key];
  list.sort((a, b) => {
    if (key === 'name') return dir * cmpName(a, b);
    const va = val(a), vb = val(b);
    const ea = va === null || va === '', eb = vb === null || vb === '';
    if (ea !== eb) return ea ? 1 : -1;   // الفارغ في الآخر دائماً
    const c = typeof va === 'string' ? va.localeCompare(vb, 'ar') : va - vb;
    return c ? dir * c : cmpName(a, b);
  });
  return list;
}

function renderLibrary() {
  const s = vc();
  const all = books();
  const counts = { all: all.length, now: 0, reading: 0, want: 0, read: 0 };
  all.forEach((p) => { counts[p.info.status] = (counts[p.info.status] || 0) + 1; if (isNow(p)) counts.now++; });
  const cats = categoriesOf(all);
  if (s.libCat && !cats.some(([c]) => c === s.libCat)) s.libCat = '';
  const list = libraryList();
  const view = s.libView || 'grid';
  const key = SORTS[s.libSort] ? s.libSort : 'last';
  const dir = s.libDir || SORT_DIR[key];
  const tab = (k, label) => `<button type="button" class="tab ${((s.libStatus || 'all') === k) ? 'on' : ''}" data-status="${k}">${label}<span class="cnt">${nf(counts[k] || 0)}</span></button>`;
  $('#main').innerHTML = `
    <header class="hero lib">
      <div class="hero-art" style="background-image:url(library.jpg)"></div>
      <div class="hero-text"><h1>المكتبة</h1>
        <p>${all.length ? `${booksWord(all.length)} · ${nf(counts.now)} أقرؤها الآن · ${nf(counts.reading)} بدأتها · ${nf(counts.read)} مقروءة` : 'كل كتاب تضيفه يبدأ يومياته هنا'}</p></div>
      <div class="hero-act"><button class="btn primary" id="btnAddBook">${icon('plus')}كتاب جديد</button></div>
    </header>
    <div class="toolbar">
      <div class="tabs">${tab('all', 'الكل')}${tab('now', 'أقرؤه الآن')}${tab('reading', 'أقرؤه')}${tab('want', 'أريد قراءته')}${tab('read', 'مقروء')}</div>
      <div class="tb-right">
        <label class="search">${icon('search')}<input type="search" id="libQ" placeholder="ابحث بالعنوان أو المؤلف" value="${esc(s.libQ || '')}" autocomplete="off"></label>
        <select id="libCat" class="sel" title="التصنيف"><option value="">كل التصنيفات</option>${cats.map(([c, n]) => `<option value="${esc(c)}" ${s.libCat === c ? 'selected' : ''}>${esc(c)} (${nf(n)})</option>`).join('')}</select>
        <div class="sortbox">${icon('sort')}<select id="libSort" class="sel bare" title="ترتيب">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <button type="button" class="icon-btn" id="libDir" title="${dir > 0 ? 'تصاعدي' : 'تنازلي'}">${icon(dir > 0 ? 'up' : 'down')}</button></div>
        <div class="seg small" id="libView"><button type="button" data-v="grid" class="${view === 'grid' ? 'on' : ''}" title="شبكة">${icon('grid')}</button><button type="button" data-v="list" class="${view === 'list' ? 'on' : ''}" title="قائمة">${icon('list')}</button></div>
      </div>
    </div>
    <div id="libBody">${list.length ? (view === 'grid' ? libGrid(list) : libRows(list)) : libEmpty(all.length)}</div>`;
  const h = $('#main');
  h.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-status]'); if (b) { s.libStatus = b.dataset.status; scheduleSave(); renderLibrary(); } });
  $('#libCat').addEventListener('change', (e) => { s.libCat = e.target.value; scheduleSave(); renderLibrary(); });
  $('#libSort').addEventListener('change', (e) => { s.libSort = e.target.value; s.libDir = SORT_DIR[e.target.value]; scheduleSave(); renderLibrary(); });
  $('#libDir').addEventListener('click', () => { s.libDir = -dir; scheduleSave(); renderLibrary(); });
  $('#libView').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { s.libView = b.dataset.v; scheduleSave(); renderLibrary(); } });
  $('#libQ').addEventListener('input', (e) => {
    s.libQ = e.target.value;
    const l = libraryList();
    $('#libBody').innerHTML = l.length ? ((s.libView || 'grid') === 'grid' ? libGrid(l) : libRows(l)) : libEmpty(all.length);
  });
  $('#btnAddBook').addEventListener('click', () => addBook());
  $('#libBody').addEventListener('click', (e) => {
    const lg = e.target.closest('[data-log]');
    if (lg) { e.stopPropagation(); return logDialog(byId(lg.dataset.log)); }
    const rd = e.target.closest('[data-read]');
    if (rd) { e.stopPropagation(); return openReader(byId(rd.dataset.read)); }
    if (e.target.closest('#btnAddBook2')) return addBook();
    if (e.target.closest('#btnClearF')) { s.libStatus = 'all'; s.libCat = ''; s.libQ = ''; scheduleSave(); return renderLibrary(); }
    const it = e.target.closest('[data-book]');
    if (it) go({ name: 'book', id: it.dataset.book });
  });
}
function lastLine(p) {
  const lr = lastRead(p);
  const g = progressOf(p);
  if (p.info.status === 'read') return `<span>${icon('check')}أنهيته ${p.info.finished ? relDay(isoToTs(p.info.finished)) : ''}</span>`;
  if (lr) return `<span>${icon('clock')}آخر قراءة: ${relDay(lr)}</span>`;
  if (p.info.status === 'want') return '<span class="mut">في قائمة الانتظار</span>';
  return g.page ? '' : '<span class="mut">لم تبدأ بعد</span>';
}
function progLine(p) {
  const g = progressOf(p);
  if (p.info.status === 'read') return `${bar(100, 'done')}<div class="pl"><span>مقروء</span>${g.total ? `<span>${nf(g.total)} ص</span>` : ''}</div>`;
  if (p.info.status === 'want' && !g.page) return `${bar(0)}<div class="pl"><span class="mut">${g.total ? `${nf(g.total)} صفحة` : '—'}</span></div>`;
  return `${bar(g.pct)}<div class="pl"><span>ص ${nf(g.page)}${g.total ? ` من ${nf(g.total)}` : ''}</span>${g.total ? `<b>${g.pct}%</b>` : ''}</div>`;
}
function libGrid(list) {
  return `<div class="bgrid">${list.map((p) => `
    <article class="bcard" data-book="${p.id}" tabindex="0">
      ${coverHTML(p)}
      <div class="bc-body">
        <div class="bc-top">${bookPill(p)}${p.sheets.length ? `<span class="pill sum" title="له ملخص">${icon('desk')}ملخص</span>` : ''}</div>
        <h3 dir="auto">${esc(p.name)}</h3>
        <div class="by" dir="auto">${esc(p.info.author || '—')}</div>
        <div class="meta">${p.info.category ? `<span class="cat">${esc(p.info.category)}</span>` : ''}${p.info.year ? `<span>${esc(p.info.year)}</span>` : ''}${+p.info.rating ? starsHTML(p.info.rating) : ''}</div>
        <div class="prog">${progLine(p)}</div>
        <div class="bc-foot">${lastLine(p)}${canRead(p) ? `<button type="button" class="mini-log" data-read="${p.id}" title="اقرأ ملف الكتاب">${icon('open')}اقرأ</button>` : ''}${p.info.status !== 'read' ? `<button type="button" class="mini-log" data-log="${p.id}" title="سجّل قراءة">${icon('plus')}سجّل</button>` : ''}</div>
      </div>
    </article>`).join('')}</div>`;
}
function libRows(list) {
  return `<div class="brows">
    <div class="br head"><span></span><span>الكتاب</span><span>التصنيف</span><span>السنة</span><span>التقييم</span><span>التقدّم</span><span>آخر قراءة</span><span></span></div>
    ${list.map((p) => { const lr = lastRead(p); return `
    <div class="br" data-book="${p.id}" tabindex="0">
      ${coverHTML(p, 'xs')}
      <span class="bt"><b dir="auto">${esc(p.name)}</b><small dir="auto">${esc(p.info.author || '')}</small></span>
      <span>${p.info.category ? `<span class="cat">${esc(p.info.category)}</span>` : '<span class="mut">—</span>'}</span>
      <span>${esc(p.info.year || '—')}</span>
      <span>${+p.info.rating ? starsHTML(p.info.rating) : '<span class="mut">—</span>'}</span>
      <span class="prog">${progLine(p)}</span>
      <span class="mut">${lr ? relDay(lr) : '—'}</span>
      <span class="br-acts">${canRead(p) ? `<button type="button" class="mini-log" data-read="${p.id}" title="اقرأ ملف الكتاب">${icon('open')}</button>` : ''}${isNow(p) ? `<span class="pill now" title="أقرؤه الآن">${icon('play')}</span>` : ''}${p.info.status !== 'read' ? `<button type="button" class="mini-log" data-log="${p.id}">${icon('plus')}سجّل</button>` : statusPill('read')}</span>
    </div>`; }).join('')}</div>`;
}
function libEmpty(any) {
  if (any && vc().libStatus === 'now' && !vc().libCat && !vc().libQ) return `<div class="empty"><h3>لا كتب تقرؤها الآن</h3><p>افتح كتاباً تقرؤه هذه الأيام واضغط زر أقرؤه الآن في صفحته، فيظهر هنا.</p></div>`;
  if (any) return `<div class="empty"><h3>لا كتب تطابق هذا الاختيار</h3><p>جرّب تصنيفاً آخر أو امسح البحث.</p><button class="btn" id="btnClearF">اعرض كل الكتب</button></div>`;
  return `<div class="empty big"><img src="library.jpg" alt=""><h3>مكتبتك فارغة</h3><p>أضف أول كتاب تقرؤه لتبدأ يومياتك.</p><button class="btn primary" id="btnAddBook2">${icon('plus')}أضف كتاباً</button></div>`;
}

/* ================= صفحة الكتاب ================= */
function bookTimeline(p) {
  const items = [];
  const log = logOf(p);
  const sessions = (p.sessions || []).slice().sort((a, b) => a.at - b.at);
  const startTs = isoToTs(p.info.started) || (log[0] && log[0].at) || 0;
  if (!startTs || dayKey(p.created) < dayKey(startTs)) items.push({ at: p.created, kind: 'added' });
  if (startTs) items.push({ at: startTs, kind: 'start', ord: 1 });
  const byDay = new Map();
  let prev = 0;
  log.forEach((x) => {
    const it = { at: x.at, kind: 'read', from: prev, to: x.page, delta: Math.max(0, x.page - prev), back: x.page < prev, notes: [], ord: 2 };
    prev = Math.max(prev, x.page);
    byDay.set(dayKey(x.at), it);
  });
  sessions.forEach((ss) => {
    const it = byDay.get(dayKey(ss.at));
    if (it) { if (ss.note) it.notes.push(ss); } else if (ss.note) items.push({ at: ss.at, kind: 'note', notes: [ss], ord: 2 });
  });
  // أيام بلا تقدّم ولا ملاحظات لا تظهر
  byDay.forEach((it) => { if (it.delta || it.back || it.notes.length) items.push(it); });
  const fin = isoToTs(p.info.finished);
  if (p.info.status === 'read') items.push({ at: fin || (log.length ? log[log.length - 1].at : p.updated), kind: 'finish', ord: 3 });
  items.sort((a, b) => startOfDay(a.at) - startOfDay(b.at) || (a.ord || 0) - (b.ord || 0) || a.at - b.at);
  return items;
}
function timelineHTML(p) {
  const items = bookTimeline(p);
  const S0 = p.sheets;
  const stageName = (ss) => {
    const S = S0.find((x) => x.id === ss.sheetId);
    if (!S) return null;
    const i = S.stages.findIndex((x) => x.id === ss.stageId);
    return i < 0 ? null : stageTitle(S, S.stages[i], i);
  };
  let month = '';
  let h = '';
  items.forEach((it) => {
    const d = new Date(it.at);
    const mk = `${d.getFullYear()}-${d.getMonth()}`;
    if (mk !== month) {
      month = mk;
      const hj = hijriOf(it.at);
      h += `<li class="tl-month"><span>${GMONTHS[d.getMonth()]} ${d.getFullYear()}</span><small>${HMONTHS[hj.m - 1]} ${hj.y} هـ</small></li>`;
    }
    const date = `<time title="${esc(hijriText(it.at))}">${WEEKDAYS[d.getDay()]} ${d.getDate()} ${GMONTHS[d.getMonth()]}</time>`;
    const notes = (it.notes || []).map((ss) => {
      const sn = ss.stageId ? stageName(ss) : null;
      return `<div class="tl-note" dir="auto"><p>${esc(ss.note)}</p>
        <div class="tn-foot">${sn ? `<button type="button" class="link" data-goStage="${ss.sheetId}|${ss.stageId}">${icon('link')}في الملخص: ${esc(sn)}</button>`
          : p.sheets.length ? `<button type="button" class="link" data-attach="${ss.id}">${icon('plus')}أضفها إلى قسم من الملخص</button>` : ''}
          <button type="button" class="link mut" data-delSession="${ss.id}" title="احذف الملاحظة">${icon('x')}</button></div></div>`;
    }).join('');
    if (it.kind === 'added') h += `<li class="tl-i k-added"><span class="dot"></span><div>${date}<b>أُضيف إلى المكتبة</b></div></li>`;
    if (it.kind === 'start') h += `<li class="tl-i k-start"><span class="dot">${icon('play')}</span><div>${date}<b>بدأتُ القراءة</b></div></li>`;
    if (it.kind === 'read') h += `<li class="tl-i k-read"><span class="dot"></span><div>${date}<b>${it.delta ? `قرأت ${pagesWord(it.delta)}` : it.back ? 'صحّحت الموضع' : 'جلسة قراءة'}</b><span class="rng">${it.delta ? `${it.from ? `من ص ${nf(it.from)} ` : ''}إلى ص ${nf(it.to)}` : `عند ص ${nf(it.to)}`}</span>${notes}</div></li>`;
    if (it.kind === 'note') h += `<li class="tl-i k-note"><span class="dot">${icon('note')}</span><div>${date}<b>ملاحظة</b>${notes}</div></li>`;
    if (it.kind === 'finish') h += `<li class="tl-i k-finish"><span class="dot">${icon('flag')}</span><div>${date}<b>أنهيت الكتاب</b>${+p.info.rating ? starsHTML(p.info.rating) : ''}</div></li>`;
  });
  if (p.info.status !== 'read') {
    h += `<li class="tl-i k-now"><span class="dot"></span><div><time>اليوم</time><b>${p.info.status === 'want' && !progressOf(p).page ? 'لم تبدأ بعد' : 'تابع القراءة'}</b>
      <button type="button" class="btn primary sm" data-act="log">${icon('plus')}سجّل قراءة اليوم</button></div></li>`;
  }
  return `<ol class="timeline">${h}</ol>`;
}
function renderBook(id) {
  const p = byId(id);
  if (!p || p.deletedAt) return go({ name: 'library' });
  const g = progressOf(p);
  const log = logOf(p);
  const days = dailyPages([p]).size;
  const st = p.sheets[0] ? sheetStats(p.sheets[0]) : null;
  const tp = tplById(p.template);
  const startTs = isoToTs(p.info.started) || (log[0] && log[0].at);
  const endTs = isoToTs(p.info.finished);
  const span = startTs ? Math.max(1, Math.round(((endTs || Date.now()) - startTs) / DAY) + 1) : 0;
  const info = [['المؤلف', p.info.author], ['التصنيف', p.info.category], ['سنة الكتاب', p.info.year], ['عدد الصفحات', p.info.pages && nf(toNum(p.info.pages))], ['الناشر', p.info.publisher],
    ['بدأت', p.info.started && gregText(isoToTs(p.info.started))], ['أنهيت', p.info.finished && gregText(isoToTs(p.info.finished))],
    ['القراءة الأخيرة حتى الصفحة', p.reading && +p.reading.page ? nf(+p.reading.page) : '']].filter(([, v]) => filled(v));
  $('#main').innerHTML = `
    <div class="crumbs"><button class="link" data-act="back">${icon('back')}المكتبة</button></div>
    <section class="book-head card">
      ${coverHTML(p, 'lg')}
      <div class="bh-main">
        <div class="bh-pills">${bookPill(p)}${p.info.category ? `<span class="cat">${esc(p.info.category)}</span>` : ''}</div>
        <h1 dir="auto">${esc(p.name)}</h1>
        <div class="by" dir="auto">${esc(p.info.author || '')}</div>
        <div class="bh-rate">${starsHTML(p.info.rating, true)}<span class="hint">${+p.info.rating ? '' : 'قيّم الكتاب'}</span></div>
        <div class="bh-prog">${bar(g.pct, 'lg')}<div class="pl"><span>${p.info.status === 'read' ? 'مقروء بالكامل' : g.page ? `ص ${nf(g.page)}${g.total ? ` من ${nf(g.total)}` : ''}` : 'لم تبدأ بعد'}</span>${g.total ? `<b>${g.pct}%</b>` : ''}</div></div>
        <div class="bh-acts">
          ${p.info.status !== 'read' ? `<button class="btn primary" data-act="log">${icon('plus')}سجّل قراءة اليوم</button>` : `<button class="btn" data-act="log">${icon('note')}سجّل ملاحظة</button>`}
          ${canRead(p) ? `<button class="btn" data-act="read">${icon('open')}اقرأ${p.reading && p.reading.page > 1 ? ` · ص ${nf(p.reading.page)}` : ''}</button>` : ''}
          <button class="btn" data-act="summary">${icon('desk')}${p.sheets.length ? 'افتح الملخص' : 'لخّص الكتاب'}</button>
          ${p.info.status !== 'read' ? `<button class="btn ${isNow(p) ? 'now-on' : ''}" data-act="now" title="${isNow(p) ? 'أزله من قائمة أقرؤه الآن' : 'ضعه في قائمة أقرؤه الآن في المكتبة'}">${icon(isNow(p) ? 'check' : 'play')}أقرؤه الآن</button>` : ''}
          <button class="btn ghost" data-act="edit">${icon('pen')}المعلومات</button>
          <select class="sel" id="bkStatus" title="حالة القراءة">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${p.info.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <button class="icon-btn danger" data-act="delete" title="احذف الكتاب">${icon('trash')}</button>
        </div>
      </div>
      <div class="bh-kpis">
        <div><b>${nf(days)}</b><span>أيام القراءة</span></div>
        <div><b>${nf((p.sessions || []).filter((x) => x.note).length)}</b><span>ملاحظات اليوميات</span></div>
        <div><b>${span ? nf(span) : '—'}</b><span>${p.info.status === 'read' ? 'يوماً حتى أنهيته' : 'يوماً منذ بدأت'}</span></div>
      </div>
    </section>
    <div class="book-cols">
      <section class="card tl-card">
        <div class="card-h"><h2>يوميات الكتاب</h2><span class="hint">من البداية إلى اليوم</span></div>
        ${timelineHTML(p)}
      </section>
      <aside class="book-side">
        <section class="card">
          <div class="card-h"><h2>الملخص</h2></div>
          ${st ? `<div class="sum-mini">${ring(st.pct, 64, 7, st.pct + '%')}<div><b>${esc(tp ? tp.name : 'ملخص')}</b>
              <div class="hint">مكتوب ${nf(st.answered)} من ${nf(st.total)}${st.done ? ` · مكتمل ${nf(st.done)}` : ''}</div></div></div>
              <button class="btn wide" data-act="summary">${icon('desk')}افتح الملخص</button>`
            : `<p class="hint">لخّص الكتاب بنموذج يناسبه: بالفصول، أو بالمسائل، أو سيرة… وما تكتبه من ملاحظات عند تسجيل القراءة يُضاف إلى أقسامه.</p>
              <button class="btn wide primary-soft" data-act="summary">${icon('plus')}لخّص الكتاب</button>`}
        </section>
        ${pdfCardHTML(p)}
        ${quotesCardHTML(p)}
        <section class="card">
          <div class="card-h"><h2>التفاصيل</h2><button class="link" data-act="edit">تعديل</button></div>
          ${info.length ? `<dl class="facts">${info.map(([k, v]) => `<dt>${k}</dt><dd dir="auto">${esc(v)}</dd>`).join('')}</dl>` : '<p class="hint">لا تفاصيل بعد.</p>'}
          ${filled(p.info.note) ? `<p class="bk-note" dir="auto">${esc(p.info.note)}</p>` : ''}
        </section>
        <section class="card">
          <div class="card-h"><h2>التعليقات</h2><span class="hint">${nf(p.comments.length)}</span></div>
          <div class="cm-new"><textarea id="cmText" rows="2" dir="auto" placeholder="اكتب رأيك في الكتاب…"></textarea><button class="btn sm" data-act="comment">أضف</button></div>
          <div class="cm-list">${p.comments.slice().sort((a, b) => b.at - a.at).map((c) => `
            <div class="cm"><p dir="auto">${esc(c.text)}</p><div class="cm-f"><time>${gregText(c.at)}</time><button class="link mut" data-delComment="${c.id}" title="احذف">${icon('x')}</button></div></div>`).join('') || '<p class="hint">لا تعليقات بعد.</p>'}</div>
        </section>
      </aside>
    </div>`;
  const m = $('#main');
  autoGrowAll(m);
  m.onclick = async (e) => {
    const a = e.target.closest('[data-act]');
    const star = e.target.closest('[data-star]');
    if (star) { const v = +star.dataset.star; p.info.rating = p.info.rating === v ? 0 : v; scheduleSave(p); return renderBook(id); }
    const at = e.target.closest('[data-attach]');
    if (at) return attachDialog(p, p.sessions.find((x) => x.id === at.dataset.attach));
    const gs = e.target.closest('[data-goStage]');
    if (gs) { const [sh, stg] = gs.dataset.gostage.split('|'); return openSummary(p, { sheetId: sh, stageId: stg }); }
    const ds = e.target.closest('[data-delSession]');
    if (ds) {
      if (!(await confirmBox('حذف هذه الملاحظة من اليوميات؟', 'لا يتغيّر سجل الصفحات، وما أضيف منها إلى الملخص يبقى فيه.'))) return;
      p.sessions = p.sessions.filter((x) => x.id !== ds.dataset.delsession); scheduleSave(p); return renderBook(id);
    }
    const dc = e.target.closest('[data-delComment]');
    if (dc) { if (!(await confirmBox('حذف التعليق؟'))) return; p.comments = p.comments.filter((c) => c.id !== dc.dataset.delcomment); scheduleSave(p); return renderBook(id); }
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'back') go({ name: 'library' });
    if (act === 'log') logDialog(p);
    if (act === 'summary') p.sheets.length ? openSummary(p) : summarizeBook(p);
    if (act === 'read') openReader(p);
    if (act === 'now') { const on = !isNow(p); setNow(p, on); renderBook(id); toast(on ? 'أضيف إلى قائمة أقرؤه الآن' : 'أزيل من قائمة أقرؤه الآن'); }
    if (act === 'pdfAttach') attachPdf(p);
    if (act === 'pdfRemove') removePdf(p);
    if (act === 'pdfExt') openPdfExternal(p);
    if (act === 'edit') { if (await bookDialog(p)) renderBook(id); }
    if (act === 'delete') deleteProject(p);
    if (act === 'comment') {
      const t = $('#cmText').value.trim();
      if (!t) return $('#cmText').focus();
      p.comments.push({ id: uid(), at: Date.now(), text: t }); scheduleSave(p); renderBook(id); toast('أضيف التعليق');
    }
  };
  $('#bkStatus').addEventListener('change', (e) => {
    const v = e.target.value;
    p.info.status = v;
    if (v === 'read') { p.info.finished ||= todayIso(); p.info.started ||= todayIso(); delete p.info.now; }
    if (v === 'reading') p.info.started ||= todayIso();
    if (v === 'want') delete p.info.now;
    scheduleSave(p); renderBook(id);
  });
  $('#cmText').addEventListener('input', (e) => autoGrow(e.target));
}
function autoGrowAll(root) { $$('textarea', root).forEach(autoGrow); }

/* ================= إضافة كتاب وتعديل معلوماته ================= */
function readImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, 640 / img.height);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function urlToCover(url) {
  if (!url || !hasApi()) return null;
  let d = null;
  try { d = await pywebview.api.fetch_image(url); } catch { d = null; }
  if (!d) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 640 / img.height);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(null);
    img.src = d;
  });
}
const catOptions = () => categoriesOf(books()).map(([c]) => `<option value="${esc(c)}">`).join('');

async function bookDialog(p, opts = {}) {
  const fresh = !p;
  const I = p ? { ...p.info } : { status: 'want' };
  let cover = I.cover || '';
  const v = (k) => esc(I[k] ?? '');
  /* ملف PDF: يُرفع إلى اسم مؤقت، ولا يُنقل إلى الكتاب إلا عند الحفظ */
  const canPdf = api.has('attach_pdf') && api.has('move_pdf');
  const tmpId = 'tmp' + uid() + uid();
  const oldPdf = p && p.info.pdf ? p.info.pdf : null;
  let newPdf = null, dropPdf = false;
  const res = await modal({
    title: fresh ? 'كتاب جديد' : 'معلومات الكتاب',
    size: 'wide',
    body: `<div class="bk-form">
      <div class="bf-cover"><div id="bfCov" class="bf-cov">${cover ? `<img src="${esc(cover)}" alt="">` : titleTileHTML(p ? p.name : (opts.name || 'كتاب جديد'), I.author, 'fill')}</div>
        <button type="button" class="btn sm ghost" id="bfPick">اختر صورة</button>
        <button type="button" class="link mut" id="bfRm" ${cover ? '' : 'hidden'}>أزل الغلاف</button>
        <input type="file" id="bfFile" accept="image/*" hidden></div>
      <div class="bf-fields">
        <div class="row-title"><label class="f grow">عنوان الكتاب<input id="bfName" dir="auto" value="${p ? esc(p.name) : esc(opts.name || '')}" placeholder="مثال: الأيام"></label>
          ${hasApi() ? `<button type="button" class="btn ghost" id="bfOnline">${icon('globe')}ابحث في الإنترنت</button>` : ''}</div>
        ${canPdf ? `<div class="f">ملف الكتاب (PDF)<div class="bf-pdf" id="bfPdf"></div></div>` : ''}
        <div class="grid2">
          <label class="f">المؤلف<input id="bfAuthor" dir="auto" value="${v('author')}"></label>
          <label class="f">التصنيف<input id="bfCat" dir="auto" list="catList" value="${v('category')}"><datalist id="catList">${catOptions()}</datalist></label>
          <label class="f">سنة الكتاب<input id="bfYear" dir="auto" value="${v('year')}" placeholder="مثال: 1929 أو 774 هـ"></label>
          <label class="f">عدد الصفحات<input id="bfPages" type="number" min="0" value="${v('pages')}"></label>
          <label class="f">الناشر<input id="bfPub" dir="auto" value="${v('publisher')}"></label>
          <label class="f">الحالة<select id="bfStatus">${Object.entries(STATUS).map(([k, t]) => `<option value="${k}" ${I.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <label class="f">تاريخ البدء<input id="bfStart" type="date" value="${v('started')}"></label>
          <label class="f">تاريخ الإنهاء<input id="bfEnd" type="date" value="${v('finished')}"></label>
        </div>
        <div class="f">التقييم <span id="bfStars">${starsHTML(I.rating, true)}</span></div>
        <label class="f">نبذة أو ملاحظة<textarea id="bfNote" rows="2" dir="auto">${v('note')}</textarea></label>
      </div></div>`,
    buttons: [{ label: fresh ? 'أضف إلى المكتبة' : 'احفظ', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: '#bfName',
    onOpen: () => {
      let rating = +I.rating || 0;
      const setCover = (c) => {
        cover = c || '';
        $('#bfCov').innerHTML = cover ? `<img src="${esc(cover)}" alt="">` : titleTileHTML($('#bfName').value.trim() || 'كتاب جديد', $('#bfAuthor').value.trim(), 'fill');
        $('#bfRm').hidden = !cover;
      };
      const tile = () => { if (!cover) $('#bfCov').innerHTML = titleTileHTML($('#bfName').value.trim() || 'كتاب جديد', $('#bfAuthor').value.trim(), 'fill'); };
      $('#bfName').addEventListener('input', tile);
      const pdfBox = () => {
        if (!canPdf) return;
        const f = newPdf || (!dropPdf && oldPdf);
        $('#bfPdf').innerHTML = f
          ? `<div class="pdf-f">${icon('pdf')}<div><b dir="auto" title="${esc(f.name)}">${esc(f.name)}</b><small>${[f.pages ? pagesWord(f.pages) : '', sizeText(f.size)].filter(Boolean).join(' · ')}</small></div>
              <span class="spacer"></span><button type="button" class="link" data-pf="pick">${icon('swap')}استبدال</button><button type="button" class="link mut" data-pf="rm">${icon('trash')}إزالة</button></div>`
          : `<button type="button" class="bf-up" data-pf="pick">${icon('pdf')}<span><b>ارفع الكتاب PDF</b><small>يحتفظ البرنامج بنسخة منه لتقرأه داخله ويُحفظ موضعك</small></span></button>`;
      };
      pdfBox();
      $('#bfPdf')?.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-pf]'); if (!b) return;
        if (b.dataset.pf === 'rm') {
          if (newPdf) { newPdf = null; try { await pywebview.api.remove_pdf(tmpId); } catch { /* */ } } else dropPdf = true;
          return pdfBox();
        }
        b.disabled = true;
        const r = await pickPdf(tmpId);
        b.disabled = false;
        if (!r) return;
        newPdf = r; dropPdf = false;
        const fill = (id, val) => { if (val && !$(id).value.trim()) $(id).value = val; };
        const fileTitle = String(r.name || '').replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim();
        fill('#bfName', r.title && !/^(untitled|microsoft word|document)/i.test(r.title) ? r.title : fileTitle);
        fill('#bfAuthor', r.author);
        fill('#bfPages', r.pages ? String(r.pages) : '');
        $('#bfName').classList.remove('bad');
        if (!cover && r.cover) setCover(r.cover); else tile();
        pdfBox();
      });
      $('#bfAuthor').addEventListener('input', tile);
      $('#bfPick').onclick = () => $('#bfFile').click();
      $('#bfFile').onchange = async () => { const f = $('#bfFile').files[0]; if (f) { try { setCover(await readImage(f)); } catch { toast('تعذّرت قراءة الصورة'); } } };
      $('#bfRm').onclick = () => setCover('');
      $('#bfStars').onclick = (e) => { const s = e.target.closest('[data-star]'); if (!s) return; rating = rating === +s.dataset.star ? 0 : +s.dataset.star; $('#bfStars').innerHTML = starsHTML(rating, true); };
      $('#bfOnline')?.addEventListener('click', async () => {
        const r = await onlineSearch($('#bfName').value, $('#bfAuthor').value);
        if (!r) return;
        const set = (id, val) => { if (val && !$(id).value.trim()) $(id).value = val; };
        if (r.title) $('#bfName').value = r.title;
        set('#bfAuthor', r.author); set('#bfCat', r.category); set('#bfYear', r.year); set('#bfPages', r.pages); set('#bfPub', r.publisher); set('#bfNote', r.description);
        if (r.cover) { toast('جارٍ تنزيل الغلاف…', 6000); const c = await urlToCover(r.cover); if (c) setCover(c); $('#toast').hidden = true; }
      });
      modal.validate = () => { if (!$('#bfName').value.trim()) { $('#bfName').focus(); $('#bfName').classList.add('bad'); return false; } return true; };
      modal.read = () => ({
        name: $('#bfName').value.trim(),
        info: { author: $('#bfAuthor').value.trim(), category: $('#bfCat').value.trim(), year: $('#bfYear').value.trim(), pages: $('#bfPages').value.trim(),
          publisher: $('#bfPub').value.trim(), status: $('#bfStatus').value, started: $('#bfStart').value, finished: $('#bfEnd').value, rating, note: $('#bfNote').value.trim(), cover },
      });
    },
  });
  if (res !== 'ok') {
    if (newPdf) { try { await pywebview.api.remove_pdf(tmpId); } catch { /* */ } }
    return null;
  }
  const d = modal.read();
  if (d.info.status === 'read') { d.info.finished ||= todayIso(); }
  if (d.info.status === 'reading') d.info.started ||= todayIso();
  if (fresh) {
    p = normalizeProject({ id: uid(), type: 'books', name: d.name, template: '', created: Date.now(), info: d.info, comments: [], sheets: [], progress: { page: 0, log: [] }, sessions: [] });
    store.projects.push(p);
  } else {
    p.name = d.name;
    Object.assign(p.info, d.info);
  }
  if (newPdf) {
    let ok = false;
    try { ok = await pywebview.api.move_pdf(tmpId, p.id); } catch { ok = false; }
    if (ok) applyPdf(p, newPdf); else toast('تعذّر حفظ ملف PDF؛ أرفقه من صفحة الكتاب', 5000);
  } else if (dropPdf && oldPdf) {
    try { await pywebview.api.remove_pdf(p.id); } catch { /* */ }
    delete p.info.pdf;
  }
  scheduleSave(p);
  return p;
}

/* بحث عن الكتاب في الإنترنت (داخل البرنامج فقط) */
async function onlineSearch(title, author) {
  let results = [];
  let picked = null;
  await modal({
    title: 'ابحث عن الكتاب في الإنترنت',
    size: 'wide',
    noEnter: true,
    body: `<div class="row-title"><label class="f grow">العنوان أو المؤلف<input type="search" id="osQ" dir="auto" value="${esc([title, author].filter(Boolean).join(' '))}"></label>
      <button type="button" class="btn primary" id="osGo">${icon('search')}ابحث</button></div>
      <div class="hint" id="osSt">اكتب العنوان ثم اضغط «ابحث».</div><div class="os-list" id="osList"></div>`,
    buttons: [{ label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: '#osQ',
    onOpen: () => {
      const go2 = async () => {
        const q = $('#osQ').value.trim(); if (!q) return;
        $('#osSt').textContent = 'جارٍ البحث…'; $('#osList').innerHTML = '';
        try {
          const r = JSON.parse(await pywebview.api.search_books(q, 'ar'));
          results = r.results || [];
          $('#osSt').textContent = results.length ? `وجدت ${nf(results.length)} نتيجة؛ اختر الكتاب.` : r.failed >= r.sources ? 'تعذّر الاتصال بالإنترنت.' : 'لا نتائج.';
          $('#osList').innerHTML = results.map((x, i) => `<button type="button" class="os" data-i="${i}">
            <span class="im">${titleTileHTML(x.title, x.author, 'fill')}${x.cover ? `<img src="${esc(x.cover)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>
            <span><b dir="auto">${esc(x.title)}</b><small dir="auto">${esc([x.author, x.publisher, x.year, x.pages ? x.pages + ' ص' : ''].filter(Boolean).join(' · '))}</small></span></button>`).join('');
        } catch (err) { $('#osSt').textContent = 'تعذّر البحث: ' + (err && err.message ? err.message : err); }
      };
      $('#osGo').onclick = go2;
      $('#osQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go2(); } });
      $('#osList').onclick = (e) => { const b = e.target.closest('.os'); if (b) { picked = results[+b.dataset.i]; modal.close('pick'); } };
      if ($('#osQ').value.trim()) go2();
    },
  });
  return picked;
}

/* بعد إضافة كتاب: ماذا بعد؟ */
async function addBook(name) {
  const p = await bookDialog(null, { name });
  if (!p) return;
  const r = await modal({
    title: 'أضيف الكتاب إلى مكتبتك',
    size: 'wide',
    body: `<div class="next-head">${coverHTML(p, 'sm')}<div><b dir="auto">${esc(p.name)}</b><div class="hint" dir="auto">${esc(p.info.author || '')}</div></div></div>
      <p class="hint">ماذا تريد أن تفعل الآن؟</p>
      <div class="choices ${api.has('attach_pdf') ? 'four' : 'three'}">
        <button type="button" data-c="log">${icon('clock')}<b>سجّل التقدّم</b><span>الصفحة التي وصلت إليها، مع ملاحظة اليوم</span></button>
        <button type="button" data-c="comment">${icon('note')}<b>أضف تعليقاً</b><span>رأيك في الكتاب أو سبب اختيارك له</span></button>
        <button type="button" data-c="summary">${icon('desk')}<b>لخّص الكتاب</b><span>اختر نموذجاً: بالفصول، بالمسائل، سيرة…</span></button>
        ${canRead(p) ? `<button type="button" data-c="read">${icon('open')}<b>اقرأ الكتاب الآن</b><span>افتح ملف PDF داخل البرنامج؛ يُحفظ موضعك</span></button>`
          : api.has('attach_pdf') ? `<button type="button" data-c="pdf">${icon('pdf')}<b>إرفاق ملف PDF</b><span>يحتفظ البرنامج بنسخة منه لتقرأه هنا ويُحفظ موضعك</span></button>` : ''}
      </div>`,
    buttons: [{ label: 'لاحقاً', value: 'later', cls: 'ghost' }],
    onOpen: () => { $('#modalBody .choices').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) modal.close(b.dataset.c); }; },
  });
  go({ name: 'book', id: p.id });
  if (r === 'log') logDialog(p);
  if (r === 'comment') setTimeout(() => { const t = $('#cmText'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); } }, 60);
  if (r === 'summary') summarizeBook(p);
  if (r === 'pdf') { const a = await attachPdf(p); if (a) openReader(p); }
  if (r === 'read') openReader(p);
}

/* الحذف إلى السلة */
async function deleteProject(p) {
  const what = p.type === 'books' ? `الكتاب «${p.name}»` : `«${p.name}»`;
  if (!(await confirmBox(`نقل ${what} إلى سلة المحذوفات؟`, 'يبقى في السلة 30 يوماً ويمكنك استعادته.', 'انقل إلى السلة'))) return;
  p.deletedAt = Date.now();
  scheduleSave(p);
  toast('نُقل إلى سلة المحذوفات');
  go({ name: p.type === 'books' ? 'library' : 'desk' });
}
