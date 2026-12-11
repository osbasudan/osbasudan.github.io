'use strict';
/* المكتب: قائمة الملخصات، «جديد» واختيار النموذج، ومسار التقدّم (المحرّر نفسه في doc.js) */

const summaryLine = (st, u) => `${u[0]}: مكتوب ${nf(st.answered)} من ${nf(st.total)} · مكتمل ${nf(st.done)} · ${u[1]}: ${nf(st.items)}`;
const deskItems = (type) => (type === 'books' ? books().filter((p) => p.sheets.length) : live().filter((p) => p.type === type));
const tplNameOf = (p) => { const tp = tplById(p.template); return tp ? tp.name : (p.template === 'legacy' ? 'جدول' : 'ملخص'); };

function renderDesk() {
  const s = vc();
  const tab = TYPES.includes(s.deskTab) ? s.deskTab : 'all';
  const q = norm(s.deskQ || '');
  const counts = Object.fromEntries(TYPES.map((t) => [t, deskItems(t).length]));
  const totalAll = TYPES.reduce((n, t) => n + counts[t], 0);
  const match = (p) => !q || norm([p.name, p.info.author, p.info.category, tplNameOf(p)].join(' ')).includes(q);
  const groups = (tab === 'all' ? TYPES : [tab]).map((t) => [t, deskItems(t).filter(match).sort((a, b) => b.updated - a.updated)]);
  const anyShown = groups.some(([, l]) => l.length);
  $('#main').innerHTML = `
    <header class="hero desk">
      <div class="hero-art" style="background-image:url(desk.jpg)"></div>
      <div class="hero-text"><h1>المكتب</h1><p>ملخصاتك ودراساتك، قسماً بعد قسم · ${nf(totalAll)} ${totalAll === 1 ? 'ملف' : 'ملفات'}</p></div>
      <div class="hero-act"><button class="btn" id="btnShortcuts" title="اختصارات الكتابة، مثل «صلعم» ← صلى الله عليه وسلم">${icon('note')}الاختصارات</button><button class="btn primary" id="btnNewSum">${icon('plus')}جديد</button></div>
    </header>
    <div class="toolbar">
      <div class="tabs">
        <button type="button" class="tab ${tab === 'all' ? 'on' : ''}" data-tab="all">الكل<span class="cnt">${nf(totalAll)}</span></button>
        ${TYPES.map((t) => `<button type="button" class="tab ${tab === t ? 'on' : ''}" data-tab="${t}">${icon(TYPE_INFO[t].icon)}${TYPE_INFO[t].name}<span class="cnt">${nf(counts[t])}</span></button>`).join('')}
      </div>
      <div class="tb-right"><label class="search">${icon('search')}<input type="search" id="deskQ" placeholder="ابحث في الملخصات" value="${esc(s.deskQ || '')}" autocomplete="off"></label></div>
    </div>
    <div id="deskBody">${anyShown ? groups.filter(([, l]) => l.length || tab !== 'all').map(([t, l]) => `
      ${tab === 'all' ? `<h2 class="grp-h">${icon(TYPE_INFO[t].icon)}${TYPE_INFO[t].name}<span>${nf(l.length)}</span></h2>` : ''}
      ${l.length ? `<div class="sgrid">${l.map(deskCard).join('')}</div>` : deskEmpty(t)}`).join('')
      : totalAll && q ? '<div class="empty"><h3>لا نتائج</h3><p>لا ملخص يطابق البحث.</p></div>' : deskEmpty(tab)}</div>`;
  $('.tabs', $('#main')).onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { s.deskTab = b.dataset.tab; scheduleSave(); renderDesk(); } };
  $('#deskQ').addEventListener('input', (e) => { s.deskQ = e.target.value; renderDesk(); const i = $('#deskQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); });
  $('#btnNewSum').onclick = () => newFlow(tab === 'all' ? null : tab);
  $('#btnShortcuts').onclick = () => shortcutsDialog();
  $('#deskBody').onclick = (e) => {
    const nb = e.target.closest('[data-new]');
    if (nb) return newFlow(nb.dataset.new === 'all' ? null : nb.dataset.new);
    const c = e.target.closest('[data-open]');
    if (c) openSummary(byId(c.dataset.open));
  };
}
function deskEmpty(t) {
  const label = t === 'all' ? 'لا ملخصات بعد' : `لا ${TYPE_INFO[t].name} بعد`;
  return `<div class="empty"><img src="desk.jpg" alt=""><h3>${label}</h3><p>${t === 'all' ? 'ابدأ ملخصاً لكتاب أو سلسلة أو موضوع أو دراسة.' : TYPE_INFO[t].desc}</p>
    <button class="btn primary" data-new="${t}">${icon('plus')}${t === 'all' ? 'ملخص جديد' : 'أنشئ ' + TYPE_INFO[t].one}</button></div>`;
}
function deskCard(p) {
  const S = p.sheets[p.active] || p.sheets[0];
  const st = sheetStats(S);
  const u = unitsOf(p);
  const notes = (p.sessions || []).filter((x) => x.stageId).length;
  const sub = p.type === 'books' ? p.info.author : p.type === 'series' ? p.info.presenter : p.info.category;
  return `<article class="scard t-${p.type}" data-open="${p.id}" tabindex="0">
    <div class="sc-top">${p.type === 'books' ? coverHTML(p, 'xs') : `<span class="sc-ic">${icon(TYPE_INFO[p.type].icon)}</span>`}
      <div class="sc-t"><h3 dir="auto">${esc(p.name)}</h3><small dir="auto">${esc(sub || TYPE_INFO[p.type].one)}</small></div>
      ${ring(st.pct, 50, 5, st.pct + '%')}</div>
    <div class="sc-tpl">${esc(tplNameOf(p))}</div>
    <div class="sc-dots" title="${nf(st.answered)} من ${nf(st.total)}">${S.stages.slice(0, 40).map((s) => `<i class="${s.doneAt ? 'd' : stageAnswered(S, s) ? 'a' : ''}"></i>`).join('')}${S.stages.length > 40 ? '<em>…</em>' : ''}</div>
    ${p.type === 'studies' ? studySpark(p, S) : ''}
    <div class="sc-foot"><span>مكتوب ${nf(st.answered)} من ${nf(st.total)}${st.done ? ` · مكتمل ${nf(st.done)}` : ''}</span>
      <span>${notes ? `${icon('note')}${nf(notes)} من اليوميات · ` : ''}${relDay(p.updated)}</span></div>
  </article>`;
}

/* ================= «جديد»: النوع ← النموذج ← العنوان ================= */
async function newFlow(type) {
  let step = type ? 2 : 1;
  let tp = null;
  for (;;) {
    if (step === 1) {
      const r = await modal({
        title: 'ملف جديد في المكتب', size: 'wide',
        body: `<p class="hint">ماذا تريد أن تلخّص؟</p><div class="choices four">${TYPES.map((t) => `<button type="button" data-c="${t}">${icon(TYPE_INFO[t].icon)}<b>${TYPE_INFO[t].one}</b><span>${TYPE_INFO[t].desc}</span></button>`).join('')}</div>`,
        buttons: [{ label: 'إلغاء', value: null, cls: 'ghost' }],
        onOpen: () => { $('#modalBody .choices').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) modal.close(b.dataset.c); }; },
      });
      if (!r) return;
      type = r; step = 2;
    }
    if (step === 2) {
      tp = await templateDialog(type, { back: true });
      if (tp === 'back') { step = 1; continue; }
      if (!tp) return;
      step = 3;
    }
    if (step === 3) {
      const r = type === 'books' ? await pickBookDialog(tp) : await titleDialog(type, tp);
      if (r === 'back') { step = 2; continue; }
      return;
    }
  }
}
function tplCard(tp, mine) {
  const stages = tp.cols.filter((c) => c.level === 'stage').map((c) => c.title);
  const rest = tp.cols.filter((c) => c.level !== 'stage').map((c) => c.title);
  const u = tp.units || ['قسم', 'بند'];
  return `<div class="tpl-w"><button type="button" class="tpl ${mine ? 'mine' : ''}" data-tpl="${esc(tp.id)}">
    <b dir="auto">${esc(tp.name)}</b>${tp.desc ? `<span class="d">${esc(tp.desc)}</span>` : mine ? `<span class="d">نموذجك الخاص${tp.created ? ' · ' + shortDate(tp.created) : ''}</span>` : ''}
    <span class="tpl-u">${esc(u[0])} ← ${esc(u[1])}</span>
    <span class="tpl-cols">${[...stages, ...rest].map((c) => `<i>${esc(c)}</i>`).join('')}</span>
    <span class="tpl-seed">${tp.seed && tp.seed.length ? `${icon('check')}${nf(tp.seed.length)} ${tp.seed.length > 10 ? 'قسماً جاهزاً' : 'أقسام جاهزة'}` : 'تبدأ بقسم فارغ وتضيف ما تشاء'}</span></button>
    ${mine ? `<button type="button" class="tpl-x" data-deltpl="${esc(tp.id)}" title="احذف هذا النموذج">${icon('x')}</button>` : ''}</div>`;
}
/* اختيار النموذج: الجاهزة، ثم «نماذجي»، ثم «ورقة فارغة» و«أنشئ نموذجك الخاص» */
async function templateDialog(type, opts = {}) {
  for (;;) {
    const builtIn = TEMPLATES.filter((x) => x.type === type || (x.also || []).includes(type));
    const mine = myTemplatesOf(type);
    let picked = null;
    const fb = opts.forBook;
    const r = await modal({
      title: fb ? `لخّص «${esc(fb.name)}»` : `اختر نموذج ${TYPE_INFO[type].one}`,
      size: 'xwide',
      body: `${fb ? `<div class="tpl-for">${coverHTML(fb, 'sm')}<div><b dir="auto">${esc(fb.name)}</b><small dir="auto">${esc(fb.info.author || '')}</small><span class="hint">النموذج يحدّد أقسام الملخص وحقوله. يمكنك إضافة الأقسام وحذفها لاحقاً.</span></div></div>`
          : '<p class="hint">النموذج يحدّد أقسام الملخص وحقوله. يمكنك إضافة الأقسام وحذفها لاحقاً.</p>'}
        <div class="tpls">${builtIn.map((tp) => tplCard(tp)).join('')}</div>
        ${mine.length ? `<h3 class="tpl-grp">${icon('template')}نماذجي<span>${nf(mine.length)}</span></h3><div class="tpls">${mine.map((tp) => tplCard(tp, true)).join('')}</div>` : ''}
        <h3 class="tpl-grp">${icon('pen')}أو ابدأ بطريقتك</h3>
        <div class="tpls own">
          <button type="button" class="tpl own-c" data-tpl="blank">${icon('file')}<b>ورقة فارغة</b><span class="d">قسم ← نقطة ← ملاحظة، بلا أسئلة ولا حقول جاهزة. تبدأ بقسم واحد فارغ.</span></button>
          <button type="button" class="tpl own-c" data-build="1">${icon('template')}<b>أنشئ نموذجك الخاص</b><span class="d">سمِّ الوحدتين واختر الأعمدة ومستوياتها وألوانها، ويُحفظ في «نماذجي» لتعيد استعماله.</span></button>
        </div>`,
      buttons: [...(opts.back ? [{ label: 'رجوع', value: 'back', cls: 'ghost' }] : []), { label: 'إلغاء', value: null, cls: 'ghost' }],
      onOpen: () => {
        $('#modalBody').onclick = (e) => {
          const x = e.target.closest('[data-deltpl]');
          if (x) { picked = x.dataset.deltpl; return modal.close('del'); }
          if (e.target.closest('[data-build]')) return modal.close('build');
          const b = e.target.closest('[data-tpl]');
          if (b) { picked = tplById(b.dataset.tpl); modal.close('pick'); }
        };
      },
    });
    if (r === 'back') return 'back';
    if (r === 'pick') return picked;
    if (r === 'build') { const tp = await templateBuilder(type); if (tp) return tp; continue; }
    if (r === 'del') {
      const tp = store.templates.find((x) => x.id === picked);
      if (tp && (await confirmBox(`حذف النموذج «${tp.name}»؟`, 'لا تتأثر الملخصات التي أنشأتها به؛ يُحذف النموذج من القائمة فقط.'))) {
        store.templates = store.templates.filter((x) => x !== tp); scheduleSave(); toast('حُذف النموذج');
      }
      continue;
    }
    return null;
  }
}
async function titleDialog(type, tp) {
  const r = await modal({
    title: `${TYPE_INFO[type].one} جديد${type === 'series' || type === 'studies' ? 'ة' : ''}`, size: 'small',
    body: `<div class="tpl-picked">${icon('check')}النموذج: <b>${esc(tp.name)}</b></div>
      <label class="f">العنوان<input id="ntName" dir="auto" placeholder="${type === 'topics' ? 'مثال: علم التاريخ' : type === 'series' ? 'مثال: شرح الأربعين النووية' : 'عنوان الدراسة'}"></label>
      ${type === 'series' ? '<label class="f">المقدّم<input id="ntSub" dir="auto"></label>' : `<label class="f">التصنيف<input id="ntSub" dir="auto" list="catList2"><datalist id="catList2">${catOptions()}</datalist></label>`}`,
    buttons: [{ label: 'أنشئ', value: 'ok', cls: 'primary' }, { label: 'رجوع', value: 'back', cls: 'ghost' }],
    focus: '#ntName',
    onOpen: () => {
      modal.validate = () => { if (!$('#ntName').value.trim()) { $('#ntName').classList.add('bad'); $('#ntName').focus(); return false; } return true; };
      modal.read = () => ({ name: $('#ntName').value.trim(), sub: $('#ntSub').value.trim() });
    },
  });
  if (r !== 'ok') return r;
  const d = modal.read();
  const info = type === 'series' ? { presenter: d.sub } : { category: d.sub };
  const p = normalizeProject({ id: uid(), type, name: d.name, template: tp.id, created: Date.now(), info, comments: [], sheets: [sheetFromTpl(d.name, tp)] });
  store.projects.push(p);
  scheduleSave(p);
  openSummary(p, { fresh: true });
  return 'ok';
}
async function pickBookDialog(tp) {
  const free = books().filter((p) => !p.sheets.length).sort((a, b) => (lastRead(b) - lastRead(a)) || a.name.localeCompare(b.name, 'ar'));
  let pick = null;
  const r = await modal({
    title: 'أي كتاب تلخّص؟', size: 'wide',
    body: `<div class="tpl-picked">${icon('check')}النموذج: <b>${esc(tp.name)}</b></div>
      ${free.length ? `<div class="pick-books">${free.map((p) => `<button type="button" class="pb" data-b="${p.id}">${coverHTML(p, 'xs')}<span><b dir="auto">${esc(p.name)}</b><small dir="auto">${esc(p.info.author || '')} ${statusPill(p.info.status)}</small></span></button>`).join('')}</div>` : '<p class="hint">كل كتب مكتبتك لها ملخصات.</p>'}
      <div class="or">أو كتاب ليس في مكتبتك بعد</div>
      <div class="row-title"><label class="f grow">عنوان الكتاب<input id="pbName" dir="auto"></label><button type="button" class="btn" id="pbNew">${icon('plus')}أضفه ولخّصه</button></div>`,
    buttons: [{ label: 'رجوع', value: 'back', cls: 'ghost' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    noEnter: true,
    onOpen: () => {
      $('#modalBody').onclick = (e) => {
        const b = e.target.closest('[data-b]');
        if (b) { pick = byId(b.dataset.b); modal.close('pick'); }
        if (e.target.closest('#pbNew')) {
          const n = $('#pbName').value.trim();
          if (!n) { $('#pbName').classList.add('bad'); return $('#pbName').focus(); }
          pick = normalizeProject({ id: uid(), type: 'books', name: n, template: '', created: Date.now(), info: { status: 'reading', started: todayIso() }, comments: [], sheets: [], progress: { page: 0, log: [] }, sessions: [] });
          store.projects.push(pick);
          modal.close('pick');
        }
      };
    },
  });
  if (r !== 'pick') return r;
  createBookSummary(pick, tp);
  return 'ok';
}
function createBookSummary(p, tp) {
  p.template = tp.id;
  p.sheets = [sheetFromTpl(p.name, tp)];
  p.active = 0;
  scheduleSave(p);
  toast('أُنشئ الملخص');
  openSummary(p, { fresh: true });
}
async function summarizeBook(p) {
  const tp = await templateDialog('books', { forBook: p });
  if (tp && tp !== 'back') createBookSummary(p, tp);
}


/* ================= مسار التقدّم (يستعمله المكتب ولوحة المستند) ================= */
function stageMarks(S) {
  const pts = [];
  S.stages.forEach((s, i) => {
    if (s.answeredAt) pts.push({ at: s.answeredAt, kind: 'a', s, i });
    if (s.doneAt) pts.push({ at: s.doneAt, kind: 'd', s, i });
  });
  return pts.sort((a, b) => a.at - b.at);
}
function cumulativeSeries(p, S) {
  const marks = stageMarks(S).filter((m) => m.kind === 'a');
  const start = Math.min(p.created, ...marks.map((m) => m.at));
  const end = Math.max(Date.now(), start + DAY);
  return { start, end, marks };
}
function studySpark(p, S) {
  const { start, end, marks } = cumulativeSeries(p, S);
  const W = 240, H = 34, n = S.stages.length || 1;
  const x = (t) => ((t - start) / (end - start)) * W;
  const y = (k) => H - 3 - (k / n) * (H - 6);
  let d = `M${(W - x(start)).toFixed(1)},${y(0)}`;
  marks.forEach((m, k) => { const xx = (W - x(m.at)).toFixed(1); d += ` L${xx},${y(k)} L${xx},${y(k + 1)}`; });
  d += ` L${(W - x(end)).toFixed(1)},${y(marks.length)}`;
  const area = `${d} L${(W - x(end)).toFixed(1)},${H} L${(W - x(start)).toFixed(1)},${H} Z`;
  return `<div class="sc-spark"><svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="${area}"/><path class="sl" d="${d}"/></svg>
    <small>مسار الإنجاز منذ ${shortDate(start)}</small></div>`;
}
function progressPath(p, S) {
  const { start, end, marks } = cumulativeSeries(p, S);
  const all = stageMarks(S).slice().reverse();
  const W = 300, H = 120, n = S.stages.length || 1;
  const x = (t) => W - 8 - ((t - start) / (end - start)) * (W - 16);   // الزمن من اليمين إلى اليسار
  const y = (k) => H - 18 - (k / n) * (H - 30);
  let d = `M${x(start).toFixed(1)},${y(0)}`;
  marks.forEach((m, k) => { const xx = x(m.at).toFixed(1); d += ` L${xx},${y(k)} L${xx},${y(k + 1)}`; });
  d += ` L${x(end).toFixed(1)},${y(marks.length)}`;
  const area = `${d} L${x(end).toFixed(1)},${y(0)} Z`;
  const dots = stageMarks(S).filter((m) => m.kind === 'd').map((m) => `<circle cx="${x(m.at).toFixed(1)}" cy="${y(n * 0 + marks.filter((a) => a.at <= m.at).length)}" r="4" class="dm"><title>${esc(stageTitle(S, m.s, m.i))} — مكتمل ${shortDate(m.at)}</title></circle>`).join('');
  return `<div class="ppath"><svg viewBox="0 0 ${W} ${H}" class="pp-svg">
      <line x1="8" x2="${W - 8}" y1="${y(0)}" y2="${y(0)}" class="ax"/><line x1="8" x2="${W - 8}" y1="${y(n)}" y2="${y(n)}" class="gl"/>
      <path d="${area}" class="ar"/><path d="${d}" class="ln"/>${dots}
      <text x="${W - 8}" y="${H - 3}" text-anchor="start" class="tx">${shortDate(start)}</text><text x="8" y="${H - 3}" text-anchor="end" class="tx">اليوم</text>
      <text x="${W - 8}" y="${y(n) - 4}" text-anchor="start" class="tx">الكل ${nf(n)}</text></svg>
    <div class="pp-legend"><span><i class="la"></i>بدأت الكتابة فيه</span><span><i class="ld"></i>أنهيته</span></div>
    ${all.length ? `<ul class="pp-list">${all.slice(0, 12).map((m) => `<li data-jump="${m.s.id}"><span class="${m.kind}">${m.kind === 'd' ? 'أنهيت' : 'بدأت'}</span><b dir="auto">${esc(stageTitle(S, m.s, m.i))}</b><time>${shortDate(m.at)}</time></li>`).join('')}</ul>`
      : '<p class="hint">ابدأ الكتابة في أي قسم ليظهر تقدّمك هنا.</p>'}</div>`;
}
