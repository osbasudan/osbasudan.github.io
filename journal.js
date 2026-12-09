'use strict';
/* الجلسات: تسجيل القراءة اليومية، وربط الملاحظة بقسم من الملخص */

function ensureProgress(p) {
  if (!p.progress || typeof p.progress !== 'object') p.progress = { page: 0, log: [] };
  p.progress.log ||= [];
  p.sessions ||= [];
  return p.progress;
}

/* قائمة الأقسام في ملخصات الكتاب (للاختيار عند التسجيل) */
function stageOptions(p) {
  const out = [];
  p.sheets.forEach((S) => S.stages.forEach((s, i) => out.push({ sheetId: S.id, stageId: s.id, label: (p.sheets.length > 1 ? S.title + ' ← ' : '') + stageTitle(S, s, i) })));
  return out;
}
const isEmptyEvent = (e) => !Object.values(e.cells).some(filled) && !e.rows.some((r) => Object.values(r.cells).some(filled));
const pageRange = (a, b) => (a && b && a !== b ? `ص ${nf(Math.min(a, b) + 1)}–${nf(Math.max(a, b))}` : b ? `ص ${nf(b)}` : '');

/* إلحاق ملاحظة الجلسة بالقسم: بند جديد في الورقة */
function appendNoteToStage(p, sheetId, stageId, session) {
  const S = p.sheets.find((x) => x.id === sheetId) || p.sheets[0];
  const s = S && S.stages.find((x) => x.id === stageId);
  if (!s) return false;
  const evCol = S.columns.find((c) => c.level === 'event');
  const rowCols = S.columns.filter((c) => c.level === 'row');
  let ev = s.events.length && isEmptyEvent(s.events[s.events.length - 1]) ? s.events[s.events.length - 1] : null;
  if (!ev) { ev = newEvent(); s.events.push(ev); }
  const text = session.note.trim();
  if (evCol) ev.cells[evCol.id] = text;
  else if (rowCols[0]) ev.rows[0].cells[rowCols[0].id] = text;
  else { const c = stageCol(S); if (c) s.cells[c.id] = [s.cells[c.id], text].filter(filled).join('\n'); }
  const pgCol = rowCols.find((c) => /الصفح|الصفحة/.test(c.title));
  const range = pageRange(session.fromPage, session.toPage);
  if (pgCol && range) ev.rows[0].cells[pgCol.id] = range;
  ev.session = session.id;
  s.answeredAt ||= Date.now();
  session.sheetId = S.id;
  session.stageId = s.id;
  return true;
}

/* حفظ جلسة قراءة: يحدّث سجل التقدّم (كما في البرنامج الأصلي) ويحفظ الملاحظة */
function recordSession(p, { page, note, target }) {
  const pr = ensureProgress(p);
  const from = pr.page || 0;
  const now = Date.now();
  page = Math.max(0, Math.round(+page || 0));
  const total = toNum(p.info.pages);
  if (total) page = Math.min(page, total);
  if (page !== from) {
    const last = pr.log[pr.log.length - 1];
    if (last && dayKey(last.at) === dayKey(now)) { last.page = page; last.at = now; } else pr.log.push({ at: now, page });
    pr.page = page;
  }
  let finished = false;
  if (total && page >= total && p.info.status !== 'read') {
    p.info.status = 'read'; p.info.finished ||= todayIso(); finished = true;
  } else if (page > 0 && p.info.status !== 'reading' && p.info.status !== 'read') {
    p.info.status = 'reading';
  }
  if (page > 0) p.info.started ||= todayIso();
  note = String(note || '').trim();
  let session = null;
  if (note || page !== from) {
    session = { id: uid(), at: now, fromPage: from, toPage: page, note };
    if (note && target) {
      const [sheetId, stageId] = target.split('|');
      appendNoteToStage(p, sheetId, stageId, session);
    }
    p.sessions.push(session);
  }
  scheduleSave(p);
  return { session, finished, delta: page - from };
}

/* نافذة «سجّل قراءة اليوم» */
async function logDialog(p, opts = {}) {
  const pr = ensureProgress(p);
  const g = progressOf(p);
  const opts2 = stageOptions(p);
  const today = dailyPages([p]).get(dayKey(Date.now())) || 0;
  const pre = opts.stageId ? opts2.find((o) => o.stageId === opts.stageId) : null;
  const res = await modal({
    title: `<span class="mt-k">سجّل قراءة اليوم</span><span class="mt-n" dir="auto">${esc(p.name)}</span>`,
    size: 'log',
    body: `<div class="log-top">
        ${coverHTML(p, 'sm')}
        <div class="log-now">
          <div class="hint">${g.page ? `وصلت إلى صفحة <b>${nf(g.page)}</b>${g.total ? ` من ${nf(g.total)}` : ''}` : 'لم تسجّل أي صفحة بعد'}${today ? ` · قرأت اليوم ${pagesWord(today)}` : ''}</div>
          ${bar(g.pct, 'lg')}
        </div>
      </div>
      <div class="seg" id="lgMode" role="tablist">
        <button type="button" data-m="read" class="${opts.page ? '' : 'on'}">قرأت عدداً من الصفحات</button>
        <button type="button" data-m="reach" class="${opts.page ? 'on' : ''}">وصلت إلى صفحة</button>
      </div>
      <div class="log-input">
        <input type="number" id="lgVal" min="0" inputmode="numeric" placeholder="0" value="${opts.page ? +opts.page : ''}">
        <span id="lgUnit">صفحة</span>
        <div class="quick" id="lgQuick" ${opts.page ? 'hidden' : ''}>${[5, 10, 20, 30].map((k) => `<button type="button" class="chip" data-q="${k}">${plusN(k)}</button>`).join('')}</div>
      </div>
      <div class="log-result" id="lgRes"></div>
      ${!g.total ? `<label class="f inline">عدد صفحات الكتاب<input type="number" id="lgTotal" min="0" placeholder="اختياري"></label>` : ''}
      <label class="f"><span>ملاحظة الجلسة <span class="opt">(اختيارية)</span></span>
        <textarea id="lgNote" rows="3" dir="auto" placeholder="فكرة لفتتك، اقتباس، أو سؤال…">${esc(opts.note || '')}</textarea></label>
      ${opts2.length ? `<label class="f">أضف الملاحظة إلى قسم من الملخص
          <select id="lgStage"><option value="">— لا، تبقى في يوميات الكتاب فقط —</option>
          ${opts2.map((o) => `<option value="${o.sheetId}|${o.stageId}" ${pre && pre.stageId === o.stageId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
          <span class="hint">تُضاف الملاحظة بنداً جديداً في هذا القسم، فيكبر الملخص مع قراءتك اليومية.</span></label>`
      : `<div class="hint soft">ليس لهذا الكتاب ملخص بعد؛ تبقى الملاحظة في يوميات الكتاب، ويمكنك ربطها بقسم لاحقاً.</div>`}`,
    buttons: [{ label: 'سجّل الجلسة', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: opts.page ? '#lgNote' : '#lgVal',
    onOpen: () => {
      let m = opts.page ? 'reach' : 'read';
      const total = () => g.total || +($('#lgTotal') && $('#lgTotal').value) || 0;
      const target = () => { const v = +$('#lgVal').value || 0; return m === 'read' ? g.page + v : v; };
      const upd = () => {
        const tg = target(), tot = total();
        const d = tg - g.page;
        $('#lgUnit').textContent = m === 'read' ? 'صفحة' : tot ? `من ${nf(tot)}` : '';
        if (!$('#lgVal').value) { $('#lgRes').innerHTML = '<span class="hint">اكتب عدد الصفحات، أو اترك الخانة فارغة لتسجيل ملاحظة فقط.</span>'; return; }
        const pct = tot ? clamp(Math.round((tg / tot) * 100), 0, 100) : 0;
        $('#lgRes').innerHTML = d < 0 ? `<span class="warn">الصفحة أقل من موضعك الحالي (${nf(g.page)})؛ سيُصحَّح الموضع.</span>`
          : `<span>ستصل إلى صفحة <b>${nf(tot ? Math.min(tg, tot) : tg)}</b>${tot ? ` · ${pct}%` : ''}</span>${d > 0 ? `<span class="plus">${pagesWord(d)} جديدة</span>` : ''}${tot && tg >= tot && p.info.status !== 'read' ? '<span class="done-tag">سيُسجَّل الكتاب مقروءاً</span>' : ''}`;
      };
      $('#lgMode').addEventListener('click', (e) => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        const cur = target();
        m = b.dataset.m;
        $$('#lgMode button').forEach((x) => x.classList.toggle('on', x === b));
        $('#lgQuick').hidden = m !== 'read';
        if ($('#lgVal').value) $('#lgVal').value = m === 'read' ? Math.max(0, cur - g.page) : cur;
        upd(); $('#lgVal').focus();
      });
      $('#lgQuick').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { $('#lgVal').value = (+$('#lgVal').value || 0) + +b.dataset.q; upd(); } });
      $('#lgVal').addEventListener('input', upd);
      $('#lgTotal')?.addEventListener('input', upd);
      upd();
      modal.validate = () => {
        if (!$('#lgVal').value && !$('#lgNote').value.trim()) { $('#lgVal').focus(); $('#lgRes').innerHTML = '<span class="warn">اكتب الصفحات أو ملاحظة على الأقل.</span>'; return false; }
        return true;
      };
      modal.read = () => ({ m, val: $('#lgVal').value, note: $('#lgNote').value, target: $('#lgStage') ? $('#lgStage').value : '', total: $('#lgTotal') ? +$('#lgTotal').value || 0 : 0 });
    },
  });
  const v = modal.read && modal.read();
  if (res !== 'ok' || !v) return null;
  if (v.total) p.info.pages = String(v.total);
  const page = v.val === '' ? pr.page : v.m === 'read' ? pr.page + (+v.val || 0) : +v.val || 0;
  const r = recordSession(p, { page, note: v.note, target: v.target });
  if (r.finished) toast(`مبارك! أنهيت «${p.name}»`, 4000);
  else if (r.session && r.session.stageId) toast('سُجّلت الجلسة وأضيفت الملاحظة إلى الملخص');
  else if (r.delta > 0) toast(`سُجّلت ${pagesWord(r.delta)}`);
  else toast('سُجّلت الملاحظة');
  render();
  return r;
}

/* ربط ملاحظة قديمة بقسم من الملخص */
async function attachDialog(p, session) {
  const opts2 = stageOptions(p);
  if (!opts2.length) return toast('أنشئ ملخصاً للكتاب أولاً');
  const res = await modal({
    title: 'أضف الملاحظة إلى قسم',
    size: 'small',
    body: `<blockquote class="q" dir="auto">${esc(session.note)}</blockquote>
      <label class="f">القسم<select id="atStage">${opts2.map((o) => `<option value="${o.sheetId}|${o.stageId}">${esc(o.label)}</option>`).join('')}</select></label>`,
    buttons: [{ label: 'أضف', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    onOpen: () => { modal.read = () => $('#atStage').value; },
  });
  const v = modal.read();
  if (res !== 'ok' || !v) return;
  const [sheetId, stageId] = v.split('|');
  appendNoteToStage(p, sheetId, stageId, session);
  scheduleSave(p);
  toast('أضيفت الملاحظة إلى الملخص');
  render();
}
