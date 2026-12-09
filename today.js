'use strict';
/* «اليوم»: التحية، الكتب الجارية، السلسلة، الأسبوع، هدف السنة، خريطة القراءة، آخر الملاحظات */

const goal = () => Math.max(1, +vc().yearGoal || 12);
const finishedIn = (year) => books().filter((p) => p.info.status === 'read' && finishedTs(p) && new Date(finishedTs(p)).getFullYear() === year);
/* بداية الأسبوع: السبت */
const weekStart = (ts = Date.now()) => { const d = new Date(startOfDay(ts)); return addDays(d.getTime(), -((d.getDay() + 1) % 7)); };

function paceOf(p) {   // متوسط الصفحات في الأيام الأخيرة لهذا الكتاب
  const map = dailyPages([p]);
  const from = addDays(startOfDay(), -20);
  let sum = 0;
  map.forEach((v, k) => { if (keyToTs(k) >= from) sum += v; });
  return sum / 21;
}
function miniDays(p, n = 14) {   // آخر أسبوعين لهذا الكتاب
  const map = dailyPages([p]);
  const days = Array.from({ length: n }, (_, k) => { const ts = addDays(startOfDay(), k - n + 1); return { ts, v: map.get(dayKey(ts)) || 0 }; });
  const max = Math.max(10, ...days.map((d) => d.v));
  const sum = days.reduce((a, d) => a + d.v, 0);
  return `<div class="mini-days" title="آخر أسبوعين"><div class="md-bars">${days.map((d) => `<i class="${d.v ? '' : 'z'}" style="height:${d.v ? Math.max(12, (d.v / max) * 100) : 100}%" data-tip="${shortDate(d.ts)}: ${d.v ? pagesWord(d.v) : 'لا قراءة'}"></i>`).join('')}</div>
    <small>${sum ? `${pagesWord(sum)} في أسبوعين` : 'لا قراءة في أسبوعين'}</small></div>`;
}
function readingCard(p, todayMap) {
  const g = progressOf(p);
  const today = todayMap.get(p.id) || 0;
  const lr = lastRead(p);
  const pace = paceOf(p);
  const left = g.total ? Math.max(0, g.total - g.page) : 0;
  const eta = left && pace >= 1 ? Math.ceil(left / pace) : 0;
  return `<article class="rcard">
    <div class="rc-cover" data-book="${p.id}">${coverHTML(p, 'md')}</div>
    <div class="rc-body">
      <div class="rc-top"><h3 dir="auto" data-book="${p.id}">${esc(p.name)}</h3>${today ? `<span class="today-tag">${icon('check')}اليوم: ${pagesWord(today)}</span>` : ''}</div>
      <div class="by" dir="auto">${esc(p.info.author || '')}</div>
      <div class="rc-prog">${bar(g.pct, 'lg')}
        <div class="pl"><span>${g.page ? `ص ${nf(g.page)}${g.total ? ` من ${nf(g.total)}` : ''}` : 'لم تبدأ بعد'}</span>${g.total ? `<b>${g.pct}%</b>` : ''}</div></div>
      <div class="rc-facts">
        ${lr ? `<span>${icon('clock')}آخر قراءة ${relDay(lr)}</span>` : ''}
        ${left ? `<span>بقي ${pagesWord(left)}</span>` : ''}
        ${eta ? `<span title="حسب معدّل قراءتك في الأسابيع الثلاثة الأخيرة">تنهيه خلال ~${daysWord(eta)}</span>` : ''}
      </div>
      <div class="rc-acts">${miniDays(p)}<button class="btn primary" data-log="${p.id}">${icon('plus')}سجّل قراءة اليوم</button>
        ${canRead(p) ? `<button class="btn sm" data-read="${p.id}">${icon('open')}اقرأ${p.reading && p.reading.page > 1 ? ` · ص ${nf(p.reading.page)}` : ''}</button>` : ''}
        ${p.sheets.length ? `<button class="btn ghost sm" data-sum="${p.id}">${icon('desk')}الملخص</button>` : ''}</div>
    </div></article>`;
}

function heatmapHTML(map, weeks = 53) {
  const today = startOfDay();
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const lvl = (v) => (!v ? 0 : v < 15 ? 1 : v < 30 ? 2 : v < 50 ? 3 : 4);
  let cells = '';
  let lastMonth = -1;
  let total = 0, days = 0;
  for (let w = 0; w < weeks; w++) {
    const ws = addDays(start, w * 7);
    // أول يوم من الشهر داخل هذا الأسبوع ⇒ اسم الشهر فوق العمود
    let label = '';
    for (let k = 0; k < 7; k++) { const d = new Date(addDays(ws, k)); if (d.getMonth() !== lastMonth && (d.getDate() <= 7 || w === 0)) { if (addDays(ws, k) <= today) { label = GMONTHS[d.getMonth()] + (w === 0 || d.getMonth() === 0 ? ' ' + d.getFullYear() : ''); lastMonth = d.getMonth(); } break; } }
    cells += `<span class="hm-m">${label}</span>`;
    for (let k = 0; k < 7; k++) {
      const ts = addDays(ws, k);
      if (ts > today) { cells += '<i class="hm-c fut"></i>'; continue; }
      const v = map.get(dayKey(ts)) || 0;
      if (v) { total += v; days++; }
      const d = new Date(ts);
      cells += `<i class="hm-c l${lvl(v)}" data-tip="${v ? pagesWord(v) : 'لا قراءة'} — ${WEEKDAYS[d.getDay()]} ${gregText(ts)} · ${esc(hijriText(ts))}"></i>`;
    }
  }
  return { html: `<div class="hm-wrap"><div class="hm-days"><span></span><span>السبت</span><span></span><span>الاثنين</span><span></span><span>الأربعاء</span><span></span><span>الجمعة</span></div>
    <div class="hm" style="grid-template-columns:repeat(${weeks},var(--hm))">${cells}</div></div>`, total, days };
}

function renderToday() {
  const now = Date.now();
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'صباح الخير' : hr < 18 ? 'طاب يومك' : 'مساء الخير';
  const map = dailyPages();
  const sk = streaks(map);
  const reading = books().filter((p) => p.info.status === 'reading').sort((a, b) => lastRead(b) - lastRead(a));
  const todayK = dayKey(now);
  const todayMap = new Map(reading.map((p) => [p.id, dailyPages([p]).get(todayK) || 0]));
  const todayPages = map.get(todayK) || 0;
  // الأسبوع
  const ws = weekStart(now);
  const week = Array.from({ length: 7 }, (_, k) => { const ts = addDays(ws, k); return { ts, v: map.get(dayKey(ts)) || 0, pv: map.get(dayKey(addDays(ts, -7))) || 0, fut: ts > startOfDay(now) }; });
  const weekTotal = week.reduce((n, d) => n + d.v, 0);
  const lastWeekTotal = Array.from({ length: 7 }, (_, k) => map.get(dayKey(addDays(ws, k - 7))) || 0).reduce((a, b) => a + b, 0);
  const wmax = Math.max(10, ...week.map((d) => Math.max(d.v, d.pv)));
  // الهدف
  const year = new Date().getFullYear();
  const done = finishedIn(year);
  const G = goal();
  const dayOfYear = Math.floor((startOfDay(now) - new Date(year, 0, 1).getTime()) / DAY) + 1;
  const expected = (G * dayOfYear) / Math.round((new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / DAY);
  const ahead = done.length - expected;
  const hm = heatmapHTML(map);
  // آخر الملاحظات
  const feed = [];
  books().forEach((p) => {
    (p.sessions || []).filter((s) => s.note).forEach((s) => feed.push({ at: s.at, p, text: s.note, kind: 'session', s }));
    p.comments.forEach((c) => feed.push({ at: c.at, p, text: c.text, kind: 'comment' }));
  });
  feed.sort((a, b) => b.at - a.at);
  const stageLabel = (p, s) => { const S = p.sheets.find((x) => x.id === s.sheetId); const i = S ? S.stages.findIndex((x) => x.id === s.stageId) : -1; return i >= 0 ? stageTitle(S, S.stages[i], i) : ''; };
  const want = books().filter((p) => p.info.status === 'want').sort((a, b) => b.created - a.created).slice(0, 4);
  const recentDone = books().filter((p) => p.info.status === 'read').sort((a, b) => finishedTs(b) - finishedTs(a)).slice(0, 3);

  $('#main').innerHTML = `
    <header class="hello">
      <div class="hello-art" style="background-image:url(library.jpg)"></div>
      <div class="hello-text">
        <div class="hl-k">${WEEKDAYS[new Date(now).getDay()]}</div>
        <h1>${hello}</h1>
        <div class="dates"><span>${icon('calendar')}${gregText(now)} م</span><span class="dot-sep"></span><span>${esc(hijriText(now))}</span></div>
        <p class="hl-msg">${todayPages ? `قرأت اليوم ${pagesWord(todayPages)}. أحسنت!` : sk.cur ? `سلسلتك ${daysWord(sk.cur)}؛ اقرأ اليوم لتستمر.` : 'صفحات قليلة كل يوم تصنع عادة كبيرة.'}</p>
        <button class="about-link" data-about>${icon('info')}تعرّف على حصيف</button>
      </div>
    </header>
    <div class="today-grid">
      <section class="now-col">
        <div class="sec-title"><h2>أقرأ الآن</h2><span class="hint">${reading.length ? booksWord(reading.length) : ''}</span><span class="spacer"></span><button class="link" data-go="library">المكتبة ${icon('back', 'flip')}</button></div>
        ${reading.length ? `<div class="rcards">${reading.map((p) => readingCard(p, todayMap)).join('')}</div>`
          : `<div class="empty card"><h3>لا كتاب تقرؤه الآن</h3><p>${want.length ? 'ابدأ كتاباً من قائمة «أريد قراءته»:' : 'أضف كتاباً إلى مكتبتك وابدأ يومياتك.'}</p>
            ${want.length ? `<div class="start-list">${want.map((p) => `<button class="pb" data-start="${p.id}">${coverHTML(p, 'xs')}<span><b dir="auto">${esc(p.name)}</b><small>ابدأ القراءة</small></span></button>`).join('')}</div>` : `<button class="btn primary" data-act="addBook">${icon('plus')}أضف كتاباً</button>`}</div>`}
      </section>
      <aside class="side-col">
        <section class="card streak ${sk.cur ? 'on' : ''}">
          <div class="sk-top"><span class="sk-ic">${icon('flame')}</span><div><b>${nf(sk.cur)}</b><span>${sk.cur === 1 ? 'يوم متتالٍ' : sk.cur === 2 ? 'يومان متتاليان' : 'أيام متتالية'}</span></div></div>
          <div class="sk-week">${Array.from({ length: 7 }, (_, k) => { const ts = addDays(startOfDay(now), k - 6); const v = map.get(dayKey(ts)) || 0; return `<span class="${v ? 'on' : ''} ${k === 6 ? 'today' : ''}" data-tip="${WEEKDAYS[new Date(ts).getDay()]}: ${v ? pagesWord(v) : 'لا قراءة'}"><i></i><small>${WD_SHORT[new Date(ts).getDay()]}</small></span>`; }).join('')}</div>
          <div class="hint">${sk.readToday ? 'قرأت اليوم ✓' : sk.cur ? 'لم تقرأ اليوم بعد' : 'ابدأ سلسلة جديدة اليوم'} ${sk.best ? ` · أطول سلسلة: ${daysWord(sk.best)}` : ''}</div>
        </section>
        <section class="card week">
          <div class="card-h"><h2>هذا الأسبوع</h2><span class="hint">الأسبوع الماضي: ${pagesWord(lastWeekTotal)}</span></div>
          <div class="wk-total"><b>${nf(weekTotal)}</b><span>صفحة مقروءة</span><span class="spacer"></span><span class="wk-leg"><i></i>هذا الأسبوع<i class="pv"></i>الماضي</span></div>
          <div class="wk-bars">${week.map((d) => `<div class="wb ${d.fut ? 'fut' : ''} ${dayKey(d.ts) === todayK ? 'today' : ''}" data-tip="${WEEKDAYS[new Date(d.ts).getDay()]} ${shortDate(d.ts)}: ${d.fut ? '—' : d.v ? pagesWord(d.v) : 'لا قراءة'} · الأسبوع الماضي: ${d.pv ? pagesWord(d.pv) : 'لا قراءة'}">
            <span class="wv">${d.v ? nf(d.v) : ''}</span><span class="wcol"><em style="height:${d.pv ? Math.max(4, (d.pv / wmax) * 100) : 0}%"></em><i style="height:${d.v ? Math.max(6, (d.v / wmax) * 100) : 0}%"></i></span><small>${WD_SHORT[new Date(d.ts).getDay()]}</small></div>`).join('')}</div>
        </section>
        <section class="card goal">
          <div class="card-h"><h2>هدف ${year}</h2><button class="link" data-act="goal">${icon('pen')}تعديل</button></div>
          <div class="goal-b">${ring((done.length / G) * 100, 104, 10, '')}<div class="goal-n"><b>${nf(done.length)}</b><span>من ${nf(G)}</span></div>
            <div class="goal-t"><b>${done.length >= G ? 'حققت هدفك!' : `بقي ${booksWord(G - done.length)}`}</b>
              <span class="hint">${done.length >= G ? 'ارفع الهدف إن شئت.' : !books().some((p) => p.info.status === 'read') ? 'كل كتاب تنهيه يقرّبك من هدفك.' : ahead >= 0.5 ? 'أنت متقدّم على خطتك' : ahead > -0.5 ? 'أنت على المسار' : `متأخر عن الخطة بنحو ${booksWord(Math.round(-ahead))}`}</span></div></div>
        </section>
      </aside>
    </div>
    <section class="card heat">
      <div class="card-h"><h2>خريطة القراءة</h2><span class="hint">آخر 12 شهراً · ${hm.total ? `${pagesWord(hm.total)} في ${daysWord(hm.days)}` : 'لا قراءة مسجّلة بعد'}</span><span class="spacer"></span>
        <span class="hm-legend">أقل<i class="hm-c l0"></i><i class="hm-c l1"></i><i class="hm-c l2"></i><i class="hm-c l3"></i><i class="hm-c l4"></i>أكثر</span></div>
      ${hm.html}
    </section>
    <div class="two-col">
      <section class="card feed">
        <div class="card-h"><h2>آخر الملاحظات</h2><span class="hint">من جلسات القراءة والتعليقات</span></div>
        ${feed.length ? `<ul class="feed-l">${feed.slice(0, 7).map((f) => `<li>
          <span class="f-ic ${f.kind}">${icon(f.kind === 'session' ? 'note' : 'pen')}</span>
          <div><div class="f-h"><button class="link strong" data-book="${f.p.id}" dir="auto">${esc(f.p.name)}</button><time>${relDay(f.at)}</time></div>
          <p dir="auto">${esc(f.text)}</p>
          ${f.kind === 'session' && f.s.stageId && stageLabel(f.p, f.s) ? `<span class="f-tag">${icon('link')}في الملخص: ${esc(stageLabel(f.p, f.s))}</span>` : ''}</div></li>`).join('')}</ul>`
          : '<p class="hint pad">اكتب ملاحظة عند تسجيل قراءتك لتظهر هنا.</p>'}
      </section>
      <section class="card shelf">
        <div class="card-h"><h2>أنهيت مؤخراً</h2></div>
        ${recentDone.length ? `<div class="mini-books">${recentDone.map((p) => `<button class="mb" data-book="${p.id}">${coverHTML(p, 'xs')}<span><b dir="auto">${esc(p.name)}</b><small>${finishedTs(p) ? relDay(finishedTs(p)) : ''} ${+p.info.rating ? starsHTML(p.info.rating) : ''}</small></span></button>`).join('')}</div>` : '<p class="hint pad">لم تنهِ كتاباً بعد.</p>'}
        <div class="card-h sub"><h2>التالي في قائمتك</h2></div>
        ${want.length ? `<div class="mini-books">${want.map((p) => `<button class="mb" data-book="${p.id}">${coverHTML(p, 'xs')}<span><b dir="auto">${esc(p.name)}</b><small dir="auto">${esc(p.info.author || '')}</small></span></button>`).join('')}</div>` : '<p class="hint pad">قائمة «أريد قراءته» فارغة.</p>'}
      </section>
    </div>`;
  const hmEl = $('.hm-wrap');
  if (hmEl) hmEl.scrollLeft = -hmEl.scrollWidth;   // في الاتجاه من اليمين: الأحدث على اليسار
  $('#main').onclick = async (e) => {
    const t = (s) => e.target.closest(s);
    let b;
    if ((b = t('[data-log]'))) return logDialog(byId(b.dataset.log));
    if ((b = t('[data-sum]'))) return openSummary(byId(b.dataset.sum));
    if ((b = t('[data-read]'))) return openReader(byId(b.dataset.read));
    if ((b = t('[data-start]'))) { const p = byId(b.dataset.start); p.info.status = 'reading'; p.info.started ||= todayIso(); scheduleSave(p); renderToday(); return logDialog(p); }
    if ((b = t('[data-book]'))) return go({ name: 'book', id: b.dataset.book });
    if ((b = t('[data-go]'))) return go({ name: b.dataset.go });
    if ((b = t('[data-act="addBook"]'))) return addBook();
    if ((b = t('[data-act="goal"]'))) return goalDialog();
  };
}
async function goalDialog() {
  const r = await modal({
    title: 'هدف القراءة السنوي', size: 'small',
    body: `<label class="f">كم كتاباً تريد أن تقرأ هذه السنة؟<input type="number" id="glV" min="1" max="365" value="${goal()}"></label>
      <div class="quick">${[6, 12, 24, 52].map((n) => `<button type="button" class="chip" data-g="${n}">${nf(n)}</button>`).join('')}</div>`,
    buttons: [{ label: 'احفظ', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: '#glV',
    onOpen: () => { $('#modalBody .quick').onclick = (e) => { const b = e.target.closest('[data-g]'); if (b) $('#glV').value = b.dataset.g; }; modal.read = () => +$('#glV').value; },
  });
  if (r !== 'ok') return;
  const v = clamp(Math.round(modal.read() || 0), 1, 365);
  vc().yearGoal = v;
  scheduleSave();
  render();
}
