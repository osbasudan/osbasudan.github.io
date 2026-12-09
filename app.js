'use strict';
/* التنقل، الشريط الجانبي، السلة، البيانات التجريبية، وبدء التشغيل */

let view = { name: 'today' };
function go(v) {
  view = { ...v };
  vc().lastView = ['today', 'library', 'desk', 'stats', 'search'].includes(v.name) ? v.name : vc().lastView;
  render();
  $('#main').scrollTop = 0;
}
function render() {
  if (!store) return;
  const m = $('#main');
  m.onclick = null; m.oninput = null; m.onscroll = null;
  m.classList.remove('is-doc');
  closePop();
  if (view.name !== 'summary') document.body.classList.remove('focus-mode', 'moved');
  $('#app').classList.toggle('rail-mini', view.name === 'summary');
  hideTip();
  const keepY = m.scrollTop;
  const rerenderSame = render.last === view.name + (view.id || '');
  if (view.name === 'today') renderToday();
  else if (view.name === 'library') renderLibrary();
  else if (view.name === 'book') renderBook(view.id);
  else if (view.name === 'desk') renderDesk();
  else if (view.name === 'summary') renderSummary(view);
  else if (view.name === 'stats') renderStats();
  else if (view.name === 'trash') renderTrash();
  else if (view.name === 'search') renderSearch();
  addHelpButton(view.name);
  if (rerenderSame && !view.stage) m.scrollTop = keepY;
  render.last = view.name + (view.id || '');
  renderRail();
  renderBanner();
}
function renderRail() {
  const map = dailyPages();
  const sk = streaks(map);
  const sec = { today: 'today', library: 'library', book: 'library', desk: 'desk', summary: 'desk', stats: 'stats', trash: 'trash', search: 'search' }[view.name];
  const reading = books().filter((p) => p.info.status === 'reading').length;
  const sums = TYPES.reduce((n, t) => n + deskItems(t).length, 0);
  const trashN = store.projects.filter((p) => p.deletedAt).length;
  const item = (k, ic, label, badge) => `<button class="nav ${sec === k ? 'on' : ''}" data-nav="${k}" title="${label}">${icon(ic)}<span>${label}</span>${badge ? `<em>${badge}</em>` : ''}</button>`;
  $('#railNav').innerHTML = item('today', 'today', 'اليوم') + item('library', 'books', 'المكتبة', nf(books().length)) + item('desk', 'desk', 'المكتب', nf(sums)) + item('search', 'search', 'البحث') + item('stats', 'stats', 'الإحصاءات');
  $('#railMore').innerHTML = item('trash', 'trash', 'سلة المحذوفات', trashN ? nf(trashN) : '') + syncButtonHTML() + langButtonHTML();
  $('#railStreak').innerHTML = `<div class="rs ${sk.readToday ? 'on' : ''}">${icon('flame')}<div><b>${sk.cur ? daysWord(sk.cur) : 'لا سلسلة'}</b><small>${sk.readToday ? 'قرأت اليوم' : reading ? 'لم تقرأ اليوم بعد' : 'سلسلة القراءة'}</small></div></div>
    <button class="btn primary wide" id="railLog" ${reading ? '' : 'hidden'} title="سجّل قراءة">${icon('plus')}<span>سجّل قراءة</span></button>`;
}
async function quickLog() {
  const reading = books().filter((p) => p.info.status === 'reading').sort((a, b) => lastRead(b) - lastRead(a));
  if (!reading.length) return;
  if (reading.length === 1) return logDialog(reading[0]);
  const r = await modal({
    title: 'أي كتاب قرأت؟', size: 'small',
    body: `<div class="pick-books one">${reading.map((p) => `<button type="button" class="pb" data-b="${p.id}">${coverHTML(p, 'xs')}<span><b dir="auto">${esc(p.name)}</b><small>ص ${nf(progressOf(p).page)}${progressOf(p).total ? ` من ${nf(progressOf(p).total)}` : ''}</small></span></button>`).join('')}</div>`,
    buttons: [{ label: 'إلغاء', value: null, cls: 'ghost' }],
    onOpen: () => { $('#modalBody').onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) modal.close(b.dataset.b); }; },
  });
  if (r) logDialog(byId(r));
}

/* ---------- البيانات التجريبية ---------- */
const hasDemo = () => store.projects.some((p) => p.demo);
function renderBanner() {
  const el = $('#banner');
  const show = hasDemo() && !vc().bannerHidden;
  el.hidden = !show;
  if (!show) return;
  el.innerHTML = `<span class="bn-ic">${icon('books')}</span><span>تحتوي هذه النسخة على كتب تجريبية لتجربة الفكرة</span>
    <button class="btn sm" id="bnDel">احذف البيانات التجريبية</button><button class="icon-btn sm" id="bnX" title="إخفاء">${icon('x')}</button>`;
  $('#bnDel').onclick = deleteDemo;
  $('#bnX').onclick = () => { vc().bannerHidden = true; scheduleSave(); renderBanner(); };
}
async function deleteDemo() {
  const n = store.projects.filter((p) => p.demo).length;
  if (!(await confirmBox('حذف البيانات التجريبية؟', `سيُحذف ${n} عنصراً تجريبياً (كتب وملخصات) نهائياً. كتبك أنت لا تتأثر.`, 'احذفها'))) return;
  store.projects = store.projects.filter((p) => !p.demo);
  vc().bannerHidden = true;
  await saveNow();
  toast('حُذفت البيانات التجريبية');
  if (['book', 'summary'].includes(view.name) && !byId(view.id)) view = { name: view.name === 'book' ? 'library' : 'desk' };
  render();
}

/* ---------- السلة ---------- */
function renderTrash() {
  const list = store.projects.filter((p) => p.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);
  $('#main').innerHTML = `
    <header class="page-h"><div><h1>سلة المحذوفات</h1><p class="hint">تبقى المحذوفات هنا 30 يوماً ثم تُحذف تلقائياً.</p></div>
      ${list.length ? `<button class="btn ghost danger-t" data-act="empty">${icon('trash')}أفرغ السلة</button>` : ''}</header>
    ${list.length ? `<div class="card trash-list">${list.map((p) => `<div class="tr">
        ${p.type === 'books' ? coverHTML(p, 'xs') : `<span class="sc-ic">${icon(TYPE_INFO[p.type].icon)}</span>`}
        <span class="tr-t"><b dir="auto">${esc(p.name)}</b><small>${p.type === 'books' ? 'كتاب' : TYPE_INFO[p.type].one} · حُذف ${relDay(p.deletedAt)} · يُحذف نهائياً بعد ${daysWord(Math.max(1, 30 - Math.floor((Date.now() - p.deletedAt) / DAY)))}</small></span>
        <button class="btn sm" data-restore="${p.id}">${icon('restore')}استعد</button>
        <button class="icon-btn sm danger" data-kill="${p.id}" title="احذف نهائياً">${icon('trash')}</button></div>`).join('')}</div>`
      : '<div class="empty"><h3>السلة فارغة</h3><p>ما تحذفه من كتب وملخصات يظهر هنا.</p></div>'}`;
  $('#main').onclick = async (e) => {
    const r = e.target.closest('[data-restore]');
    if (r) { const p = byId(r.dataset.restore); delete p.deletedAt; scheduleSave(p); toast('استُعيد'); return render(); }
    const k = e.target.closest('[data-kill]');
    if (k) {
      const p = byId(k.dataset.kill);
      if (!(await confirmBox(`حذف «${p.name}» نهائياً؟`, 'لا يمكن التراجع عن هذا.', 'احذف نهائياً'))) return;
      store.projects = store.projects.filter((x) => x !== p); scheduleSave(); return render();
    }
    if (e.target.closest('[data-act="empty"]')) {
      if (!(await confirmBox(`إفراغ السلة (${list.length})؟`, 'تُحذف كل العناصر نهائياً ولا يمكن التراجع.', 'أفرغ السلة'))) return;
      store.projects = store.projects.filter((x) => !x.deletedAt); scheduleSave(); render();
    }
  };
}

/* ---------- تلميح عند المرور على الرسوم ---------- */
function hideTip() { const t = $('#tip'); if (t) t.hidden = true; }
document.addEventListener('mouseover', (e) => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  const t = $('#tip');
  if (!el) { t.hidden = true; return; }
  t.textContent = el.dataset.tip;
  t.hidden = false;
  const r = el.getBoundingClientRect();
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = clamp(r.left + r.width / 2 - w / 2, 6, innerWidth - w - 6) + 'px';
  t.style.top = (r.top - h - 8 < 4 ? r.bottom + 8 : r.top - h - 8) + 'px';
});

/* ---------- ترحيل البيانات ---------- */
function migrate() {
  store.projects.forEach((p) => p.sheets.forEach((S) => {
    const answered = S.stages.filter((s) => !s.answeredAt && stageAnswered(S, s));
    answered.forEach((s, k) => {   // تاريخ تقريبي لما كُتب قبل تتبّع الأوقات
      const a = p.created, b = Math.max(p.updated, p.created);
      s.answeredAt = Math.round(a + ((b - a) * (k + 1)) / (answered.length + 1));
    });
  }));
}

/* ---------- أول تشغيل ----------
   نبدأ من بيانات «يوميات القراءة» (C) إن وُجدت، ونضيف إليها مشاريع «الدفتر» (A) غير التجريبية التي ليست فيها،
   ونجمع النماذج الخاصة من الاثنين. إن لم توجد أيّ منهما: بيانات البرنامج الأصلي + المكتبة التجريبية. */
function firstStore({ prevC, prevA, orig, sample }) {
  let s;
  if (prevC && typeof prevC === 'object') {
    s = normalizeStore(prevC);
    s.settings.vc = { yearGoal: 12, ...(s.settings.vc || {}) };
  } else {
    s = normalizeStore(orig || {});
    if (sample && Array.isArray(sample.projects)) {
      const ids = new Set(s.projects.map((p) => p.id));
      sample.projects.forEach((sp) => { if (ids.has(sp.id)) sp.id = uid(); sp.demo = true; s.projects.push(normalizeProject(sp)); });
    }
    s.settings.vc = { yearGoal: 12 };
  }
  s.settings.vc.lastView = 'today';
  if (prevA && typeof prevA === 'object') {
    const ids = new Set(s.projects.map((p) => p.id));
    const tids = new Set(s.templates.map((x) => x.id));
    (Array.isArray(prevA.templates) ? prevA.templates : []).forEach((x) => { if (x && x.id && Array.isArray(x.cols) && !tids.has(x.id)) { s.templates.push(x); tids.add(x.id); } });
    (Array.isArray(prevA.projects) ? prevA.projects : []).forEach((p) => {
      if (!p || typeof p !== 'object' || p.demo || (p.id && ids.has(p.id))) return;
      const np = normalizeProject(p);
      if (np.deletedAt && np.deletedAt < Date.now() - 30 * DAY) return;
      ids.add(np.id);
      s.projects.push(np);
    });
  }
  return s;
}

/* ---------- البدء ---------- */
async function boot() {
  let txt = null;
  try { txt = await api.load(); } catch { txt = null; }
  let first = false;
  if (txt) {
    try { store = normalizeStore(JSON.parse(txt)); } catch { store = null; }
  }
  if (!store) {
    first = true;
    const parse = (x) => { try { return x ? JSON.parse(x) : null; } catch { return null; } };
    const prevD = parse(await api.previous('D'));
    if (prevD) {
      store = normalizeStore(prevD);
      store.settings.vc = { yearGoal: 12, ...(store.settings.vc || {}) };
      if (api.has('copy_previous_books')) { try { await pywebview.api.copy_previous_books('D'); } catch { /* */ } }
    } else {
      const prevC = parse(await api.previous('C'));
      const prevA = parse(await api.previous('A'));
      const orig = prevC ? null : parse(await api.original());
      store = firstStore({ prevC, prevA, orig, sample: null });
    }
    // حصيف يبدأ بلا بيانات تجريبية
    store.projects = store.projects.filter((p) => !p.demo);
    delete store.settings.vc.tabs;
    store.settings.vc.lastView = 'today';
  }
  migrate();
  const lv = vc().lastView;
  view = { name: ['today', 'library', 'desk', 'stats', 'search'].includes(lv) && !first ? lv : 'today' };
  applyLang(vc().lang || 'ar', true);
  $('#app').hidden = false;
  $('#boot').hidden = true;
  render();
  restoreTabs();
  if (first) await saveNow(); else setSaveState('saved');
  await syncBoot();
  if (!syncOn()) recoverOrphanPdfs();   // في المجلد المتزامن قد يصل ملف الكتاب قبل بياناته
}

function bindShell() {
  $('#rail').addEventListener('click', (e) => {
    const n = e.target.closest('[data-nav]');
    if (n) return go({ name: n.dataset.nav });
    if (e.target.closest('#railLog')) quickLog();
  });
  document.addEventListener('keydown', (e) => {
    if (!$('#modalBack').hidden) return;
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-book],[data-open]')) e.target.click();
  });
}

/* انتظار واجهة البرنامج (pywebview) أو العمل في المتصفح */
(function start() {
  bindShell();
  let started = 0;
  const apiReady = () => !!(window.pywebview && window.pywebview.api && window.pywebview.api.load);
  const run = (m) => {
    if (started) {
      // بدأنا في وضع المتصفح ثم ظهرت واجهة البرنامج متأخرة: نعيد التحميل من ملف البرنامج
      if (m === 'app' && mode === 'browser' && Date.now() - started < 15000) { mode = 'app'; clearTimeout(saveTimer); store = null; boot(); }
      return;
    }
    started = Date.now(); mode = m; boot();
  };
  if (apiReady()) return run('app');
  window.addEventListener('pywebviewready', () => run('app'));
  if (window.HASEEF_WAIT) return;   // نسخة الجوال: تنتظر تسجيل الدخول إلى Google Drive، ولا تعمل بلا بيانات
  setTimeout(() => {
    if (started) return;
    if (window.pywebview) {   // الواجهة موجودة لكنها لم تكتمل بعد
      const t0 = Date.now();
      const poll = setInterval(() => { if (apiReady() || Date.now() - t0 > 5000) { clearInterval(poll); run(apiReady() ? 'app' : 'browser'); } }, 100);
    } else run('browser');
  }, 500);
  // احتياط: إن ظهرت الواجهة بعد بدء وضع المتصفح دون حدث
  const late = setInterval(() => { if (apiReady()) { clearInterval(late); run('app'); } }, 250);
  setTimeout(() => clearInterval(late), 15000);
})();
