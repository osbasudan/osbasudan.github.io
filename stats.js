'use strict';
/* «الإحصاءات»: رسوم بسيطة بـ HTML/CSS */

function lastMonths(n = 12) {
  const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0);
  const out = [];
  for (let k = n - 1; k >= 0; k--) { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); out.push({ y: x.getFullYear(), m: x.getMonth(), key: `${x.getFullYear()}-${x.getMonth()}` }); }
  return out;
}
/* أعمدة رأسية لسلسلة واحدة؛ الأقدم على اليمين */
function vbars(items, fmt, unit) {
  const max = Math.max(1, ...items.map((x) => x.v));
  const nice = niceMax(max);
  return `<div class="vchart">
    <div class="vc-grid"><span data-v="${nf(nice)}"></span><span data-v="${nf(nice / 2)}"></span><span data-v="0"></span></div>
    <div class="vc-bars">${items.map((x) => `<div class="vb ${x.cur ? 'cur' : ''}" data-tip="${esc(x.tip || x.label)}: ${fmt(x.v)}">
      <span class="vv">${x.v ? (unit === 'compact' ? compact(x.v) : nf(x.v)) : ''}</span><i style="height:${(x.v / nice) * 100}%"></i><small>${esc(x.label)}</small></div>`).join('')}</div></div>`;
}
function niceMax(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p;
  return 10 * p;
}
const compact = (v) => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : nf(v));

function renderStats() {
  const all = books();
  const map = dailyPages();
  const sk = streaks(map);
  const year = new Date().getFullYear();
  const months = lastMonths(12);
  const finByMonth = new Map(), pagesByMonth = new Map();
  all.forEach((p) => {
    if (p.info.status === 'read' && finishedTs(p)) { const d = new Date(finishedTs(p)); const k = `${d.getFullYear()}-${d.getMonth()}`; finByMonth.set(k, (finByMonth.get(k) || 0) + 1); }
  });
  let yearPages = 0, yearDays = 0, allPages = 0;
  const wd = Array(7).fill(0);
  map.forEach((v, k) => {
    const d = new Date(keyToTs(k));
    const mk = `${d.getFullYear()}-${d.getMonth()}`;
    pagesByMonth.set(mk, (pagesByMonth.get(mk) || 0) + v);
    allPages += v;
    if (d.getFullYear() === year) { yearPages += v; yearDays++; }
    wd[d.getDay()] += v;
  });
  const finYear = finishedIn(year);
  const rated = all.filter((p) => +p.info.rating > 0);
  const avgRating = rated.length ? rated.reduce((n, p) => n + +p.info.rating, 0) / rated.length : 0;
  const ratingDist = [5, 4, 3, 2, 1].map((r) => ({ r, n: rated.filter((p) => +p.info.rating === r).length }));
  const cats = categoriesOf(all).map(([c, n]) => ({ c, n, read: all.filter((p) => String(p.info.category || '').trim() === c && p.info.status === 'read').length }));
  const noCat = all.filter((p) => !String(p.info.category || '').trim()).length;
  const catMax = Math.max(1, ...cats.map((x) => x.n), noCat);
  const curKey = `${year}-${new Date().getMonth()}`;
  const finItems = months.map((m) => ({ v: finByMonth.get(m.key) || 0, label: GMONTHS[m.m], tip: `${GMONTHS[m.m]} ${m.y}`, cur: m.key === curKey }));
  const pgItems = months.map((m) => ({ v: pagesByMonth.get(m.key) || 0, label: GMONTHS[m.m], tip: `${GMONTHS[m.m]} ${m.y}`, cur: m.key === curKey }));
  const finishedList = all.filter((p) => p.info.status === 'read').sort((a, b) => finishedTs(b) - finishedTs(a));
  const durations = finishedList.map((p) => { const s = isoToTs(p.info.started) || (logOf(p)[0] && logOf(p)[0].at); const f = finishedTs(p); return s && f ? Math.max(1, Math.round((f - s) / DAY) + 1) : 0; }).filter(Boolean);
  const avgDur = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;
  const wdOrder = [6, 0, 1, 2, 3, 4, 5];   // من السبت
  const wdMax = Math.max(1, ...wd);
  const bestWd = wd.indexOf(Math.max(...wd));
  const tiles = [
    { k: `كتب أنهيتها في ${year}`, v: nf(finYear.length), s: `الهدف ${nf(goal())}`, ic: 'flag' },
    { k: `صفحات ${year}`, v: nf(yearPages), s: yearDays ? `في ${daysWord(yearDays)} قراءة` : '—', ic: 'open' },
    { k: 'متوسط يوم القراءة', v: yearDays ? nf(Math.round(yearPages / yearDays)) : '—', s: 'صفحة في اليوم', ic: 'clock' },
    { k: 'أطول سلسلة', v: nf(sk.best), s: `الحالية ${daysWord(sk.cur)}`, ic: 'flame' },
    { k: 'متوسط التقييم', v: avgRating ? avgRating.toFixed(1) : '—', s: rated.length ? `من ${booksWord(rated.length)}` : 'لا تقييمات', ic: 'star' },
    { k: 'مدة إنهاء الكتاب', v: avgDur ? nf(avgDur) : '—', s: avgDur ? 'يوماً في المتوسط' : '—', ic: 'calendar' },
  ];
  $('#main').innerHTML = `
    <header class="page-h"><div><h1>الإحصاءات</h1><p class="hint">صورة هادئة لعادتك في القراءة، محسوبة من سجل صفحاتك.</p></div></header>
    ${!all.length ? `<div class="empty card"><img src="library.jpg" alt=""><h3>لا بيانات بعد</h3><p>أضف كتاباً وسجّل قراءتك لتظهر إحصاءاتك هنا.</p><button class="btn primary" data-add="1">${icon('plus')}أضف كتاباً</button></div>` : `
    <div class="tiles">${tiles.map((t) => `<div class="tile"><span class="t-ic">${icon(t.ic)}</span><span class="t-k">${t.k}</span><b>${t.v}</b><small>${t.s}</small></div>`).join('')}</div>
    <div class="charts">
      <section class="card chart"><div class="card-h"><h2>الكتب المقروءة في كل شهر</h2><span class="hint">آخر 12 شهراً</span></div>${vbars(finItems, (v) => (v ? booksWord(v) : 'لا كتب'))}</section>
      <section class="card chart"><div class="card-h"><h2>الصفحات في كل شهر</h2><span class="hint">آخر 12 شهراً · ${pagesWord(pgItems.reduce((n, x) => n + x.v, 0))}</span></div>${vbars(pgItems, pagesWord, 'compact')}</section>
      <section class="card chart">
        <div class="card-h"><h2>التصنيفات</h2><span class="hint">${nf(cats.length)} تصنيفات</span><span class="spacer"></span>
          <span class="legend"><span><i class="lg-read"></i>مقروء</span><span><i class="lg-rest"></i>البقية</span></span></div>
        <div class="hbars">${cats.map((x) => `<div class="hb" data-tip="${esc(x.c)}: ${booksWord(x.n)}، منها ${nf(x.read)} مقروء">
          <span class="hl" dir="auto">${esc(x.c)}</span>
          <span class="ht"><i class="read" style="width:${(x.read / catMax) * 100}%"></i><i class="rest" style="width:${((x.n - x.read) / catMax) * 100}%"></i></span>
          <b>${nf(x.n)}</b></div>`).join('')}
          ${noCat ? `<div class="hb muted"><span class="hl">بلا تصنيف</span><span class="ht"><i class="rest" style="width:${(noCat / catMax) * 100}%"></i></span><b>${nf(noCat)}</b></div>` : ''}</div>
      </section>
      <section class="card chart">
        <div class="card-h"><h2>التقييمات</h2><span class="hint">${avgRating ? `المتوسط ${avgRating.toFixed(1)} من 5` : ''}</span></div>
        <div class="rating-big">${avgRating ? `<b>${avgRating.toFixed(1)}</b>${starsHTML(Math.round(avgRating))}` : '<span class="hint">قيّم كتبك المقروءة لتظهر هنا.</span>'}</div>
        <div class="hbars compact">${ratingDist.map((x) => `<div class="hb" data-tip="${x.r} نجوم: ${booksWord(x.n)}"><span class="hl">${'★'.repeat(x.r)}</span><span class="ht"><i class="read" style="width:${rated.length ? (x.n / Math.max(...ratingDist.map((y) => y.n), 1)) * 100 : 0}%"></i></span><b>${nf(x.n)}</b></div>`).join('')}</div>
      </section>
      <section class="card chart">
        <div class="card-h"><h2>أيام الأسبوع</h2><span class="hint">${allPages ? `أكثر قراءتك يوم ${WEEKDAYS[bestWd]}` : ''}</span></div>
        <div class="wd-chart">${wdOrder.map((d) => `<div class="wdb" data-tip="${WEEKDAYS[d]}: ${pagesWord(wd[d])}"><span class="ht"><i style="width:${(wd[d] / wdMax) * 100}%"></i></span><span class="hl">${WEEKDAYS[d]}</span><b>${compact(wd[d])}</b></div>`).join('')}</div>
      </section>
      <section class="card chart">
        <div class="card-h"><h2>سجل الإنجاز</h2><span class="hint">${booksWord(finishedList.length)} مقروءة</span></div>
        ${finishedList.length ? `<ul class="done-list">${finishedList.slice(0, 8).map((p) => { const s = isoToTs(p.info.started) || (logOf(p)[0] && logOf(p)[0].at); const f = finishedTs(p); return `<li data-book="${p.id}">
          ${coverHTML(p, 'xs')}<span class="dl-t"><b dir="auto">${esc(p.name)}</b><small>${f ? gregText(f) : ''}${s && f ? ` · في ${daysWord(Math.max(1, Math.round((f - s) / DAY) + 1))}` : ''}</small></span>${+p.info.rating ? starsHTML(p.info.rating) : ''}</li>`; }).join('')}</ul>` : '<p class="hint pad">لم تنهِ كتاباً بعد.</p>'}
      </section>
    </div>`}`;
  $('#main').onclick = (e) => { if (e.target.closest('[data-add]')) return addBook(); const b = e.target.closest('[data-book]'); if (b) go({ name: 'book', id: b.dataset.book }); };
}
