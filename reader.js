'use strict';
/* كتب PDF: إرفاق الملف (يحتفظ البرنامج بنسخته)، والقراءة داخل البرنامج مع حفظ الموضع والتقدّم.
   الصفحات صور يرسمها البرنامج (بايثون) عند الطلب؛ تُحمَّل كسولاً وتُفرَّغ البعيدة منها. */

const pdfOK = () => api.has('pdf_info') && api.has('pdf_page');
const canRead = (p) => !!(p && p.type === 'books' && p.info.pdf && pdfOK());
const sizeText = (b) => (!b ? '' : b < 1048576 ? `${nf(Math.max(1, Math.round(b / 1024)))} ك.ب` : `${(b / 1048576).toFixed(1)} م.ب`);

function pdfCardHTML(p) {
  if (!api.has('attach_pdf')) return '';
  const f = p.info.pdf;
  return `<section class="card pdf-card">
    <div class="card-h"><h2>ملف الكتاب</h2>${f ? `<span class="hint">PDF</span>` : ''}</div>
    ${f ? `<div class="pdf-f">${icon('pdf')}<div><b dir="auto" title="${esc(f.name)}">${esc(f.name)}</b><small>${[f.pages ? pagesWord(f.pages) : '', sizeText(f.size), f.added ? 'أُرفق ' + relDay(f.added) : ''].filter(Boolean).join(' · ')}</small></div></div>
        ${p.reading && p.reading.page ? `<div class="pdf-at">وصلت في القراءة إلى ص ${nf(p.reading.page)}${f.pages ? ` من ${nf(f.pages)}` : ''} · ${relDay(p.reading.at)}</div>` : ''}
        <button class="btn primary wide" data-act="read">${icon('open')}${p.reading && p.reading.page > 1 ? 'تابع القراءة' : 'اقرأ'}</button>
        <div class="pdf-acts"><button class="link" data-act="pdfAttach">${icon('swap')}استبدال</button><button class="link mut" data-act="pdfRemove">${icon('trash')}إزالة الملف</button><span class="spacer"></span><button class="link mut" data-act="pdfExt" title="فتح في برنامج خارجي">${icon('ext')}خارجياً</button></div>`
      : `<p class="hint">أرفق نسخة PDF من الكتاب: يحتفظ البرنامج بنسخته، فتقرأ هنا ويُحفظ موضعك وتُحسب قراءتك في اليوميات.</p>
        <button class="btn wide primary-soft" data-act="pdfAttach">${icon('pdf')}إرفاق ملف PDF</button>`}
  </section>`;
}
/* يختار المستخدم ملفاً فيُنسخ إلى البرنامج باسم id؛ يعيد معلوماته أو null */
async function pickPdf(id) {
  if (!api.has('attach_pdf')) { toast('إرفاق ملفات PDF متاح في البرنامج المكتبي فقط'); return null; }
  let r = null;
  try {
    const t = await pywebview.api.attach_pdf(id);
    if (!t) return null;   // ألغى المستخدم
    r = JSON.parse(t);
  } catch (err) { toast('تعذّر إرفاق الملف: ' + (err && err.message ? err.message : err), 5000); return null; }
  if (!r || r.error) {
    toast(r && r.error === 'encrypted' ? 'الملف محمي بكلمة مرور؛ لا يمكن فتحه هنا' : 'تعذّر فتح الملف؛ تأكّد أنه ملف PDF سليم', 5000);
    return null;
  }
  return r;
}
/* تسجيل الملف في بيانات الكتاب */
function applyPdf(p, r) {
  p.info.pdf = { name: r.name || 'كتاب.pdf', pages: +r.pages || 0, size: +r.size || 0, added: Date.now() };
  if (!p.info.cover && r.cover) p.info.cover = r.cover;
  if (!toNum(p.info.pages) && r.pages) p.info.pages = String(r.pages);
  if (p.reading && r.pages && p.reading.page > r.pages) p.reading.page = 1;
}
async function attachPdf(p) {
  const r = await pickPdf(p.id);
  if (!r) return null;
  const replaced = !!p.info.pdf;
  applyPdf(p, r);
  scheduleSave(p);
  toast(replaced ? 'استُبدل ملف الكتاب' : 'أُرفق ملف الكتاب؛ يمكنك قراءته الآن');
  render();
  return r;
}
async function removePdf(p) {
  if (!(await confirmBox('إزالة ملف الكتاب؟', 'تُحذف نسخة البرنامج من الملف. يبقى الكتاب وسجل قراءته وموضعك المحفوظ.', 'أزل الملف'))) return;
  try { if (api.has('remove_pdf')) await pywebview.api.remove_pdf(p.id); } catch { /* */ }
  delete p.info.pdf;
  scheduleSave(p);
  toast('أُزيل الملف');
  render();
}
async function openPdfExternal(p) {
  if (!api.has('open_pdf_external')) return toast('غير متاح في هذا الإصدار');
  try { const ok = await pywebview.api.open_pdf_external(p.id); if (!ok) toast('ملف الكتاب غير موجود؛ أرفقه من جديد'); } catch (err) { toast('تعذّر فتح الملف: ' + err); }
}

/* ================= القارئ ================= */
const R = { p: null, pages: 0, ratio: 1.414, w: 0, h: 0, gap: 18, pad: 24, cur: 1, toc: [], io: null, imgs: new Map(), queue: [], busy: 0, gen: 0, saveT: null, panel: '', raf: 0, doneOffered: false, results: [], q: '' };
const RD_MAX = 12;       // أقصى عدد من الصفحات المحمّلة في الذاكرة
const RD_PAR = 2;        // طلبات الرسم المتوازية

async function renderReader(p, atPage) {
  if (!p) return false;
  if (!pdfOK()) return toast('قراءة ملفات PDF متاحة في البرنامج المكتبي فقط');
  let info = null;
  try { info = JSON.parse(await pywebview.api.pdf_info(p.id)); } catch { info = null; }
  if (!info || !info.exists) {
    toast('لم يُعثر على ملف الكتاب؛ أرفقه من جديد', 5000);
    return false;
  }
  R.p = p; R.pages = Math.max(1, +info.pages || 1); R.ratio = +info.ratio > 0 ? +info.ratio : 1.414;
  R.toc = Array.isArray(info.toc) ? info.toc : [];
  if (p.info.pdf && R.pages !== p.info.pdf.pages) { p.info.pdf.pages = R.pages; scheduleSave(p); }
  R.cur = clamp(+atPage || (p.reading && +p.reading.page) || 1, 1, R.pages);
  R.panel = ''; R.results = []; R.q = ''; R.doneOffered = p.info.status === 'read';
  R.gen++;
  const el = $('#reader');
  el.innerHTML = `
    <header class="rd-bar">
      <button type="button" class="link rd-back" data-r="close">${icon('back')}رجوع</button>
      <div class="rd-t"><b dir="auto">${esc(p.name)}</b>${p.info.author ? `<small dir="auto">${esc(p.info.author)}</small>` : ''}</div>
      <span class="spacer"></span>
      <label class="rd-page" title="اكتب رقم الصفحة ثم Enter">ص <input type="text" id="rdPage" inputmode="numeric" value="${R.cur}"> / ${nf(R.pages)}</label>
      <span class="rd-zoom">
        <button type="button" class="icon-btn sm" data-r="zout" title="تصغير">${icon('zout')}</button>
        <button type="button" class="btn sm ghost" data-r="fit" title="ملء العرض">${icon('fit')}<span id="rdZ"></span></button>
        <button type="button" class="icon-btn sm" data-r="zin" title="تكبير">${icon('zin')}</button>
      </span>
      <button type="button" class="btn sm ghost" data-r="toc" title="فهرس الملف">${icon('toc')}الفهرس</button>
      <button type="button" class="btn sm ghost" data-r="search" title="بحث (Ctrl+F)">${icon('search')}بحث</button>
      <button type="button" class="btn sm ghost" data-r="quote" title="احفظ عبارة من هذه الصفحة">${icon('quote')}اقتبس</button>
      <button type="button" class="btn sm primary" data-r="note">${icon('note')}أضف ملاحظة</button>
      <button type="button" class="icon-btn sm" data-r="ext" title="فتح في برنامج خارجي">${icon('ext')}</button>
      <button type="button" class="help-fab in-bar" data-help="reader" title="شرح القراءة">?</button>
    </header>
    <div class="rd-prog"><span id="rdProg"></span></div>
    <div class="rd-body">
      <aside class="rd-panel" id="rdPanel" hidden></aside>
      <div class="rd-scroll" id="rdScroll" tabindex="-1"><div class="rd-pages" id="rdPages"></div></div>
    </div>`;
  el.hidden = false;
  document.body.classList.add('reading');
  hideTip(); closePop();
  bindReader();
  layoutReader(R.cur, 0);
  $('#rdScroll').focus();
  if (atPage) setTimeout(() => flashPage(R.cur), 300);
  if (api.has('ocr_start')) pywebview.api.ocr_start(p.id).then((t) => { try { R.ocr = JSON.parse(t); } catch { R.ocr = null; } }).catch(() => {});
  return true;
}
function readerAvail() { const s = $('#rdScroll'); return Math.max(320, (s ? s.clientWidth : innerWidth) - R.pad * 2); }
function zoomLabel() { const z = vc().rdZoom; return z === 'fit' ? 'ملء العرض' : (I18N.lang === 'ar' ? toIndic(Math.round((+z || 1) * 100)) + '٪' : Math.round((+z || 1) * 100) + '%'); }
function pageWidth() {
  const avail = readerAvail();
  const z = vc().rdZoom;
  if (z === 'fit') return Math.round(avail);
  const base = Math.min(avail, 860);
  return Math.round(clamp(base * (+z || 1), 280, 2400));
}
/* بناء الصفحات بأحجام ثابتة من النسبة، ثم الانتقال إلى الصفحة */
function layoutReader(page, frac) {
  R.w = pageWidth();
  R.h = Math.round(R.w * R.ratio);
  R.gen++;
  R.imgs.clear(); R.queue = [];
  if (R.io) R.io.disconnect();
  const box = $('#rdPages');
  let h = '';
  for (let i = 1; i <= R.pages; i++) h += `<div class="rd-pg" data-pg="${i}" style="height:${R.h}px"><span class="rd-pn">${nf(i)}</span></div>`;
  box.style.width = R.w + 'px';
  box.style.padding = `${R.pad}px 0`;
  box.style.gap = R.gap + 'px';
  box.innerHTML = h;
  $('#rdZ').textContent = zoomLabel();
  R.io = new IntersectionObserver((ents) => {
    ents.forEach((en) => { if (en.isIntersecting) want(+en.target.dataset.pg); });
  }, { root: $('#rdScroll'), rootMargin: '120% 0px' });
  $$('.rd-pg', box).forEach((d) => R.io.observe(d));
  goPage(page, frac || 0, true, true);
  updateReaderUI();
}
const pageTop = (n) => R.pad + (n - 1) * (R.h + R.gap);
function goPage(n, frac = 0, instant, noSave) {
  const s = $('#rdScroll');
  if (!s) return;
  n = clamp(Math.round(+n || 1), 1, R.pages);
  s.scrollTo({ top: pageTop(n) - 8 + frac * R.h, behavior: instant ? 'auto' : 'smooth' });
  const moved = n !== R.cur;
  R.cur = n;
  updateReaderUI();
  if (!noSave && moved) queueSave();
}
function queueSave() { clearTimeout(R.saveT); R.saveT = setTimeout(saveReading, 1200); }
function currentFromScroll() {
  const s = $('#rdScroll');
  const mid = s.scrollTop + s.clientHeight / 2;
  return clamp(Math.floor((mid - R.pad + R.gap / 2) / (R.h + R.gap)) + 1, 1, R.pages);
}
function updateReaderUI() {
  const inp = $('#rdPage');
  if (inp && document.activeElement !== inp) inp.value = R.cur;
  const pr = $('#rdProg');
  if (pr) pr.style.width = (R.pages > 1 ? ((R.cur - 1) / (R.pages - 1)) * 100 : 100) + '%';
}
/* تحميل الصفحة عند اقترابها من الشاشة */
function want(n) {
  if (R.imgs.has(n) || R.queue.includes(n)) return;
  R.queue.push(n);
  pump();
}
function pump() {
  while (R.busy < RD_PAR && R.queue.length) {
    R.queue.sort((a, b) => Math.abs(a - R.cur) - Math.abs(b - R.cur));
    const n = R.queue.shift();
    if (Math.abs(n - R.cur) > 8) continue;   // ابتعد عنها القارئ قبل دورها
    loadPage(n);
  }
}
async function loadPage(n) {
  const gen = R.gen, p = R.p;
  R.busy++;
  R.imgs.set(n, { at: Date.now(), el: null });
  let url = null;
  try { url = await pywebview.api.pdf_page(p.id, n, Math.round(R.w * Math.min(2, devicePixelRatio || 1))); } catch { url = null; }
  R.busy--;
  if (gen !== R.gen || R.p !== p || $('#reader').hidden) return;
  const box = $(`#rdPages .rd-pg[data-pg="${n}"]`);
  if (!url || !box) { R.imgs.delete(n); box && box.classList.add('err'); pump(); return; }
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  img.src = url;
  box.appendChild(img);
  box.classList.add('ok');
  R.imgs.set(n, { at: Date.now(), el: img });
  evict();
  pump();
}
/* إفراغ الصفحات البعيدة حتى تبقى الذاكرة صغيرة */
function evict() {
  if (R.imgs.size <= RD_MAX) return;
  const far = [...R.imgs.entries()].filter(([, v]) => v.el).sort((a, b) => Math.abs(b[0] - R.cur) - Math.abs(a[0] - R.cur) || a[1].at - b[1].at);
  while (R.imgs.size > RD_MAX && far.length) {
    const [n, v] = far.shift();
    if (Math.abs(n - R.cur) <= 2) break;
    const box = v.el.parentElement;
    v.el.remove();
    if (box) box.classList.remove('ok');
    R.imgs.delete(n);
  }
}
function onReaderScroll() {
  if (!R.p || !$('#rdScroll')) return;
  const n = currentFromScroll();
  if (n !== R.cur) {
    R.cur = n;
    updateReaderUI();
    queueSave();
  }
  // الصفحات التي في الشاشة الآن (احتياط إن فات المراقب شيء بعد قفزة سريعة)
  for (let k = R.cur - 2; k <= R.cur + 2; k++) if (k >= 1 && k <= R.pages) want(k);
}
/* حفظ موضع القراءة فقط؛ تسجيل التقدّم يُعرض عند الخروج من القراءة (askProgress) */
function saveReading() {
  const p = R.p;
  if (!p || !R.pages) return;
  clearTimeout(R.saveT);
  p.reading = { ...(p.reading || {}), page: R.cur, at: Date.now() };
  if (R.cur > 1 && (p.info.status === 'want' || !STATUS[p.info.status])) { p.info.status = 'reading'; p.info.started ||= todayIso(); }
  scheduleSave(p);
}
/* إخفاء القارئ (تبقى البيانات) */
function hideReader() {
  if ($('#reader').hidden) return;
  saveReading();
  R.gen++;
  if (R.io) R.io.disconnect();
  R.io = null;
  R.imgs.clear(); R.queue = [];
  $('#reader').innerHTML = '';
  $('#reader').hidden = true;
  document.body.classList.remove('reading');
  R.p = null;
}
/* «رجوع» أو Esc: العودة إلى البرنامج مع سؤال التقدّم؛ يبقى تبويب الكتاب مفتوحاً */
async function closeReader() {
  const p = R.p;
  if (!p) return;
  saveReading();
  await askProgress(p);
  activateTab('main');
}
function setZoom(z) {
  const s = $('#rdScroll');
  const n = currentFromScroll();
  const frac = clamp((s.scrollTop - pageTop(n)) / (R.h || 1), 0, 1);
  vc().rdZoom = z;
  scheduleSave();
  layoutReader(n, frac);
}
function panelHTML() {
  if (R.panel === 'toc') {
    return `<div class="rp-h"><b>فهرس الملف</b><button type="button" class="icon-btn sm" data-r="panelX" title="إغلاق">${icon('x')}</button></div>
      ${R.toc.length ? `<ol class="rp-toc">${R.toc.map(([lv, t, pg], i) => `<li style="--lv:${clamp(+lv || 1, 1, 4) - 1}"><button type="button" data-pg="${+pg || 1}" class="${i === tocIndexAt(R.cur) ? 'on' : ''}"><span dir="auto">${esc(t)}</span><em>${nf(+pg || 1)}</em></button></li>`).join('')}</ol>`
        : '<p class="hint pad">لا فهرس داخل هذا الملف. استعمل «اذهب إلى صفحة» أو البحث.</p>'}`;
  }
  if (R.panel === 'search') {
    return `<div class="rp-h"><b>بحث في الكتاب</b><button type="button" class="icon-btn sm" data-r="panelX" title="إغلاق">${icon('x')}</button></div>
      <form class="rp-q" id="rdQForm"><label class="search">${icon('search')}<input type="search" id="rdQ" dir="auto" placeholder="كلمة أو عبارة" value="${esc(R.q)}"></label></form>
      ${ocrNoteHTML(R.ocr)}
      <div class="rp-res" id="rdRes">${R.results === null ? '<p class="hint pad">جارٍ البحث…</p>' : R.q && !R.results.length ? '<p class="hint pad">لا نتائج. (الملفات المصوّرة بلا نص لا يمكن البحث فيها.)</p>'
        : R.results.map((x) => `<button type="button" data-pg="${x.page}"><em>ص ${nf(x.page)}</em><span dir="auto">${hlSnip(x.snippet, R.q)}</span></button>`).join('')}</div>
      ${R.results && R.results.length >= 200 ? '<p class="hint pad">تظهر أول ٢٠٠ نتيجة.</p>' : ''}`;
  }
  return '';
}
/* القسم من فهرس الملف الذي فيه الصفحة: آخر مدخل يبدأ قبلها */
function tocIndexAt(n) { let k = -1; R.toc.forEach(([, , pg], i) => { if ((+pg || 1) <= n) k = i; }); return k; }
function hlSnip(s, q) {
  const t = esc(s || '');
  if (!q) return t;
  const k = t.indexOf(esc(q));
  return k < 0 ? t : `${t.slice(0, k)}<mark>${esc(q)}</mark>${t.slice(k + esc(q).length)}`;
}
function showPanel(kind) {
  R.panel = R.panel === kind ? '' : kind;
  const el = $('#rdPanel');
  el.hidden = !R.panel;
  el.innerHTML = panelHTML();
  $$('#reader [data-r="toc"], #reader [data-r="search"]').forEach((b) => b.classList.toggle('is-on', b.dataset.r === R.panel));
  if (R.panel === 'search') bindSearch();
  if (R.panel === 'toc') { const on = $('.rp-toc .on', el); if (on) on.scrollIntoView({ block: 'center' }); }
  // تغيّر عرض منطقة القراءة: أعد الحساب إن كان الملء بالعرض
  if (vc().rdZoom === 'fit') setZoom('fit');
}
function bindSearch() {
  const f = $('#rdQForm');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#rdQ').value.trim();
    R.q = q;
    if (!q) { R.results = []; $('#rdPanel').innerHTML = panelHTML(); bindSearch(); return; }
    R.results = null;
    $('#rdPanel').innerHTML = panelHTML(); bindSearch();
    let res = [];
    try { res = api.has('pdf_search') ? JSON.parse(await pywebview.api.pdf_search(R.p.id, q)) : []; } catch { res = []; }
    if (api.has('ocr_status')) { try { R.ocr = JSON.parse(await pywebview.api.ocr_status(R.p.id)); } catch { /* */ } }
    if (R.q !== q || R.panel !== 'search') return;
    R.results = Array.isArray(res) ? res : [];
    $('#rdPanel').innerHTML = panelHTML(); bindSearch();
  };
  setTimeout(() => { const i = $('#rdQ'); if (i) { i.focus(); i.select(); } }, 20);
}
/* الكتاب المصوّر: نصه يُقرأ آلياً في الخلفية، والبحث يشمل الصفحات الجاهزة */
function ocrNoteHTML(o) {
  if (!o || !o.scanned) return '';
  if (o.done >= o.total) return '<p class="hint pad ocr-note">كتاب مصوّر: البحث في نصه المقروء آلياً، وقد تفوته كلمات لم تُقرأ بدقة.</p>';
  return `<p class="hint pad ocr-note">كتاب مصوّر: يُجهَّز نصه للبحث في الخلفية (${nf(Math.floor((o.done / Math.max(1, o.total)) * 100))}٪)؛ النتائج تشمل الصفحات الجاهزة فقط.</p>`;
}
function flashPage(n) {
  const d = $(`#rdPages .rd-pg[data-pg="${n}"]`);
  if (d) { d.classList.remove('hit'); void d.offsetWidth; d.classList.add('hit'); }
}
async function readerNote() {
  const p = R.p;
  saveReading();
  const pr = ensureProgress(p);
  const page = Math.max(R.cur, pr.page || 0);
  await logDialog(p, { page, note: R.cur < (pr.page || 0) ? `(ص ${R.cur}) ` : '' });
}
function bindReader() {
  const el = $('#reader');
  el.onclick = (e) => {
    const b = e.target.closest('[data-r]');
    if (b) {
      const a = b.dataset.r;
      if (a === 'close') return closeReader();
      if (a === 'zin') return setZoom(Math.min(3, (typeof vc().rdZoom === 'number' ? vc().rdZoom : pageWidth() / Math.min(readerAvail(), 860)) * 1.2));
      if (a === 'zout') return setZoom(Math.max(0.4, (typeof vc().rdZoom === 'number' ? vc().rdZoom : pageWidth() / Math.min(readerAvail(), 860)) / 1.2));
      if (a === 'fit') return setZoom(vc().rdZoom === 'fit' ? 1 : 'fit');
      if (a === 'toc' || a === 'search') return showPanel(a);
      if (a === 'panelX') return showPanel(R.panel);
      if (a === 'note') return readerNote();
      if (a === 'quote') { saveReading(); return quoteDialog(R.p, { page: R.cur }); }
      if (a === 'ext') return openPdfExternal(R.p);
    }
    const pg = e.target.closest('#rdPanel [data-pg]');
    if (pg) { const n = +pg.dataset.pg; goPage(n); flashPage(n); if (R.panel === 'toc') { $$('.rp-toc .on').forEach((x) => x.classList.remove('on')); pg.classList.add('on'); } }
  };
  $('#rdScroll').addEventListener('scroll', () => { if (R.raf) return; R.raf = requestAnimationFrame(() => { R.raf = 0; onReaderScroll(); }); }, { passive: true });
  const inp = $('#rdPage');
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const n = toNum(inp.value); if (n) { goPage(n); flashPage(clamp(n, 1, R.pages)); } inp.blur(); }
    if (e.key === 'Escape') { inp.value = R.cur; inp.blur(); }
  });
  inp.addEventListener('focus', () => inp.select());
  inp.addEventListener('blur', () => { inp.value = R.cur; });
}
document.addEventListener('keydown', (e) => {
  const el = $('#reader');
  if (!el || el.hidden || !$('#modalBack').hidden) return;
  const typing = e.target && /INPUT|TEXTAREA/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); if (R.panel !== 'search') showPanel('search'); else bindSearch(); return; }
  if (e.key === 'Escape') { e.preventDefault(); if (typing) return e.target.blur(); if (R.panel) return showPanel(R.panel); return closeReader(); }
  if (typing) return;
  const s = $('#rdScroll');
  const step = (d) => { e.preventDefault(); goPage(currentFromScroll() + d); };
  if (e.key === 'PageDown' || e.key === 'ArrowLeft') return step(1);
  if (e.key === 'PageUp' || e.key === 'ArrowRight') return step(-1);
  if (e.key === 'ArrowDown') { e.preventDefault(); s.scrollBy({ top: 90 }); }
  if (e.key === 'ArrowUp') { e.preventDefault(); s.scrollBy({ top: -90 }); }
  if (e.key === ' ') { e.preventDefault(); s.scrollBy({ top: (e.shiftKey ? -1 : 1) * s.clientHeight * 0.85 }); }
  if (e.key === 'Home') { e.preventDefault(); goPage(1, 0, true); }
  if (e.key === 'End') { e.preventDefault(); goPage(R.pages, 0, true); }
});
window.addEventListener('resize', () => { if (!$('#reader').hidden && vc().rdZoom === 'fit' && R.p) { clearTimeout(R.rz); R.rz = setTimeout(() => setZoom('fit'), 200); } });
window.addEventListener('beforeunload', () => { if (R.p) saveReading(); });
