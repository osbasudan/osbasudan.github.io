'use strict';
/* حصيف: الاقتباسات، تبويبات القراءة، سؤال التقدّم عند الخروج، البحث الشامل، الشرح، والتعريف بالبرنامج */

/* ================= الاقتباسات ================= */
const quotesOf = (p) => (Array.isArray(p.quotes) ? p.quotes : (p.quotes = []));
function allQuotes() {
  const out = [];
  books().forEach((p) => quotesOf(p).forEach((q) => out.push({ p, q })));
  return out.sort((a, b) => b.q.at - a.q.at);
}

async function quoteDialog(p, opts = {}) {
  if (!p) return null;
  const page = +opts.page || (p.reading && +p.reading.page) || progressOf(p).page || '';
  const canText = canRead(p) && api.has('pdf_text');
  const res = await modal({
    title: `<span class="mt-k">اقتباس</span><span class="mt-n" dir="auto">${esc(p.name)}</span>`,
    size: 'wide',
    noEnter: true,
    body: `<label class="f">نص الاقتباس<textarea id="qtText" rows="4" dir="auto" placeholder="${canText ? 'حدّد العبارة من نص الصفحة أدناه، أو اكتبها بنفسك' : 'اكتب العبارة كما وردت في الكتاب'}">${esc(opts.text || '')}</textarea></label>
      <div class="grid2 qt-meta">
        <label class="f">الصفحة<input id="qtPage" type="number" min="1" value="${page || ''}"></label>
        <label class="f"><span>تعليقك <span class="opt">(اختياري)</span></span><input id="qtNote" dir="auto"></label>
      </div>
      ${canText ? `<div class="qt-src-h"><b>نص الصفحة</b><span class="hint">حدّد جزءاً منه بالفأرة فيُنقل إلى الاقتباس</span></div>
        <div class="hint qt-ocr" id="qtOcr" hidden>الصفحة صورة ممسوحة، فقرأ البرنامج نصها آلياً؛ راجع الاقتباس وصحّح ما يلزم.</div>
        <div class="qt-src" id="qtSrc" dir="auto"><span class="hint">جارٍ قراءة نص الصفحة…</span></div>` : ''}`,
    buttons: [{ label: 'احفظ الاقتباس', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: '#qtText',
    onOpen: () => {
      const load = async () => {
        if (!canText) return;
        const n = toNum($('#qtPage').value) || 1;
        const box0 = $('#qtSrc');
        if (box0) box0.innerHTML = '<span class="hint">جارٍ قراءة نص الصفحة…</span>';
        let t = '', ocr = false;
        try { const r = JSON.parse(await pywebview.api.pdf_text(p.id, n)); t = r.text || ''; ocr = !!r.ocr; } catch { t = ''; }
        const box = $('#qtSrc');
        if (!box || toNum($('#qtPage').value) !== n && $('#qtPage').value) return;
        $('#qtOcr').hidden = !ocr;
        box.innerHTML = t ? esc(t).replace(/\n/g, '<br>') : '<span class="hint">لا نص في هذه الصفحة (قد تكون صورة ممسوحة)؛ اكتب الاقتباس بنفسك.</span>';
      };
      load();
      $('#qtPage').addEventListener('change', load);
      const src = $('#qtSrc');
      if (src) src.addEventListener('mouseup', () => {
        const s = String(getSelection() || '').replace(/\s*\n\s*/g, ' ').trim();
        if (s) { $('#qtText').value = s; $('#qtText').classList.remove('bad'); }
      });
      modal.validate = () => {
        if (!$('#qtText').value.trim()) { $('#qtText').focus(); $('#qtText').classList.add('bad'); return false; }
        return true;
      };
      modal.read = () => ({ text: $('#qtText').value.trim(), page: toNum($('#qtPage').value), note: $('#qtNote').value.trim() });
    },
  });
  const v = modal.read && modal.read();
  if (res !== 'ok' || !v || !v.text) return null;
  const q = { id: uid(), at: Date.now(), page: v.page || 0, text: v.text, note: v.note };
  quotesOf(p).push(q);
  scheduleSave(p);
  toast('حُفظ الاقتباس');
  if ($('#reader').hidden) render();
  return q;
}

function quoteHTML(p, q, withBook) {
  return `<figure class="qt" data-qid="${q.id}" data-qb="${p.id}">
    <blockquote dir="auto">${esc(q.text)}</blockquote>
    ${q.note ? `<p class="qt-note" dir="auto">${esc(q.note)}</p>` : ''}
    <figcaption>${withBook ? `<b dir="auto">${esc(p.name)}</b>` : ''}${q.page ? `<span>ص ${nf(q.page)}</span>` : ''}<time>${gregText(q.at)}</time>
      <span class="spacer"></span>
      ${q.page && canRead(p) ? `<button class="link" data-qact="open">${icon('open')}افتح الصفحة</button>` : ''}
      <button class="link mut" data-qact="del" title="احذف الاقتباس">${icon('x')}</button></figcaption>
  </figure>`;
}
function quotesCardHTML(p) {
  const list = quotesOf(p).slice().sort((a, b) => (a.page || 0) - (b.page || 0) || a.at - b.at);
  return `<section class="card qt-card">
    <div class="card-h"><h2>الاقتباسات</h2><span class="hint">${list.length ? nf(list.length) : ''}</span><span class="spacer"></span>
      <button class="link" data-qact="add" data-qb="${p.id}">${icon('plus')}اقتبس</button></div>
    ${list.length ? `<div class="qt-list">${list.map((q) => quoteHTML(p, q)).join('')}</div>`
      : `<p class="hint">${canRead(p) ? 'اضغط «اقتبس» أثناء القراءة لتحفظ عبارة من الصفحة التي أمامك.' : 'احفظ هنا العبارات التي تستوقفك في الكتاب، مع رقم صفحتها.'}</p>`}
  </section>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-qact]');
  if (!b || !store) return;
  const fig = b.closest('[data-qb]');
  const p = byId((fig || b).dataset.qb);
  if (!p) return;
  const act = b.dataset.qact;
  if (act === 'add') return quoteDialog(p);
  const q = quotesOf(p).find((x) => x.id === fig.dataset.qid);
  if (!q) return;
  if (act === 'open') return openReader(p, { page: q.page });
  if (act === 'del') {
    if (!(await confirmBox('حذف هذا الاقتباس؟', q.text.length > 90 ? q.text.slice(0, 90) + '…' : q.text, 'احذف'))) return;
    p.quotes = quotesOf(p).filter((x) => x !== q);
    scheduleSave(p);
    render();
  }
});

/* ================= سؤال التقدّم عند الخروج من القراءة ================= */
async function askProgress(p) {
  if (!p || !p.reading) return;
  const pr = ensureProgress(p);
  const total = toNum(p.info.pages);
  let pg = +p.reading.page || 0;
  if (total) pg = Math.min(pg, total);
  // لا سؤال إن لم يتجاوز المسجَّل، أو سبق أن رفض المستخدم تسجيل هذه الصفحة نفسها
  if (!pg || pg <= (pr.page || 0) || p.reading.declined === pg) return;
  const r = await modal({
    title: 'تسجيل التقدّم',
    size: 'small',
    body: `<div class="ask-prog">${coverHTML(p, 'xs')}<div><b dir="auto">${esc(p.name)}</b>
        <p class="hint">${pr.page ? `آخر تقدّم مسجّل: الصفحة ${nf(pr.page)}` : 'لم تسجّل أي تقدّم لهذا الكتاب بعد'}</p></div></div>
      <p class="ask-q">هل تريد تسجيل الصفحة ${nf(pg)} كتقدّم؟</p>`,
    buttons: [{ label: 'نعم، سجّلها', value: 'ok', cls: 'primary' }, { label: 'لا', value: null, cls: 'ghost' }],
  });
  if (r !== 'ok') { p.reading.declined = pg; scheduleSave(p); return; }
  delete p.reading.declined;
  const res = recordSession(p, { page: pg, note: '' });
  toast(res.finished ? `مبارك! أنهيت «${p.name}»` : `سُجّلت الصفحة ${nf(pg)}`, res.finished ? 4000 : 2800);
}

/* ================= تبويبات القراءة ================= */
const TABS = { list: [], active: 'main' };
const tabBooks = () => TABS.list.map(byId).filter((p) => p && !p.deletedAt && canRead(p));
function saveTabs() { vc().tabs = TABS.list.slice(); scheduleSave(); }
function renderTabs() {
  TABS.list = tabBooks().map((p) => p.id);
  if (TABS.active !== 'main' && !TABS.list.includes(TABS.active)) TABS.active = 'main';
  const el = $('#tabs');
  const show = TABS.list.length > 0;
  el.hidden = !show;
  document.body.classList.toggle('has-tabs', show);
  if (!show) return;
  el.innerHTML = `<button type="button" class="tab main ${TABS.active === 'main' ? 'on' : ''}" data-tab="main" title="حصيف">${icon('home')}<span>حصيف</span></button>
    ${tabBooks().map((p) => `<div class="tab ${TABS.active === p.id ? 'on' : ''}" data-tab="${p.id}" title="${esc(p.name)}" role="button" tabindex="0">
      ${icon('open')}<span dir="auto">${esc(p.name)}</span>${p.reading && p.reading.page ? `<em>ص ${nf(p.reading.page)}</em>` : ''}
      <button type="button" class="tab-x" data-tabx="${p.id}" title="أغلق الكتاب">${icon('x')}</button></div>`).join('')}`;
}
/* فتح كتاب للقراءة في تبويب خاص به (أو الانتقال إلى تبويبه إن كان مفتوحاً) */
async function openReader(p, opts = {}) {
  if (!p) return;
  if (!pdfOK()) return toast('قراءة ملفات PDF متاحة في البرنامج المكتبي فقط');
  if (!TABS.list.includes(p.id)) { TABS.list.push(p.id); saveTabs(); }
  await activateTab(p.id, opts.page);
}
async function activateTab(id, page) {
  if (R.p && !$('#reader').hidden) hideReader();
  if (id === 'main' || !byId(id)) {
    TABS.active = 'main';
    renderTabs();
    render();
    return;
  }
  TABS.active = id;
  renderTabs();
  const ok = await renderReader(byId(id), page);
  if (!ok) { TABS.list = TABS.list.filter((x) => x !== id); saveTabs(); TABS.active = 'main'; renderTabs(); render(); return; }
  renderTabs();
}
async function closeTab(id) {
  const p = byId(id);
  if (TABS.active === id && R.p) saveReading();
  if (p) await askProgress(p);
  TABS.list = TABS.list.filter((x) => x !== id);
  saveTabs();
  if (TABS.active === id) await activateTab('main');
  else { renderTabs(); if (TABS.active === 'main') render(); }
}
function restoreTabs() {
  TABS.list = Array.isArray(vc().tabs) ? vc().tabs.filter((x) => typeof x === 'string') : [];
  TABS.active = 'main';
  renderTabs();
}
document.addEventListener('click', (e) => {
  const x = e.target.closest && e.target.closest('[data-tabx]');
  if (x) { e.stopPropagation(); return closeTab(x.dataset.tabx); }
  const t = e.target.closest && e.target.closest('#tabs [data-tab]');
  if (t && t.dataset.tab !== TABS.active) activateTab(t.dataset.tab);
});
document.addEventListener('auxclick', (e) => {   // زر الفأرة الأوسط يغلق التبويب
  const t = e.button === 1 && e.target.closest && e.target.closest('#tabs [data-tab]');
  if (t && t.dataset.tab !== 'main') { e.preventDefault(); closeTab(t.dataset.tab); }
});

/* ================= البحث الشامل ================= */
const SR = { q: '', scope: 'all', text: null, textQ: '', token: 0, timer: 0 };
const nq = (s) => norm(String(s || '')).toLowerCase();
function hlText(text, q) {
  const t = String(text || '');
  const k = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return k < 0 ? esc(t) : `${esc(t.slice(0, k))}<mark>${esc(t.slice(k, k + q.length))}</mark>${esc(t.slice(k + q.length))}`;
}
/* مقتطف حول موضع الكلمة في نص طويل */
function snip(text, q, n = 70) {
  const t = String(text || '');
  const k = t.toLowerCase().indexOf(q.toLowerCase());
  if (k < 0 || t.length <= n * 2) return t.length > n * 2 ? t.slice(0, n * 2) + '…' : t;
  return (k > n ? '…' : '') + t.slice(Math.max(0, k - n), k + q.length + n) + (k + q.length + n < t.length ? '…' : '');
}
function searchBooks(q) {
  const k = nq(q);
  const fields = [['name', 'العنوان'], ['author', 'المؤلف'], ['category', 'التصنيف'], ['publisher', 'الناشر'], ['note', 'النبذة']];
  const out = [];
  books().forEach((p) => {
    let where = '', text = '';
    for (const [f, label] of fields) {
      const v = f === 'name' ? p.name : p.info[f];
      if (v && nq(v).includes(k)) { where = label; text = v; break; }
    }
    if (!where) {
      const c = p.comments.find((x) => nq(x.text).includes(k));
      if (c) { where = 'التعليقات'; text = c.text; }
    }
    if (!where) {
      const s = (p.sessions || []).find((x) => x.note && nq(x.note).includes(k));
      if (s) { where = 'ملاحظات اليوميات'; text = s.note; }
    }
    if (where) out.push({ p, where, text });
  });
  return out;
}
function searchQuotes(q) {
  const k = nq(q);
  return allQuotes().filter(({ q: x }) => nq(x.text).includes(k) || (x.note && nq(x.note).includes(k)));
}
function renderSearch() {
  const q = SR.q;
  $('#main').innerHTML = `
    <header class="page-h"><div><h1>البحث</h1><p class="hint">ابحث في كتبك، وفي اقتباساتك، وفي نصوص الكتب المرفقة بصيغة PDF.</p></div></header>
    <section class="card sr-bar">
      <form id="srForm" class="sr-form"><label class="search big">${icon('search')}<input type="search" id="srQ" dir="auto" placeholder="اكتب كلمة أو عبارة…" value="${esc(q)}" autocomplete="off"></label></form>
      <div class="seg" id="srScope" role="tablist">${[['all', 'الكل'], ['books', 'الكتب'], ['quotes', 'الاقتباسات'], ['text', 'داخل الكتب (القراءة)']]
        .map(([k, t]) => `<button type="button" data-s="${k}" class="${SR.scope === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    </section>
    <div id="srRes" class="sr-res"></div>`;
  const inp = $('#srQ');
  inp.addEventListener('input', () => {
    SR.q = inp.value.trim();
    clearTimeout(SR.timer);
    SR.timer = setTimeout(() => searchRun(false), 220);
  });
  $('#srForm').onsubmit = (e) => { e.preventDefault(); SR.q = inp.value.trim(); searchRun(true); };
  $('#srScope').onclick = (e) => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    SR.scope = b.dataset.s;
    $$('#srScope button').forEach((x) => x.classList.toggle('on', x === b));
    searchRun(true);
  };
  $('#main').onclick = (e) => {
    const bk = e.target.closest('[data-srbook]');
    if (bk) return go({ name: 'book', id: bk.dataset.srbook });
    const pg = e.target.closest('[data-srpage]');
    if (pg) { const [id, n] = pg.dataset.srpage.split('|'); const p = byId(id); if (p) return canRead(p) && +n ? openReader(p, { page: +n }) : go({ name: 'book', id }); }
  };
  searchRun(false);
  setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 20);
}
/* full: البحث داخل ملفات PDF أيضاً (عند Enter أو تغيير النطاق أو بعد التوقف عن الكتابة) */
function searchRun(full) {
  const box = $('#srRes');
  if (!box) return;
  const q = SR.q;
  const sc = SR.scope;
  if (!q) {
    const nb = books().length, nqts = allQuotes().length, npdf = books().filter(canRead).length;
    box.innerHTML = `<div class="empty"><h3>ماذا تبحث عنه؟</h3><p>في مكتبتك ${booksWord(nb)}، و${nf(nqts)} اقتباساً، و${nf(npdf)} كتاباً بصيغة PDF يمكن البحث في نصوصها.</p></div>`;
    return;
  }
  const parts = [];
  if (sc === 'all' || sc === 'books') {
    const r = searchBooks(q);
    parts.push(`<section class="card sr-sec"><div class="card-h"><h2>${icon('books')}الكتب</h2><span class="hint">${nf(r.length)}</span></div>
      ${r.length ? `<div class="sr-books">${r.slice(0, 60).map(({ p, where, text }) => `<button class="sr-b" data-srbook="${p.id}">${coverHTML(p, 'xs')}
        <span><b dir="auto">${hlText(p.name, q)}</b><small dir="auto">${esc(p.info.author || '')}</small>
        ${where !== 'العنوان' ? `<small class="sr-where"><em>${where}:</em> <span dir="auto">${hlText(snip(text, q, 50), q)}</span></small>` : ''}</span></button>`).join('')}</div>`
      : '<p class="hint">لا كتاب يطابق البحث.</p>'}</section>`);
  }
  if (sc === 'all' || sc === 'quotes') {
    const r = searchQuotes(q);
    parts.push(`<section class="card sr-sec"><div class="card-h"><h2>${icon('quote')}الاقتباسات</h2><span class="hint">${nf(r.length)}</span></div>
      ${r.length ? `<div class="sr-quotes">${r.slice(0, 80).map(({ p, q: x }) => `<button class="sr-q" data-srpage="${p.id}|${x.page || 0}">
        <blockquote dir="auto">${hlText(x.text, q)}</blockquote>
        <small><b dir="auto">${esc(p.name)}</b>${x.page ? ` · ص ${nf(x.page)}` : ''}${x.note ? ` · <span dir="auto">${hlText(snip(x.note, q, 40), q)}</span>` : ''}</small></button>`).join('')}</div>`
      : `<p class="hint">${allQuotes().length ? 'لا اقتباس يطابق البحث.' : 'لم تحفظ اقتباسات بعد. اضغط «اقتبس» أثناء القراءة.'}</p>`}</section>`);
  }
  if (sc === 'all' || sc === 'text') {
    parts.push(`<section class="card sr-sec" id="srText"><div class="card-h"><h2>${icon('open')}داخل الكتب</h2><span class="hint" id="srTextN"></span></div><div id="srTextBody"></div></section>`);
  }
  box.innerHTML = parts.join('');
  if (sc === 'all' || sc === 'text') {
    if (SR.text && SR.textQ === q) drawTextResults();
    else if (full || sc === 'text' || q.length >= 3) searchTexts(q);
    else $('#srTextBody').innerHTML = '<p class="hint">اضغط Enter للبحث في نصوص الكتب.</p>';
  }
}
async function searchTexts(q) {
  const list = books().filter(canRead);
  const tk = ++SR.token;
  SR.text = []; SR.ocr = []; SR.textQ = q; SR.textDone = 0; SR.textTotal = list.length;
  if (!list.length) { drawTextResults(); return; }
  if (!api.has('pdf_search')) { SR.textTotal = 0; drawTextResults(); return; }
  drawTextResults();
  for (const p of list) {
    let res = [];
    try { res = JSON.parse(await pywebview.api.pdf_search(p.id, q)); } catch { res = []; }
    if (api.has('ocr_start')) {
      try { const o = JSON.parse(await pywebview.api.ocr_start(p.id)); if (o.scanned && o.done < o.total) SR.ocr.push({ p, o }); } catch { /* */ }
    }
    if (tk !== SR.token) return;
    if (Array.isArray(res) && res.length) SR.text.push({ p, res });
    SR.textDone++;
    drawTextResults();
  }
}
function drawTextResults() {
  const body = $('#srTextBody');
  if (!body || SR.textQ !== SR.q) return;
  const q = SR.q;
  const busy = SR.textDone < SR.textTotal;
  const hits = SR.text.reduce((n, x) => n + x.res.length, 0);
  $('#srTextN').textContent = busy ? `جارٍ البحث… ${nf(SR.textDone)} من ${nf(SR.textTotal)}` : hits ? `${nf(hits)} نتيجة` : '';
  if (!SR.textTotal) { body.innerHTML = '<p class="hint">لا كتب بصيغة PDF في مكتبتك. أرفق ملف الكتاب من صفحته لتبحث في نصه.</p>'; return; }
  body.innerHTML = SR.text.map(({ p, res }) => `<div class="sr-tg">
      <button class="sr-tg-h" data-srbook="${p.id}">${coverHTML(p, 'xs')}<b dir="auto">${esc(p.name)}</b><span class="hint">${nf(res.length)}</span></button>
      ${res.slice(0, 6).map((x) => `<button class="sr-hit" data-srpage="${p.id}|${x.page}"><em>ص ${nf(x.page)}</em><span dir="auto">${hlSnip(x.snippet, q)}</span></button>`).join('')}
      ${res.length > 6 ? `<button class="link sr-more" data-srpage="${p.id}|${res[6].page}">و${nf(res.length - 6)} نتيجة أخرى؛ افتح الكتاب وابحث فيه</button>` : ''}
    </div>`).join('') + (SR.ocr && SR.ocr.length ? `<p class="hint ocr-note">${SR.ocr.map(({ p, o }) => `«${esc(p.name)}» كتاب مصوّر يُجهَّز نصه للبحث (${nf(Math.floor((o.done / Math.max(1, o.total)) * 100))}٪)`).join('، ')}؛ أعد البحث بعد قليل لتشمل النتائج صفحاته كلها.</p>` : '')
    || (busy ? '' : '<p class="hint">لا نتائج داخل الكتب.</p>');
}
document.addEventListener('keydown', (e) => {
  if (!store || !$('#modalBack').hidden || !$('#reader').hidden) return;
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); go({ name: 'search' }); }
});

/* ================= الشرح: زر صغير شفاف في كل صفحة ================= */
const HELP = {
  today: ['صفحة اليوم', [
    'تعرض الكتب التي تقرؤها الآن، وسلسلة أيام القراءة المتتالية، وما قرأته هذا الأسبوع، وتقدّمك نحو هدف السنة.',
    'سجّل قراءتك من زر «سجّل قراءة»: عدد الصفحات أو الصفحة التي وصلت إليها، مع ملاحظة اختيارية يمكن إضافتها إلى قسم من ملخص الكتاب.',
    'آخر ملاحظاتك وتعليقاتك تظهر في أسفل الصفحة.']],
  library: ['المكتبة', [
    'كل كتبك في مكان واحد. أضف كتاباً بزر «أضف كتاباً»، ويمكنك رفع ملفه بصيغة PDF من النافذة نفسها.',
    'رتّب الكتب بالاسم أو التصنيف أو السنة أو التقييم، وصفّها بحالة القراءة أو التصنيف، وابحث بالعنوان أو المؤلف.',
    'الكتاب الذي لا غلاف له يظهر غلافه بعنوانه.']],
  book: ['صفحة الكتاب', [
    'فيها يوميات الكتاب (كل جلسة قراءة وملاحظتها)، وملخصه، وملفه بصيغة PDF، واقتباساتك منه، وتفاصيله وتعليقاتك.',
    'زر «اقرأ» يفتح الكتاب في تبويب جديد في أعلى النافذة، فتتنقل في البرنامج وتعود إلى القراءة متى شئت.',
    '«القراءة الأخيرة حتى الصفحة» في التفاصيل هي آخر صفحة توقفت عندها في القارئ.']],
  desk: ['المكتب', [
    'ملخصاتك ودراساتك: ملخصات الكتب، والسلاسل (محاضرات وبودكاست)، والموضوعات، والدراسات.',
    'كل ملخص يُبنى من نموذج يقودك بالأسئلة، مثل «الجوانب المعرفية للموضوع» أو «سيرة شخصية» أو «خطة بحث». ويمكنك أن تنشئ نموذجك الخاص أو تبدأ بورقة فارغة.']],
  summary: ['الملخص', [
    'المحتويات على اليمين متفرعة: المرحلة، ثم أحداثها، ثم ملاحظاتها. اضغط أي عنوان للانتقال إليه.',
    'اكتب مباشرة في الورقة؛ يُحفظ كل شيء تلقائياً.',
    'من زر التصدير يمكنك حفظ الملخص ملف Word بعناوين منظمة.']],
  stats: ['الإحصاءات', [
    'صورة لعادتك في القراءة محسوبة من سجل صفحاتك: الصفحات في كل يوم وشهر، وأطول سلسلة، والكتب التي أنهيتها.']],
  trash: ['سلة المحذوفات', ['ما تحذفه من كتب وملخصات يبقى هنا 30 يوماً، يمكنك استعادته أو حذفه نهائياً.']],
  search: ['البحث', [
    '«الكتب»: يبحث في العناوين والمؤلفين والتصنيفات والنبذ والتعليقات وملاحظات اليوميات.',
    '«الاقتباسات»: يبحث في كل ما اقتبسته من كتبك وتعليقاتك عليه.',
    '«داخل الكتب (القراءة)»: يبحث في نصوص الكتب المرفقة بصيغة PDF، واضغط أي نتيجة لتفتح الكتاب على صفحتها.',
    'اختصار: Ctrl+K يفتح البحث من أي مكان.']],
  reader: ['القراءة', [
    'تنقّل بالتمرير أو بالأسهم وPage Up/Down، أو اكتب رقم الصفحة في الأعلى. Ctrl+F للبحث في الكتاب.',
    '«اقتبس» يحفظ عبارة من الصفحة التي أمامك؛ يظهر لك نص الصفحة فتحدّد منه ما تريد.',
    '«أضف ملاحظة» يسجّل ملاحظة على الصفحة ويمكن إضافتها إلى ملخص الكتاب.',
    'يُحفظ موضعك تلقائياً. وعند الخروج يسألك البرنامج إن كنت تريد تسجيل الصفحة التي وصلت إليها كتقدّم.']],
};
function helpBtnHTML(key) { return `<button type="button" class="help-fab" data-help="${key}" title="شرح هذه الصفحة" aria-label="شرح هذه الصفحة">?</button>`; }
function addHelpButton(name) {
  const key = HELP[name] ? name : null;
  $$('#main > .help-fab').forEach((x) => x.remove());
  if (key) $('#main').insertAdjacentHTML('afterbegin', helpBtnHTML(key));
}
function showHelp(key) {
  const h = HELP[key];
  if (!h) return;
  modal({
    title: `<span class="mt-k">شرح</span><span class="mt-n">${h[0]}</span>`,
    size: 'small',
    body: `<ul class="help-list">${h[1].map((x) => `<li>${x}</li>`).join('')}</ul>`,
    buttons: [{ label: 'فهمت', value: 'ok', cls: 'primary' }],
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-help]');
  if (b) { e.preventDefault(); return showHelp(b.dataset.help); }
  if (e.target.closest && e.target.closest('[data-about]')) aboutDialog();
});

/* ================= استعادة كتب ضاعت بياناتها ويبقى ملفها =================
   ملف PDF في مجلد الكتب لا يشير إليه أي كتاب: يُنشأ له كتاب جديد بعنوان الملف وغلاف صفحته الأولى. */
async function recoverOrphanPdfs() {
  if (!api.has('list_pdfs') || !api.has('pdf_meta')) return 0;
  let ids = [];
  try { ids = JSON.parse(await pywebview.api.list_pdfs()) || []; } catch { return 0; }
  const known = new Set(store.projects.map((p) => p.id));
  let n = 0;
  for (const id of ids) {
    if (known.has(id)) continue;
    let m = null;
    try { m = JSON.parse(await pywebview.api.pdf_meta(id)); } catch { m = null; }
    if (!m) continue;
    const name = m.title && !/^(untitled|microsoft word|document)/i.test(m.title) ? m.title : 'كتاب مستعاد';
    const p = normalizeProject({ id, type: 'books', name, template: '', created: Date.now(),
      info: { status: 'reading', author: m.author || '', pages: m.pages ? String(m.pages) : '', cover: m.cover || '',
        pdf: { name: name + '.pdf', pages: +m.pages || 0, size: +m.size || 0, added: Date.now() } },
      comments: [], sheets: [], progress: { page: 0, log: [] }, sessions: [] });
    store.projects.push(p);
    n++;
  }
  if (n) { scheduleSave(); toast(n === 1 ? 'استُعيد كتاب من ملفه المحفوظ؛ راجع عنوانه في المكتبة' : `استُعيد ${nf(n)} كتب من ملفاتها المحفوظة`, 6000); render(); }
  return n;
}

/* ================= التعريف بالبرنامج ================= */
function aboutDialog() {
  const F = [
    ['books', 'المكتبة', 'كتبك وحالاتها وتقييمها وتقدّمك فيها، مع غلاف أو بطاقة بالعنوان.'],
    ['today', 'يوميات القراءة', 'تسجيل يومي للصفحات والملاحظات، وسلسلة أيام متتالية، وهدف سنوي.'],
    ['desk', 'المكتب والنماذج', 'ملخصات الكتب والسلاسل والموضوعات والدراسات بنماذج تقودك بالأسئلة، أو بنموذجك الخاص.'],
    ['open', 'القراءة داخل البرنامج', 'ارفع الكتاب بصيغة PDF واقرأه في تبويب خاص، مع حفظ موضعك وفهرس الملف والبحث في نصه.'],
    ['quote', 'الاقتباسات', 'احفظ العبارات التي تستوقفك مع رقم صفحتها، وابحث فيها لاحقاً.'],
    ['search', 'البحث', 'في الكتب، وفي الاقتباسات، وداخل نصوص الكتب.'],
    ['word', 'التصدير إلى وورد', 'ملخصك ملف Word منظّم بعناوين تظهر في جزء التنقل.'],
    ['lang', 'عشرون لغة', 'غيّر لغة الواجهة من زر اللغة أسفل الشريط الجانبي.'],
    ['cloud', 'المزامنة بين أجهزتك', 'اربط حصيف بـ Google Drive فتجد بياناتك على كل أجهزتك.'],
  ];
  modal({
    title: `<span class="mt-k">تعرّف على</span><span class="mt-n">حصيف</span>`,
    size: 'wide',
    body: `<div class="about">
      <p class="ab-lead"><b>حصيف</b> رفيقك في القراءة والتلخيص. «الحصيف» في العربية هو المُحكَم الرأي الجيّد العقل؛ والبرنامج يعينك على أن تقرأ بانتظام، وتفهم ما تقرأ، وتحفظه.</p>
      <div class="ab-grid">${F.map(([ic, t, d]) => `<div class="ab-f">${icon(ic)}<div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div>
      <p class="hint ab-foot">بياناتك وملفات كتبك محفوظة على جهازك، أو في مجلد حصيف على Google Drive الذي تربطه من «المزامنة» لتصل إلى أجهزتك الأخرى، ولا تُرسل إلى غير ذلك. · الإصدار 1.0</p>
    </div>`,
    buttons: [{ label: 'ابدأ', value: 'ok', cls: 'primary' }],
  });
}
