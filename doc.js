'use strict';
/* المستند: الملخص كتابةٌ متصلة لا جدول (محرّر «الدفتر» داخل «يوميات القراءة»).
   كل قسم (stage) عنوان مرقّم مبني من خاناته، والسؤال الموجّه سطر هادئ تحته،
   وكل بند (event) نقطة بعنوان فرعي، وخانات السطر (row) فقرات معنونة في الهامش وملوّنة بلون عمودها.
   وعلى اليمين «المحتويات» شجرةً متداخلة: القسم ← نقاطه ← ملاحظاتها. */

const D = { p: null, S: null, pid: null, sid: null, owners: [], open: new Set(), collapsed: new Set(), statsT: null, raf: 0, pane: 'toc' };
const toIndic = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const countWords = (s) => { const t = String(s || '').trim(); return t ? t.split(/\s+/).length : 0; };
const pWords = (n) => (n === 0 ? 'لا كلمات بعد' : n === 1 ? 'كلمة واحدة' : n === 2 ? 'كلمتان' : n <= 10 ? `${nf(n)} كلمات` : `${nf(n)} كلمة`);
const fem = (u) => /[ةى]$/.test(u);
const addLabel = (u) => (fem(u) ? `${u} جديدة` : `${u} جديد`);
const theUnit = (u) => (u.startsWith('ال') ? u : 'ال' + u);
const nodeText = (s, n = 60) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/* لون هادئ من لون العمود (ألوان الأعمدة فاتحة جداً، فنشتق منها حبراً أغمق) */
function inkOf(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  if (l < 0.25 || s < 0.05) return null;          // الأسود/الرمادي: بلا لون
  return `hsl(${Math.round(h)} ${Math.round(clamp(s * 100, 28, 48))}% 36%)`;
}
const colHex = (c) => (c && /^#[0-9a-f]{6}$/i.test(c.color || '') && c.color.toLowerCase() !== '#1d1d1f' ? c.color : '');
const isQuoteCol = (c) => /اقتباس|الاقتباس|شاهد|الشواهد|نصوص|النص|quote/i.test(c.title || '') || ['#fff7d6', '#fff3c4', '#fdf3c4', '#fff8dc'].includes((c.color || '').toLowerCase());

function colsOf(S) {
  const stageCols = S.columns.filter((c) => c.level === 'stage');
  const head = stageCols.find((c) => c.role === 'stage') || stageCols.find((c) => c.role !== 'date') || null;
  const isQ = (c) => /سؤال|السؤال|question/i.test(c.title || '');
  const evCols = S.columns.filter((c) => c.level === 'event');
  return {
    head,
    dateC: stageCols.filter((c) => c.role === 'date' && c !== head),
    qCols: stageCols.filter((c) => c !== head && c.role !== 'date' && isQ(c)),
    metaCols: stageCols.filter((c) => c !== head && c.role !== 'date' && !isQ(c)),
    evCols,
    evHead: evCols[0] || null,
    evMeta: evCols.slice(1),
    rowCols: S.columns.filter((c) => c.level === 'row'),
  };
}
/* حالة القسم: مكتمل (أو عُلّم مكتملاً) / قيد الكتابة / فارغ */
function secState(S, st) {
  if (st.doneAt) return 'full';
  const ev = S.columns.filter((c) => c.level === 'event').map((c) => c.id);
  const rw = S.columns.filter((c) => c.level === 'row').map((c) => c.id);
  let any = false, full = false;
  st.events.forEach((e) => {
    const head = ev.some((id) => filled(e.cells[id]));
    const body = e.rows.some((r) => rw.some((id) => filled(r.cells[id])));
    if (head || body) any = true;
    if ((head || !ev.length) && (body || !rw.length) && (head || body)) full = true;
  });
  return full ? 'full' : any ? 'part' : 'empty';
}
function docStats(S) {
  let words = 0;
  const add = (cells) => Object.values(cells || {}).forEach((v) => { words += countWords(v); });
  const states = S.stages.map((st) => {
    add(st.cells);
    st.events.forEach((e) => { add(e.cells); e.rows.forEach((r) => add(r.cells)); });
    return secState(S, st);
  });
  const full = states.filter((x) => x === 'full').length;
  const part = states.filter((x) => x === 'part').length;
  const n = states.length;
  return { n, full, part, words, states, pct: n ? Math.round(((full + part * 0.5) / n) * 100) : 0 };
}
/* ما يقابل التاريخ في التقويم الآخر. رقم بلا «هـ» أو «م»: يُفهم بتقويم الملف المعتاد إن اختير من قبل،
   وإلا ظهر زرّان ليختار المستخدم تقويمه. */
function dateBare(v) {
  try { return !parseDate(String(v), null) && parseDate(String(v), 'h') ? true : false; } catch { return false; }
}
function eqText(v) {   // للتصدير: نص فقط
  if (!filled(v)) return '';
  try {
    let d = parseDate(String(v), null);
    if (!d && D.p && D.p.dateCal) d = parseDate(String(v), D.p.dateCal);
    return d && d.cal ? 'يوافق ' + equivText(d) : '';
  } catch { return ''; }
}
function eqHTML(v) {
  if (!filled(v)) return '';
  try {
    let d = parseDate(String(v), null);
    if (!d && D.p && D.p.dateCal) d = parseDate(String(v), D.p.dateCal);
    if (d && d.cal) return `<span class="deq-l">يوافق</span> <bdi class="deq-v" data-noi18n>${esc(equivText(d))}</bdi>`;
    if (!dateBare(v)) return '';
    const s = SUF[dLang()];
    return `<span class="deq-ask">هجري أم ميلادي؟</span><button type="button" class="deq-cal" data-act="dateCal" data-cal="h" title="هجري" tabindex="-1" data-noi18n>${esc(s.h)}</button><button type="button" class="deq-cal" data-act="dateCal" data-cal="g" title="ميلادي" tabindex="-1" data-noi18n>${esc(s.g)}</button>`;
  } catch { return ''; }
}
/* يكتب علامة التقويم بعد الرقم (مثل «200 هـ») ويتذكّرها تقويماً معتاداً لهذا الملف */
function dateMark(el, cal) {
  const v = readCE(el).trim();
  if (!v || !dateBare(v)) return;
  el.textContent = `${v} ${cal === 'h' ? SUF[dLang()].h : SUF[dLang()].g}`;
  D.p.dateCal = cal;
  onInput(el);
}
const cellOf = (o, c) => String((o.cells && o.cells[c.id]) || '').trim();
const stageHeadText = (st, C) => (C.head && cellOf(st, C.head)) || (C.dateC[0] && cellOf(st, C.dateC[0])) || '';
// ملاحظات القراءة المرتبطة بالقسم، عدا ما أُضيف منها نقطةً في القسم نفسه (حتى لا تظهر مرتين)
const linkedNotes = (p, st) => (p.sessions || []).filter((x) => x.stageId === st.id && filled(x.note)
  && !(st.events || []).some((e) => e.session === x.id)).sort((a, b) => a.at - b.at);
const sesLine = (ss) => `${WEEKDAYS[new Date(ss.at).getDay()]} ${shortDate(ss.at)}${ss.toPage ? ' · ' + pageRange(ss.fromPage, ss.toPage) : ''}`;

/* خانة قابلة للكتابة */
function ce(obj, col, { tag = 'div', cls = '', ph = '', single = false, key = '' } = {}) {
  const i = D.owners.push({ obj, col }) - 1;
  const v = (obj.cells && obj.cells[col.id]) || '';
  return `<${tag} class="ce ${cls}${String(v).trim() ? '' : ' is-empty'}" contenteditable="plaintext-only" spellcheck="false" data-i="${i}" data-k="${esc(key)}" data-ph="${esc(ph)}"${single ? ' data-single="1"' : ''}${col.role === 'date' ? ' data-date="1" title="اكتب التاريخ مع هـ أو م (مثل 1377 م أو رمضان 1445) ليظهر ما يوافقه"' : ''}>${esc(v)}</${tag}>`;
}
const toolBtn = (act, ic, title, cls = '') => `<button type="button" class="dtb ${cls}" data-act="${act}" title="${esc(title)}" tabindex="-1">${icon(ic)}</button>`;

/* ---------- بناء المستند ---------- */
function secHTML(st, si, C, u) {
  const p = D.p;
  const state = secState(D.S, st);
  const dates = C.dateC.map((c) => `<span class="ds-date"><span class="lbl">${esc(c.title)}</span>${ce(st, c, { tag: 'span', cls: 'date-ce', ph: '—', single: true, key: `s:${st.id}:${c.id}` })}<span class="deq">${eqHTML(st.cells[c.id])}</span></span>`).join('');
  const done = st.doneAt ? `<span class="ds-done">${icon('check')}مكتمل · ${shortDate(st.doneAt)}</span>` : '';
  const head = C.head
    ? ce(st, C.head, { tag: 'span', cls: 'ds-title', ph: `عنوان ${theUnit(u[0])}`, single: true, key: `s:${st.id}:${C.head.id}` })
    : `<span class="ds-title static">${esc(u[0])} ${toIndic(si + 1)}</span>`;
  const qs = C.qCols.map((c) => ce(st, c, { tag: 'p', cls: 'ds-q', ph: c.title, key: `s:${st.id}:${c.id}` })).join('');
  const meta = C.metaCols.map((c) => `<div class="dfield"><span class="lbl">${esc(c.title)}</span>${ce(st, c, { cls: 'dfield-v', ph: '…', key: `s:${st.id}:${c.id}` })}</div>`).join('');
  const notes = linkedNotes(p, st);
  return `<section class="dsec st-${state}" id="ds-${esc(st.id)}" data-s="${esc(st.id)}">
    <div class="dtools ds-tools">
      ${toolBtn('secUp', 'up', 'انقله إلى أعلى')}${toolBtn('secDown', 'down', 'انقله إلى أسفل')}
      ${toolBtn('secAdd', 'plus', `أضف ${u[0]} بعده`)}
      ${p.type === 'books' ? toolBtn('secLog', 'clock', 'سجّل جلسة قراءة لهذا القسم') : ''}
      ${toolBtn('secDone', 'check', st.doneAt ? 'ألغِ علامة الاكتمال' : 'علّمه مكتملاً', st.doneAt ? 'on' : '')}
      ${toolBtn('secDel', 'trash', `احذف ${theUnit(u[0])}`, 'danger')}
    </div>
    ${dates || done ? `<div class="ds-top">${dates}${done}</div>` : ''}
    <h2 class="ds-h"><span class="ds-num">${toIndic(si + 1)}</span>${head}</h2>
    ${qs}${meta ? `<div class="dfields">${meta}</div>` : ''}
    <div class="dpoints">${st.events.map((e, ei) => ptHTML(st, e, si, ei, C, u)).join('')}</div>
    <button type="button" class="dadd-pt" data-act="ptAddEnd">${icon('plus')}${esc(addLabel(u[1]))}</button>
    ${notes.length ? `<aside class="dses"><div class="dses-h">${icon('note')}من يوميات القراءة</div>${notes.map((ss) => `
      <div class="dses-i" data-ses="${esc(ss.id)}"><time>${sesLine(ss)}</time><p dir="auto">${esc(ss.note)}</p></div>`).join('')}</aside>` : ''}
  </section>`;
}
function ptHTML(st, e, si, ei, C, u) {
  const head = C.evHead ? ce(e, C.evHead, { tag: 'span', cls: 'dpt-title', ph: C.evHead.title, single: true, key: `e:${e.id}:${C.evHead.id}` }) : '';
  const meta = C.evMeta.map((c) => `<div class="dfield"><span class="lbl">${esc(c.title)}</span>${ce(e, c, { cls: 'dfield-v', ph: '…', key: `e:${e.id}:${c.id}` })}</div>`).join('');
  const ss = e.session && (D.p.sessions || []).find((x) => x.id === e.session);
  return `<div class="dpt${C.evHead && !hasText(e) ? ' is-blank' : ''}" data-e="${esc(e.id)}">
    <div class="dtools dpt-tools">
      ${toolBtn('ptUp', 'up', 'إلى أعلى')}${toolBtn('ptDown', 'down', 'إلى أسفل')}${toolBtn('ptAdd', 'plus', `أضف ${u[1]} بعدها`)}${toolBtn('ptDel', 'trash', `احذف ${theUnit(u[1])}`, 'danger')}
    </div>
    ${ss ? `<span class="dpt-ses" title="${esc(hijriText(ss.at))}">${icon('note')}من جلسة ${shortDate(ss.at)}${ss.toPage ? ' · ' + pageRange(ss.fromPage, ss.toPage) : ''}</span>` : ''}
    <h3 class="dpt-h"><span class="dpt-num">${toIndic(si + 1)}.${toIndic(ei + 1)}</span>${head}</h3>
    ${meta ? `<div class="dfields">${meta}</div>` : ''}
    <div class="drows">${e.rows.map((r) => rowHTML(e, r, C)).join('')}</div>
  </div>`;
}
function rowHTML(e, r, C) {
  if (!C.rowCols.length) return '';
  let show = C.rowCols.filter((c) => filled(r.cells[c.id]) || D.open.has(r.id + ':' + c.id));
  if (!show.length) show = [C.rowCols[0]];
  const hidden = C.rowCols.filter((c) => !show.includes(c));
  return `<div class="drow" data-r="${esc(r.id)}">
    ${show.map((c) => paraHTML(r, c, c === C.rowCols[0])).join('')}
    <div class="drow-foot">
      ${hidden.map((c) => { const ink = inkOf(c.color); return `<button type="button" class="dchip" data-act="openCell" data-c="${esc(c.id)}" tabindex="-1"${ink ? ` style="--ink:${ink}"` : ''}>${icon('plus')}${esc(c.title)}</button>`; }).join('')}
      <span class="spacer"></span>
      <button type="button" class="dmini" data-act="rowAdd" tabindex="-1">${icon('plus')}ملاحظة أخرى</button>
      ${e.rows.length > 1 ? `<button type="button" class="dmini" data-act="rowDel" tabindex="-1">${icon('trash')}احذف الملاحظة</button>` : ''}
    </div>
  </div>`;
}
function paraHTML(r, c, primary) {
  const ink = inkOf(c.color);
  return `<div class="dpara${ink ? ' tinted' : ''}" data-c="${esc(c.id)}"${primary ? ' data-primary="1"' : ''}${ink ? ` style="--ink:${ink};--tint:${c.color}"` : ''}>
    <div class="dpara-lbl">${esc(c.title)}</div>
    ${ce(r, c, { cls: 'dpara-body', ph: `اكتب ${c.title}…`, key: `r:${r.id}:${c.id}` })}
    ${c.role === 'date' ? `<span class="deq">${eqHTML(r.cells[c.id])}</span>` : ''}
  </div>`;
}
function docBodyHTML() {
  const { p, S } = D;
  const C = colsOf(S), u = unitsOf(p);
  D.owners = [];
  const tp = tplById(p.template);
  const kind = p.type === 'books' ? 'ملخص كتاب' : TYPE_INFO[p.type].one;
  const who = p.type === 'books' ? p.info.author : p.type === 'series' ? p.info.presenter : p.info.category;
  const sub = [who, tp ? tp.name : null, `بدأ في ${gregText(p.created)}`].filter(filled);
  D.owners.push({ title: true });
  return `<header class="dk-head">
      ${p.type === 'books' ? `<div class="dk-cover" data-act="bookPage" title="صفحة الكتاب">${coverHTML(p, 'md')}</div>` : ''}
      <div class="dk-kind">${esc(kind)}</div>
      <h1 class="ce dk-title${S.title ? '' : ' is-empty'}" contenteditable="plaintext-only" spellcheck="false" data-i="0" data-k="title" data-single="1" data-ph="عنوان المستند">${esc(S.title)}</h1>
      <div class="dk-sub">${sub.map(esc).join('<i class="sep">·</i>')}</div>
    </header>
    <div class="dk-rule"></div>
    ${S.stages.map((st, si) => secHTML(st, si, C, u)).join('')}
    <div class="dk-end"><button type="button" class="dadd-sec" data-act="secAddEnd">${icon('plus')}${esc(addLabel(u[0]))}</button></div>`;
}

/* ---------- المحتويات: شجرة متداخلة ---------- */
function tocTreeHTML() {
  const { p, S } = D;
  const C = colsOf(S), st = docStats(S), u = unitsOf(p);
  return S.stages.map((s, i) => {
    const t = stageHeadText(s, C);
    const kids = [];
    s.events.forEach((e, ei) => {
      const rows = e.rows.map((r) => { const c = C.rowCols.find((x) => filled(r.cells[x.id])); return c ? { r, c, t: r.cells[c.id] } : null; }).filter(Boolean);
      const et = C.evCols.map((c) => e.cells[c.id]).find(filled) || '';
      if (!filled(et) && !rows.length) return;
      const label = filled(et) ? esc(nodeText(et, 64)) : C.evCols.length ? '<em>بلا عنوان</em>' : `<em>${esc(u[1])} ${toIndic(ei + 1)}</em>`;
      kids.push(`<li class="tn2"><div class="tn-r" data-go="e:${esc(e.id)}"><span class="tn-n">${toIndic(i + 1)}.${toIndic(ei + 1)}</span><span class="t">${label}</span></div>
        ${rows.length ? `<ol>${rows.map((x) => { const ink = inkOf(x.c.color); return `<li class="tn3"><div class="tn-r" data-go="r:${esc(x.r.id)}" title="${esc(x.c.title)}"><i class="cd"${ink ? ` style="--c:${ink}"` : ''}></i><span class="t">${esc(nodeText(x.t, 70)) || esc(x.c.title)}</span></div></li>`; }).join('')}</ol>` : ''}</li>`);
    });
    linkedNotes(p, s).forEach((ss) => kids.push(`<li class="tn2 note"><div class="tn-r" data-go="n:${esc(ss.id)}" title="من يوميات القراءة · ${esc(shortDate(ss.at))}">${icon('note')}<span class="t">${esc(nodeText(ss.note, 64))}</span></div></li>`));
    const has = kids.length > 0;
    const col = D.collapsed.has(s.id);
    const stTitle = st.states[i] === 'full' ? 'مكتمل' : st.states[i] === 'part' ? 'قيد الكتابة' : 'فارغ';
    return `<li class="tn1 s-${st.states[i]}${col ? ' col' : ''}" data-sn="${esc(s.id)}">
      <div class="tn-r" data-go="s:${esc(s.id)}">
        ${has ? `<button type="button" class="tn-chev" data-chev="${esc(s.id)}" title="${col ? 'توسيع' : 'طي'}">${icon('chev')}</button>` : '<span class="tn-chev none"></span>'}
        <i class="tdot" title="${stTitle}"></i><span class="tn-n">${toIndic(i + 1)}</span><span class="t">${t ? esc(nodeText(t, 80)) : '<em>بلا عنوان</em>'}</span>
        ${has && col ? `<span class="tn-c">${toIndic(kids.length)}</span>` : ''}
      </div>
      ${has && !col ? `<ol>${kids.join('')}</ol>` : ''}
    </li>`;
  }).join('');
}
function tocHTML() {
  const { p, S } = D;
  const st = docStats(S);
  const isBook = p.type === 'books';
  const notes = isBook ? (p.sessions || []).filter((x) => filled(x.note)).sort((a, b) => b.at - a.at) : [];
  const tabs = `<div class="tc-tabs seg small">
    <button type="button" data-pane="toc" class="${D.pane === 'toc' ? 'on' : ''}">المحتويات</button>
    <button type="button" data-pane="side" class="${D.pane === 'side' ? 'on' : ''}">${isBook ? `ملاحظات القراءة${notes.length ? ` <em>${nf(notes.length)}</em>` : ''}` : p.type === 'studies' ? 'مسار الدراسة' : 'مسار التقدّم'}</button></div>`;
  let body;
  if (D.pane === 'toc') {
    body = `<div class="tc-head"><b>المحتويات</b><span class="tc-pct">${toIndic(st.pct)}٪</span></div>
      <div class="tc-bar"><span style="width:${st.pct}%"></span></div>
      <div class="tc-sub">${toIndic(st.full)} من ${toIndic(st.n)} مكتمل${st.part ? ` · ${toIndic(st.part)} قيد الكتابة` : ''}</div>
      <div class="tc-tools"><button type="button" class="link" data-tc="expand">${icon('expand')}توسيع الكل</button><button type="button" class="link" data-tc="collapse">${icon('collapse')}طي الكل</button></div>
      <div class="tc-scroll" id="tcScroll"><ol class="tc-tree" id="tcTree">${tocTreeHTML()}</ol></div>
      <div class="tc-legend"><span><i class="tdot s-full"></i>مكتمل</span><span><i class="tdot s-part"></i>قيد الكتابة</span><span><i class="tdot"></i>فارغ</span></div>`;
  } else if (isBook) {
    body = `<div class="tc-scroll" id="tcScroll">${notes.length ? `<div class="snotes">${notes.slice(0, 60).map((ss) => {
      const S2 = p.sheets.find((x) => x.id === ss.sheetId);
      const i = S2 ? S2.stages.findIndex((x) => x.id === ss.stageId) : -1;
      const here = S2 === S && i >= 0;
      return `<div class="sn"><time>${sesLine(ss)}</time><p dir="auto">${esc(ss.note)}</p>
        ${here ? `<button type="button" class="link" data-go="n:${esc(ss.id)}">${icon('link')}${esc(nodeText(stageTitle(S, S.stages[i], i), 40))}</button>`
          : i >= 0 ? `<span class="hint">في ورقة «${esc(S2.title)}»</span>` : `<button type="button" class="link" data-attach="${esc(ss.id)}">${icon('plus')}أضفها إلى قسم</button>`}</div>`;
    }).join('')}</div>` : '<p class="hint pad">عندما تسجّل قراءتك وتكتب ملاحظة، تظهر هنا ويمكنك إلحاقها بأي قسم.</p>'}</div>`;
  } else {
    body = `<div class="tc-scroll" id="tcScroll">${progressPath(p, S)}</div>`;
  }
  return tabs + body;
}
function drawToc() {
  const el = $('#dkToc');
  if (!el) return;
  const sc = $('#tcScroll') ? $('#tcScroll').scrollTop : 0;
  el.innerHTML = tocHTML();
  if ($('#tcScroll')) $('#tcScroll').scrollTop = sc;
  trackToc(true);
}
function updateCounts() {
  const s = docStats(D.S);
  const wc = $('#dkWc'); if (wc) wc.textContent = pWords(s.words);
  $$('#doc .dsec').forEach((el, i) => { el.classList.remove('st-full', 'st-part', 'st-empty'); el.classList.add('st-' + s.states[i]); });
}
function scheduleStats() {
  clearTimeout(D.statsT);
  D.statsT = setTimeout(() => { if (view.name === 'summary') { updateCounts(); drawToc(); } }, 320);
}
/* الموضع الحالي أثناء التمرير */
function trackToc(quiet) {
  const m = $('#main');
  const tree = $('#tcTree');
  if (!m || !tree) return;
  const secs = $$('#doc .dsec');
  if (!secs.length) return;
  const line = m.getBoundingClientRect().top + 110;
  let cur = secs[0];
  for (const s of secs) { if (s.getBoundingClientRect().top < line) cur = s; else break; }
  if (m.scrollTop + m.clientHeight >= m.scrollHeight - 4) cur = secs[secs.length - 1];
  let curE = null;
  for (const e of $$('.dpt', cur)) { if (e.getBoundingClientRect().top < line) curE = e; }
  $$('.tn-r.cur', tree).forEach((x) => x.classList.remove('cur'));
  const a = $(`[data-go="s:${CSS.escape(cur.dataset.s)}"]`, tree);
  if (a) a.classList.add('cur');
  const b = curE && $(`[data-go="e:${CSS.escape(curE.dataset.e)}"]`, tree);
  if (b) b.classList.add('cur');
  const target = b || a;
  const box = $('#tcScroll');
  if (target && box && !quiet) {
    const r = target.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (r.top < br.top + 4 || r.bottom > br.bottom - 4) box.scrollTop += r.top - br.top - br.height / 3;
  }
}
function jumpTo(go) {
  const k = go.slice(0, 1), id = go.slice(2);
  const sel = k === 's' ? `#ds-${CSS.escape(id)}` : k === 'e' ? `#doc [data-e="${CSS.escape(id)}"]` : k === 'r' ? `#doc [data-r="${CSS.escape(id)}"]` : `#doc [data-ses="${CSS.escape(id)}"]`;
  const el = $(sel);
  if (!el) return false;
  const m = $('#main');
  const y = el.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - 74;
  m.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  flash(el);
  return true;
}
function flash(el) {
  if (typeof el === 'string') el = $('#doc ' + el);
  if (!el) return;
  el.classList.remove('dflash'); void el.offsetWidth; el.classList.add('dflash');
}
function placeCaret(el, atStart) {
  el.focus();
  const sel = getSelection(), r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(!!atStart);
  sel.removeAllRanges(); sel.addRange(r);
  const b = el.getBoundingClientRect();
  if (b.top < 120 || b.bottom > innerHeight - 40) el.scrollIntoView({ block: 'center' });
}

/* ---------- العرض ---------- */
function openSummary(p, target = {}) {
  if (!p) return;
  if (target.sheetId) { const i = p.sheets.findIndex((S) => S.id === target.sheetId); if (i >= 0) p.active = i; }
  go({ name: 'summary', id: p.id, stage: target.stageId || null, fresh: !!target.fresh });
}
function renderSummary(v) {
  const p = byId(v.id);
  if (!p || p.deletedAt || !p.sheets.length) return go({ name: p && p.type === 'books' && !p.deletedAt ? 'book' : 'desk', id: v.id });
  p.active = clamp(p.active | 0, 0, p.sheets.length - 1);
  const S = p.sheets[p.active];
  if (D.pid !== p.id || D.sid !== S.id) { D.collapsed = new Set(); D.open = new Set(); D.pane = 'toc'; }
  D.p = p; D.S = S; D.pid = p.id; D.sid = S.id;
  const isBook = p.type === 'books';
  const m = $('#main');
  m.classList.add('is-doc');
  m.innerHTML = `
    <div class="dk ${vc().tocHidden ? 'no-toc' : ''}" id="dk">
      <header class="dk-bar">
        <button type="button" class="link dk-back" data-act="back">${icon('back')}${isBook ? esc(nodeText(p.name, 34)) : 'المكتب'}</button>
        <span class="dk-crumb">${p.sheets.length > 1
          ? `<select class="sel bare" id="sheetSel" title="الورقة">${p.sheets.map((x, i) => `<option value="${i}" ${i === p.active ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>`
          : `<span>${isBook ? 'الملخص' : esc(TYPE_INFO[p.type].one)}</span>`}</span>
        <span class="spacer"></span>
        <span class="dk-wc" id="dkWc"></span>
        <span class="save-mirror" data-s="saved">محفوظ</span>
        ${isBook ? `<button type="button" class="btn sm primary" data-act="log">${icon('plus')}سجّل قراءة</button>` : ''}
        ${isBook && p.info.pdf ? `<button type="button" class="btn sm" data-act="read">${icon('open')}اقرأ</button>` : ''}
        <button type="button" class="btn sm ghost ${vc().tocHidden ? '' : 'is-on'}" data-act="toc" title="إظهار المحتويات أو إخفاؤها">${icon('toc')}المحتويات</button>
        <button type="button" class="btn sm ghost" data-act="focus" title="وضع التركيز (Ctrl+.)">${icon('focus')}تركيز</button>
        <button type="button" class="btn sm" data-act="export">${icon('export')}تصدير${icon('chev', 'mini-chev')}</button>
        <button type="button" class="icon-btn sm" data-act="more" title="المزيد">${icon('dots')}</button>
      </header>
      <div class="dk-body">
        <aside class="dk-toc" id="dkToc"></aside>
        <div class="dk-stage"><article class="dk-doc" id="doc">${docBodyHTML()}</article></div>
      </div>
      <button type="button" class="dk-focus-exit" data-act="focusOff">${icon('x')}إنهاء التركيز <kbd>Esc</kbd></button>
    </div>`;
  setSaveState($('#saveState').dataset.s || 'saved');
  updateCounts();
  drawToc();
  bindDoc(p);
  m.onscroll = () => { if (D.raf) return; D.raf = requestAnimationFrame(() => { D.raf = 0; trackToc(); }); };
  if (v.stage) {
    const id = v.stage;
    setTimeout(() => jumpTo('s:' + id), 40);
    v.stage = null;
  } else if (v.fresh) {
    v.fresh = false;
    const first = $$('#doc .dsec .ce.is-empty')[0];
    if (first) setTimeout(() => placeCaret(first), 60);
  }
}

/* ---------- الكتابة ---------- */
function readCE(el) {
  let v = el.innerText.replace(/ /g, ' ');
  if (el.dataset.single) v = v.replace(/\s*\n+\s*/g, ' ');
  return v.replace(/\n+$/, '');
}
function onInput(el) {
  const o = D.owners[+el.dataset.i];
  if (!o) return;
  const v = readCE(el);
  const t = v.trim() ? v : '';
  if (o.title) {
    D.S.title = t.trim();
    if (D.p.type !== 'books' && D.p.active === 0 && t.trim()) D.p.name = t.trim();
  } else if (t) o.obj.cells[o.col.id] = t; else delete o.obj.cells[o.col.id];
  el.classList.toggle('is-empty', !t);
  if (el.dataset.date) { const eq = el.parentElement.querySelector('.deq'); if (eq) eq.innerHTML = eqHTML(t); }
  const L = locate(el);
  if (L.st) { if (stageAnswered(D.S, L.st)) L.st.answeredAt ||= Date.now(); else delete L.st.answeredAt; }
  const pt = el.closest('.dpt');
  if (pt && L.e && pt.querySelector('.dpt-title')) pt.classList.toggle('is-blank', !hasText(L.e));
  scheduleSave(D.p);
  scheduleStats();
}
function locate(el) {
  const S = D.S;
  const secEl = el.closest('[data-s]'), ptEl = el.closest('[data-e]'), rowEl = el.closest('[data-r]');
  const si = secEl ? S.stages.findIndex((s) => s.id === secEl.dataset.s) : -1;
  const st = S.stages[si];
  const ei = st && ptEl ? st.events.findIndex((e) => e.id === ptEl.dataset.e) : -1;
  const e = ei >= 0 ? st.events[ei] : null;
  const ri = e && rowEl ? e.rows.findIndex((r) => r.id === rowEl.dataset.r) : -1;
  return { si, st, ei, e, ri, r: ri >= 0 ? e.rows[ri] : null };
}
function rerender(focusKey, atStart) {
  const m = $('#main');
  const y = m.scrollTop;
  $('#doc').innerHTML = docBodyHTML();
  updateCounts();
  drawToc();
  m.scrollTop = y;
  if (focusKey) { const el = $(`#doc [data-k="${CSS.escape(focusKey)}"]`); if (el) placeCaret(el, atStart); }
}
function rerenderRow(e, r, focusKey) {
  const old = $(`#doc .drow[data-r="${CSS.escape(r.id)}"]`);
  if (!old) return rerender(focusKey);
  old.outerHTML = rowHTML(e, r, colsOf(D.S));
  if (focusKey) { const el = $(`#doc [data-k="${CSS.escape(focusKey)}"]`); if (el) placeCaret(el); }
}
const firstKeyOfStage = (st, C) => (C.head ? `s:${st.id}:${C.head.id}` : null);
const firstKeyOfEvent = (e, C) => (C.evHead ? `e:${e.id}:${C.evHead.id}` : C.rowCols[0] ? `r:${e.rows[0].id}:${C.rowCols[0].id}` : null);
function hasText(x) { return Object.values(x.cells || {}).some(filled) || (x.events || []).some(hasText) || (x.rows || []).some(hasText); }
function withUndo(label, fn) {
  const S = D.S, p = D.p;
  const snap = JSON.stringify(S.stages);
  fn();
  scheduleSave(p);
  toast(label, { action: { label: 'تراجع', fn: () => { S.stages = JSON.parse(snap); scheduleSave(p); if (D.S === S && view.name === 'summary') rerender(); } } });
}
function act(name, btn) {
  const S = D.S, C = colsOf(S), u = unitsOf(D.p), p = D.p;
  const { si, st, ei, e, ri, r } = locate(btn);
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  switch (name) {
    case 'dateCal': {
      const el = btn.closest('.deq') && btn.closest('.deq').parentElement.querySelector('.ce[data-date]');
      if (el) dateMark(el, btn.dataset.cal);
      break;
    }
    case 'secUp': case 'secDown':
      if (swap(S.stages, si, si + (name === 'secUp' ? -1 : 1))) { scheduleSave(p); rerender(); flash(`#ds-${CSS.escape(st.id)}`); }
      break;
    case 'secAdd': case 'secAddEnd': {
      const ns = newStage();
      if (name === 'secAdd') S.stages.splice(si + 1, 0, ns); else S.stages.push(ns);
      scheduleSave(p); rerender(firstKeyOfStage(ns, C) || firstKeyOfEvent(ns.events[0], C));
      break;
    }
    case 'secDel': {
      const run = () => { S.stages.splice(si, 1); if (!S.stages.length) S.stages.push(newStage()); (p.sessions || []).forEach((x) => { if (x.stageId === st.id) { delete x.stageId; delete x.sheetId; } }); rerender(); };
      if (hasText(st)) withUndo(`حُذف ${theUnit(u[0])}`, run); else { run(); scheduleSave(p); }
      break;
    }
    case 'secDone':
      if (st.doneAt) delete st.doneAt; else { st.doneAt = Date.now(); st.answeredAt ||= st.doneAt; toast('أحسنت! اكتمل ' + theUnit(u[0])); }
      scheduleSave(p); rerender();
      break;
    case 'secLog': logDialog(p, { stageId: st.id }); break;
    case 'ptUp': case 'ptDown':
      if (swap(st.events, ei, ei + (name === 'ptUp' ? -1 : 1))) { scheduleSave(p); rerender(); flash(`[data-e="${CSS.escape(e.id)}"]`); }
      break;
    case 'ptAdd': case 'ptAddEnd': {
      const ne = newEvent();
      if (name === 'ptAdd') st.events.splice(ei + 1, 0, ne); else st.events.push(ne);
      scheduleSave(p); rerender(firstKeyOfEvent(ne, C));
      break;
    }
    case 'ptDel': {
      const run = () => { st.events.splice(ei, 1); if (!st.events.length) st.events.push(newEvent()); if (!stageAnswered(S, st)) delete st.answeredAt; rerender(); };
      if (hasText(e)) withUndo(`حُذفت ${theUnit(u[1])}`, run); else { run(); scheduleSave(p); }
      break;
    }
    case 'rowAdd': {
      const nr = newRow();
      e.rows.splice(ri + 1, 0, nr);
      scheduleSave(p); rerender(C.rowCols[0] ? `r:${nr.id}:${C.rowCols[0].id}` : null);
      break;
    }
    case 'rowDel': {
      const run = () => { e.rows.splice(ri, 1); if (!e.rows.length) e.rows.push(newRow()); rerender(); };
      if (hasText(r)) withUndo('حُذفت الملاحظة', run); else { run(); scheduleSave(p); }
      break;
    }
    case 'openCell': {
      const c = btn.dataset.c;
      D.open.add(r.id + ':' + c);
      rerenderRow(e, r, `r:${r.id}:${c}`);
      break;
    }
    case 'bookPage': go({ name: 'book', id: p.id }); break;
    default:
  }
}

function bindDoc(p) {
  const doc = $('#doc');
  doc.addEventListener('input', (ev) => { const el = ev.target.closest('.ce'); if (el) onInput(el); });
  doc.addEventListener('keydown', (ev) => {
    const el = ev.target.closest('.ce');
    if (!el) return;
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      const L = locate(el);
      if (L.e) { const btn = $(`[data-e="${CSS.escape(L.e.id)}"] .dpt-tools [data-act="ptAdd"]`, doc); if (btn) act('ptAdd', btn); }
      else if (L.st) { const btn = $(`#ds-${CSS.escape(L.st.id)} > .dadd-pt`, doc); if (btn) act('ptAddEnd', btn); }
      return;
    }
    if (ev.key === 'Enter' && el.dataset.single) {
      ev.preventDefault();
      const all = $$('#doc .ce');
      const nx = all.slice(all.indexOf(el) + 1).find((x) => !x.classList.contains('ds-q') && !x.classList.contains('date-ce'));
      if (nx) placeCaret(nx);
    }
  });
  doc.addEventListener('focusout', (ev) => {
    const dc = ev.target.closest && ev.target.closest('.ce[data-date]');   // رقم بلا علامة: تُضاف علامة تقويم الملف المعتاد
    if (dc && D.p.dateCal && dateBare(readCE(dc).trim())) dateMark(dc, D.p.dateCal);
    const el = ev.target.closest('.dpara-body');
    if (!el || !el.classList.contains('is-empty')) return;
    const para = el.closest('.dpara');
    if (para.dataset.primary) return;
    const L = locate(el);
    if (!L.r) return;
    const key = L.r.id + ':' + para.dataset.c;
    if (!D.open.has(key)) return;
    D.open.delete(key);
    const to = ev.relatedTarget;
    if (to && to.closest && to.closest(`.drow[data-r="${CSS.escape(L.r.id)}"]`)) return;
    setTimeout(() => rerenderRow(L.e, L.r), 0);
  });
  doc.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (b) { ev.preventDefault(); act(b.dataset.act, b); }
  });
  $('#dkToc').addEventListener('click', (ev) => {
    const ch = ev.target.closest('[data-chev]');
    if (ch) {
      ev.stopPropagation();
      const id = ch.dataset.chev;
      D.collapsed.has(id) ? D.collapsed.delete(id) : D.collapsed.add(id);
      return drawToc();
    }
    const pn = ev.target.closest('[data-pane]');
    if (pn) { D.pane = pn.dataset.pane; return drawToc(); }
    const tc = ev.target.closest('[data-tc]');
    if (tc) {
      if (tc.dataset.tc === 'expand') D.collapsed.clear(); else D.S.stages.forEach((s) => D.collapsed.add(s.id));
      return drawToc();
    }
    const at = ev.target.closest('[data-attach]');
    if (at) return attachDialog(p, (p.sessions || []).find((x) => x.id === at.dataset.attach));
    const j = ev.target.closest('[data-jump]');
    if (j) return jumpTo('s:' + j.dataset.jump);
    const g = ev.target.closest('[data-go]');
    if (g) {
      $$('#dkToc .tn-r.picked').forEach((x) => x.classList.remove('picked'));
      g.classList.add('picked');
      jumpTo(g.dataset.go);
    }
  });
  $('.dk-bar').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'back') go(p.type === 'books' ? { name: 'book', id: p.id } : { name: 'desk' });
    if (a === 'log') logDialog(p);
    if (a === 'read') openReader(p);
    if (a === 'toc') { vc().tocHidden = !vc().tocHidden; $('#dk').classList.toggle('no-toc', !!vc().tocHidden); b.classList.toggle('is-on', !vc().tocHidden); scheduleSave(); }
    if (a === 'focus') toggleFocus(true);
    if (a === 'export') exportMenu(b);
    if (a === 'more') docMenu(b);
  });
  $('.dk-focus-exit').onclick = () => toggleFocus(false);
  const sel = $('#sheetSel');
  if (sel) sel.onchange = () => { p.active = +sel.value; scheduleSave(p); go({ name: 'summary', id: p.id }); };
}
function toggleFocus(on) {
  const b = document.body;
  const v = on ?? !b.classList.contains('focus-mode');
  b.classList.toggle('focus-mode', v);
  if (v) toast('وضع التركيز — اضغط Esc للخروج', 1800);
}
document.addEventListener('keydown', (e) => {
  if (view.name !== 'summary' || !$('#modalBack').hidden) return;
  if (e.key === 'Escape' && document.body.classList.contains('focus-mode')) { e.preventDefault(); toggleFocus(false); }
  if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); toggleFocus(); }
});
let focusMoveT;
document.addEventListener('mousemove', () => {
  if (!document.body.classList.contains('focus-mode')) return;
  document.body.classList.add('moved'); clearTimeout(focusMoveT); focusMoveT = setTimeout(() => document.body.classList.remove('moved'), 1600);
});

function exportMenu(anchor) {
  popMenu(anchor, [
    { label: 'صفحة HTML', icon: 'html', hint: 'للعرض في المتصفح والطباعة', fn: () => exportDocHTML(D.p, D.S) },
    { label: 'ملف Word', icon: 'word', hint: 'مستند ‎.docx‎ قابل للتحرير', fn: () => exportWord(D.p, D.S) },
  ]);
}
function docMenu(anchor) {
  const p = D.p, S = D.S;
  const items = [];
  if (p.type === 'books') items.push({ label: 'صفحة الكتاب', icon: 'open', fn: () => go({ name: 'book', id: p.id }) });
  else items.push({ label: p.type === 'series' ? 'تعديل المقدّم' : 'تعديل التصنيف', icon: 'pen', fn: () => editInfo(p) });
  items.push({ label: 'حفظ كنموذج', icon: 'template', hint: 'يُحفظ هيكل الملخص في «نماذجي»', fn: () => saveAsTemplate(p, S) });
  items.push({ label: 'وضع التركيز', icon: 'focus', fn: () => toggleFocus(true) });
  items.push({ label: 'الاختصارات', icon: 'note', hint: 'مثل «صلعم» ← صلى الله عليه وسلم', fn: () => shortcutsDialog() });
  items.push('-', { label: p.type === 'books' ? 'احذف هذا الملخص' : 'انقل إلى سلة المحذوفات', icon: 'trash', danger: true, fn: () => deleteDoc(p) });
  popMenu(anchor, items);
}
async function editInfo(p) {
  const k = p.type === 'series' ? 'presenter' : 'category';
  const label = p.type === 'series' ? 'المقدّم' : 'التصنيف';
  const r = await modal({ title: label, size: 'small',
    body: `<label class="f">${label}<input id="inV" dir="auto" value="${esc(p.info[k] || '')}"></label>`,
    buttons: [{ label: 'احفظ', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }], focus: '#inV', onOpen: () => { modal.read = () => $('#inV').value.trim(); } });
  if (r === 'ok') { p.info[k] = modal.read(); scheduleSave(p); render(); }
}
async function deleteDoc(p) {
  if (p.type !== 'books') return deleteProject(p);
  const i = p.active, S = p.sheets[i];
  if (!(await confirmBox(`حذف ملخص «${S.title || p.name}»؟`, 'يبقى الكتاب ويومياته في المكتبة. تستطيع التراجع مباشرة بعد الحذف.', 'احذف الملخص'))) return;
  const links = (p.sessions || []).filter((x) => x.sheetId === S.id).map((x) => [x, x.stageId]);
  p.sheets.splice(i, 1);
  links.forEach(([x]) => { delete x.stageId; delete x.sheetId; });
  const tpl = p.template;
  if (!p.sheets.length) p.template = '';
  p.active = 0;
  scheduleSave(p);
  go({ name: 'book', id: p.id });
  toast('حُذف الملخص', { action: { label: 'تراجع', fn: () => {
    p.sheets.splice(i, 0, S); p.template = p.template || tpl; p.active = i;
    links.forEach(([x, sid]) => { x.sheetId = S.id; x.stageId = sid; });
    scheduleSave(p); openSummary(p);
  } } });
}

/* ================= التصدير ================= */
/* كتل المستند بالترتيب: تُرسل إلى بايثون لبناء ملف Word */
function exportBlocks(p, S) {
  const C = colsOf(S), u = unitsOf(p), tp = tplById(p.template), st = docStats(S);
  const B = [];
  const add = (t, x, c) => { x = String(x ?? '').replace(/\r/g, '').trim(); if (!x && t !== 'hr') return; const b = { t, x }; if (c) b.c = c; B.push(b); };
  const title = (S.title || p.name || 'ملخص').trim();
  const now = Date.now();
  add('title', title);
  const who = p.type === 'books' ? p.info.author : p.type === 'series' ? p.info.presenter : p.info.category;
  if (filled(who)) add('subtitle', who);
  add('meta', [p.type === 'books' ? 'ملخص كتاب' : TYPE_INFO[p.type].one, tp && tp.name, pWords(st.words), `صُدّر في ${gregText(now)} الموافق ${hijriText(now)}`].filter(filled).join(' · '));
  add('hr', '');
  S.stages.forEach((s, si) => {
    const head = C.head ? cellOf(s, C.head) : '';
    add('h1', `${toIndic(si + 1)}. ${head || `${u[0]} ${toIndic(si + 1)}`}`);
    C.dateC.forEach((c) => { const v = cellOf(s, c); if (v) { const eq = eqText(v); add('meta', `${c.title}: ${v}${eq ? ` (${eq})` : ''}`); } });
    C.qCols.forEach((c) => add('prompt', cellOf(s, c)));
    C.metaCols.forEach((c) => { const v = cellOf(s, c); if (v) { add('label', c.title, colHex(c)); add('p', v); } });
    s.events.forEach((e, ei) => {
      const h = C.evHead ? cellOf(e, C.evHead) : '';
      const meta = C.evMeta.filter((c) => cellOf(e, c));
      const rows = e.rows.filter((r) => C.rowCols.some((c) => cellOf(r, c)));
      if (!h && !meta.length && !rows.length) return;
      if (h) add('h2', `${toIndic(si + 1)}.${toIndic(ei + 1)} ${h}`);
      else if (C.evCols.length || rows.length > 1) add('h3', `${u[1]} ${toIndic(si + 1)}.${toIndic(ei + 1)}`);
      meta.forEach((c) => { add('label', c.title, colHex(c)); add('p', cellOf(e, c)); });
      rows.forEach((r) => C.rowCols.forEach((c) => {
        const v = cellOf(r, c);
        if (!v) return;
        add('label', c.title, colHex(c));
        add(isQuoteCol(c) ? 'quote' : 'p', v);
        if (c.role === 'date') { const eq = eqText(v); if (eq) add('meta', eq); }
      }));
    });
    linkedNotes(p, s).forEach((ss) => add('note', `من يوميات القراءة · ${gregText(ss.at)}${ss.toPage ? ' · ' + pageRange(ss.fromPage, ss.toPage) : ''}: ${ss.note.trim()}`));
  });
  return { title, blocks: B };
}
const safeName = (s) => String(s || 'ملخص').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 120) || 'ملخص';
/* بديل المتصفح: ملف ‎.doc‎ (HTML بصيغة Word) */
function wordHTML(doc) {
  const h = (s) => esc(s).replace(/\n/g, '<br>');
  const body = doc.blocks.map((b) => {
    switch (b.t) {
      case 'title': return `<h1 class=title>${h(b.x)}</h1>`;
      case 'subtitle': return `<p class=subtitle>${h(b.x)}</p>`;
      case 'meta': return `<p class=meta>${h(b.x)}</p>`;
      case 'h1': return `<h1>${h(b.x)}</h1>`;
      case 'prompt': return `<p class=prompt>${h(b.x)}</p>`;
      case 'h2': return `<h2>${h(b.x)}</h2>`;
      case 'h3': return `<h3>${h(b.x)}</h3>`;
      case 'label': return `<p class=label${b.c ? ` style="border-right:3pt solid ${b.c};padding-right:4pt"` : ''}>${h(b.x)}</p>`;
      case 'quote': return `<p class=quote>${h(b.x)}</p>`;
      case 'note': return `<p class=note>${h(b.x)}</p>`;
      case 'hr': return '<hr>';
      default: return `<p>${h(b.x)}</p>`;
    }
  }).join('\n');
  return `﻿<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">
<head><meta charset="utf-8"><title>${esc(doc.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>
@page WordSection1{size:595.3pt 841.9pt;margin:72pt 64pt 72pt 64pt}
div.WordSection1{page:WordSection1}
body{direction:rtl;unicode-bidi:embed;font-family:"Sakkal Majalla","Traditional Arabic",serif;font-size:16pt;line-height:150%}
p,h1,h2,h3{direction:rtl;text-align:right;margin:0 0 6pt}
h1.title{font-size:30pt;color:#2f3b30}
p.subtitle{font-size:16pt;color:#5b5850}
p.meta{font-family:"Segoe UI",Tahoma,sans-serif;font-size:9.5pt;color:#8f887b}
h1{font-size:22pt;color:#3d5e43;margin-top:18pt}
h2{font-size:17pt;color:#34332f;margin-top:10pt}
h3{font-size:14pt;color:#5b5850}
p.prompt{font-style:italic;color:#6a8f6d}
p.label{font-family:"Segoe UI",Tahoma,sans-serif;font-size:9pt;font-weight:bold;color:#8f887b;margin:6pt 0 0}
p.quote{margin-right:18pt;font-style:italic;color:#5b4a1e;background:#fff7d6}
p.note{font-size:13pt;color:#4d7253;background:#eff5ec;padding:4pt}
</style></head><body dir="rtl" lang="AR-SA"><div class=WordSection1>
${body}
</div></body></html>`;
}
async function exportWord(p, S) {
  const doc = exportBlocks(p, S);
  const name = safeName(doc.title);
  if (hasApi()) {
    if (!api.has('export_docx')) { toast('تصدير Word غير متاح في هذا الإصدار من البرنامج بعد', 5000); return doc; }
    try {
      const path = await pywebview.api.export_docx(JSON.stringify(doc), name);
      if (path) toast('حُفظ ملف Word وفُتح', 4000);
    } catch (err) { toast('تعذّر تصدير Word: ' + (err && err.message ? err.message : err), 6000); }
    return doc;
  }
  download(name + '.doc', wordHTML(doc), 'application/msword');
  toast('نُزّل ملف Word');
  return doc;
}

function buildExportHTML(p, S) {
  const C = colsOf(S), u = unitsOf(p), stats = docStats(S);
  const tp = tplById(p.template);
  const kind = p.type === 'books' ? 'ملخص كتاب' : TYPE_INFO[p.type].one;
  const txt = (s) => esc(s).replace(/\n/g, '<br>');
  const now = Date.now();
  const who = p.type === 'books' ? p.info.author : p.type === 'series' ? p.info.presenter : p.info.category;
  const meta = [who, tp && tp.name, pWords(stats.words), `صُدّر في ${gregText(now)} الموافق ${hijriText(now)}`].filter(filled);
  const secs = S.stages.map((st, si) => {
    const title = C.head ? cellOf(st, C.head) : '';
    const dates = C.dateC.map((c) => { const v = cellOf(st, c); if (!v) return ''; const eq = eqText(v); return `<div class="sdate"><span>${esc(c.title)}:</span> ${txt(v)}${eq ? ` <em>(${esc(eq)})</em>` : ''}</div>`; }).join('');
    const qs = C.qCols.map((c) => (cellOf(st, c) ? `<p class="q">${txt(cellOf(st, c))}</p>` : '')).join('');
    const fields = C.metaCols.map((c) => (cellOf(st, c) ? `<p class="fld"><span>${esc(c.title)}:</span> ${txt(cellOf(st, c))}</p>` : '')).join('');
    const pts = st.events.map((e, ei) => {
      const h = C.evHead ? cellOf(e, C.evHead) : '';
      const em = C.evMeta.map((c) => (cellOf(e, c) ? `<p class="fld"><span>${esc(c.title)}:</span> ${txt(cellOf(e, c))}</p>` : '')).join('');
      const rows = e.rows.map((r) => {
        const paras = C.rowCols.filter((c) => cellOf(r, c)).map((c) => {
          const ink = inkOf(c.color);
          return `<div class="para${isQuoteCol(c) ? ' quote' : ''}"${ink ? ` style="--ink:${ink}"` : ''}><div class="lbl">${esc(c.title)}</div><p>${txt(cellOf(r, c))}</p></div>`;
        }).join('');
        return paras ? `<div class="note">${paras}</div>` : '';
      }).join('');
      if (!h && !em && !rows) return '';
      return `<div class="pt">${h ? `<h3><span class="n">${toIndic(si + 1)}.${toIndic(ei + 1)}</span> ${txt(h)}</h3>` : ''}${em}${rows}</div>`;
    }).join('');
    const notes = linkedNotes(p, st).map((ss) => `<div class="ses"><b>من يوميات القراءة · ${esc(gregText(ss.at))}${ss.toPage ? ' · ' + esc(pageRange(ss.fromPage, ss.toPage)) : ''}</b><p>${txt(ss.note)}</p></div>`).join('');
    return `<section id="s${si + 1}">${dates}<h2><span class="n">${toIndic(si + 1)}</span> ${title ? txt(title) : esc(`${u[0]} ${toIndic(si + 1)}`)}${st.doneAt ? ' <span class="ok">مكتمل</span>' : ''}</h2>${qs}${fields}${pts || '<p class="empty">لم يُكتب بعد.</p>'}${notes}</section>`;
  }).join('');
  const toc = S.stages.map((st, si) => { const t = C.head ? cellOf(st, C.head) : ''; return `<li><a href="#s${si + 1}">${t ? esc(t) : esc(`${u[0]} ${toIndic(si + 1)}`)}</a></li>`; }).join('');
  const cover = p.type === 'books' ? coverHTML(p, 'x') : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(S.title || p.name)}</title>
<style>
:root{--paper:#f5efe4;--page:#fffdf8;--ink:#2e2d29;--ink2:#5b5850;--ink3:#8f887b;--rule:#e3dacb;--accent:#4d7253}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:"Sakkal Majalla","Traditional Arabic","Times New Roman",serif;font-size:23px;line-height:1.85}
.page{max-width:840px;margin:56px auto;background:var(--page);padding:72px 88px 96px;box-shadow:0 1px 2px rgba(60,45,20,.06),0 12px 40px rgba(60,45,20,.07);border-radius:3px}
.top{display:flex;gap:28px;align-items:flex-start}.top>.hd{flex:1;min-width:0}
.cover{width:110px;aspect-ratio:2/3;border-radius:4px 8px 8px 4px;overflow:hidden;flex:none;box-shadow:0 2px 8px rgba(60,45,20,.16)}
.cover img{width:100%;height:100%;object-fit:cover;display:block}
.cover.plain{background:var(--cb);color:var(--cf);display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:10px 8px;gap:6px;font-family:"Segoe UI",Tahoma,sans-serif}
.cover .ct{font-weight:700;font-size:15px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.cover .ca{font-size:11px;opacity:.75;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.kind{font-family:"Segoe UI",Tahoma,sans-serif;font-size:13px;letter-spacing:.04em;color:var(--accent);font-weight:600}
h1{font-size:54px;line-height:1.15;margin:.15em 0 .2em;font-weight:700}
.meta{font-family:"Segoe UI",Tahoma,sans-serif;font-size:13px;color:var(--ink3)}
.meta i{font-style:normal;margin:0 .5em;opacity:.6}
.rule{height:1px;background:var(--rule);margin:36px 0 28px}
nav.toc{font-size:20px;margin-bottom:24px}
nav.toc b{font-family:"Segoe UI",Tahoma,sans-serif;font-size:12px;color:var(--ink3);display:block;margin-bottom:6px}
nav.toc ol{columns:2;column-gap:40px;margin:0;padding-inline-start:1.6em;color:var(--ink3);list-style-type:arabic-indic}
nav.toc a{color:var(--ink2);text-decoration:none}
section{margin-top:44px}
h2{font-size:34px;line-height:1.3;margin:0 0 .2em;font-weight:700}
h2 .n,h3 .n{color:var(--accent);font-weight:400;margin-inline-end:.3em}
h2 .ok{font:600 11px "Segoe UI",Tahoma,sans-serif;background:#e2ebdc;color:#3d5e43;border-radius:99px;padding:2px 9px;vertical-align:middle}
.sdate{font-family:"Segoe UI",Tahoma,sans-serif;font-size:13px;color:var(--ink3)}
.sdate em{font-style:normal;color:var(--accent)}
.q{font-style:italic;color:#6d8a70;margin:0 0 .6em}
.fld{margin:.2em 0}.fld span{font-family:"Segoe UI",Tahoma,sans-serif;font-size:13px;color:var(--ink3)}
.pt{margin:22px 0 0}
h3{font-size:26px;margin:0 0 .25em;font-weight:700}
h3 .n{font-size:.75em}
.note{margin:0 0 .6em}
.para{margin:.35em 0 .7em;padding-inline-start:16px;border-inline-start:2px solid color-mix(in srgb,var(--ink,#948b7d) 35%,transparent)}
.para .lbl{font-family:"Segoe UI",Tahoma,sans-serif;font-size:12px;font-weight:600;color:var(--ink,#948b7d)}
.para p{margin:0}.para.quote p{font-style:italic}
.ses{margin:14px 0 0;background:#eff5ec;border-radius:10px;padding:8px 14px}
.ses b{display:block;font:600 12px "Segoe UI",Tahoma,sans-serif;color:var(--accent)}.ses p{margin:0;font-size:20px}
.empty{color:var(--ink3);font-style:italic}
footer{margin-top:64px;font-family:"Segoe UI",Tahoma,sans-serif;font-size:12px;color:var(--ink3);text-align:center}
@media print{body{background:#fff}.page{box-shadow:none;margin:0 auto;padding:0}nav.toc{display:none}}
</style></head>
<body><main class="page">
<div class="top"><div class="hd"><div class="kind">${esc(kind)}</div>
<h1>${esc(S.title || p.name)}</h1>
<div class="meta">${meta.map(esc).join('<i>·</i>')}</div></div>${cover}</div>
<div class="rule"></div>
${S.stages.length > 2 ? `<nav class="toc"><b>المحتويات</b><ol>${toc}</ol></nav>` : ''}
${secs}
<footer>حصيف</footer>
</main></body></html>`;
}
async function exportDocHTML(p, S) {
  const html = buildExportHTML(p, S);
  window.__lastHTML = html;
  const title = safeName(S.title || p.name);
  if (hasApi()) {
    try { const path = await pywebview.api.export_html(html, title); if (path) toast('صُدّر المستند وفُتح', 4000); } catch (err) { toast('تعذّر التصدير: ' + err, 5000); }
    return html;
  }
  download(title + '.html', html, 'text/html;charset=utf-8');
  toast('نُزّل المستند');
  return html;
}
