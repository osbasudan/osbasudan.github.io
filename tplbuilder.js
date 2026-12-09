'use strict';
/* النماذج الخاصة: «أنشئ نموذجك الخاص» و«حفظ كنموذج» (منقولة من البرنامج الأصلي، بالصيغة نفسها)
   النموذج المحفوظ: {id:'my-…', custom:true, type, name, units:[u1,u2], cols:[{title, level, role?, color?, width}], created} */

const TB_COLORS = [
  { c: '', n: 'بلا لون' },
  { c: '#e8f3ec', n: 'أخضر' },
  { c: '#fdeee6', n: 'مشمشي' },
  { c: '#fff7d6', n: 'أصفر (اقتباس)' },
  { c: '#e8f0fa', n: 'أزرق' },
  { c: '#f1eafa', n: 'بنفسجي' },
];
const TB_LEVELS = [['stage', 'قسم'], ['event', 'نقطة'], ['row', 'ملاحظة']];

/* يعيد النموذج المحفوظ أو null */
async function templateBuilder(type, init = {}) {
  let cols = init.cols ? init.cols.map((c) => ({ title: c.title || '', level: c.level || 'row', role: c.role, color: c.color && c.color !== '#1d1d1f' ? c.color : '', width: c.width })) : [
    { title: '', level: 'stage', color: '#e8f3ec' },
    { title: '', level: 'event', color: '' },
    { title: '', level: 'row', color: '' },
  ];
  let keyIdx = cols.findIndex((c) => c.role === 'date');
  const lvlName = (l) => (TB_LEVELS.find((x) => x[0] === l) || [, ''])[1];
  const rowHTML = (c, i) => `<div class="tb-row lv-${c.level}" data-i="${i}">
      <span class="tb-n">${nf(i + 1)}</span>
      <input type="text" data-f="title" dir="auto" value="${esc(c.title)}" placeholder="عنوان العمود ${nf(i + 1)}">
      <div class="seg small tb-lv">${TB_LEVELS.map(([l, n]) => `<button type="button" data-lv="${l}" class="${c.level === l ? 'on' : ''}">${n}</button>`).join('')}</div>
      <label class="tb-key ${c.level !== 'stage' ? 'off' : ''}" title="${c.level === 'stage' ? 'اجعله عمود التاريخ: يظهر ما يوافقه هجرياً/ميلادياً' : 'التاريخ يكون في أعمدة القسم فقط'}"><input type="radio" name="tbKey" data-f="key"${keyIdx === i ? ' checked' : ''}${c.level !== 'stage' ? ' disabled' : ''}>${icon('calendar')}</label>
      <div class="tb-sw">${TB_COLORS.map((x) => `<button type="button" data-color="${x.c}" class="${(c.color || '') === x.c ? 'on' : ''}" style="--sw:${x.c || '#fff'}" title="${x.n}"></button>`).join('')}</div>
      <span class="tb-mv"><button type="button" class="icon-btn sm" data-mv="-1" title="إلى أعلى" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button><button type="button" class="icon-btn sm" data-mv="1" title="إلى أسفل" ${i === cols.length - 1 ? 'disabled' : ''}>${icon('down')}</button><button type="button" class="icon-btn sm danger" data-rm="1" title="احذف العمود" ${cols.length < 2 ? 'disabled' : ''}>${icon('trash')}</button></span></div>`;
  const preview = () => {
    const u1 = ($('#tbU1') && $('#tbU1').value.trim()) || 'قسم', u2 = ($('#tbU2') && $('#tbU2').value.trim()) || 'نقطة';
    const by = (l) => cols.filter((c) => c.level === l && c.title.trim()).map((c) => `<i style="${c.color ? `--sw:${c.color}` : ''}">${esc(c.title.trim())}</i>`).join('') || '<em>—</em>';
    return `<div class="tbp-l"><b>${esc(u1)}</b>${by('stage')}</div><div class="tbp-l l2"><b>${esc(u2)}</b>${by('event')}</div><div class="tbp-l l3"><b>ملاحظة</b>${by('row')}</div>`;
  };
  const draw = () => { $('#tbCols').innerHTML = cols.map(rowHTML).join(''); $('#tbPrev').innerHTML = preview(); };
  const res = await modal({
    title: init.title || 'أنشئ نموذجك الخاص',
    size: 'xwide tb-modal',
    body: `<div class="tb-top">
        <label class="f">اسم النموذج<input type="text" id="tbName" dir="auto" value="${esc(init.name || '')}" placeholder="مثال: تلخيص رواية"></label>
        <label class="f">اسم الوحدة الكبرى<input type="text" id="tbU1" dir="auto" value="${esc((init.units && init.units[0]) || '')}" placeholder="مثال: فصل"></label>
        <label class="f">اسم الوحدة الصغرى<input type="text" id="tbU2" dir="auto" value="${esc((init.units && init.units[1]) || '')}" placeholder="مثال: فكرة"></label></div>
      <div class="tb-cols-h"><b>الأعمدة</b><span class="hint">«قسم»: عنوان كل وحدة كبرى وأسئلتها · «نقطة»: عنوان الوحدة الصغرى · «ملاحظة»: الفقرات تحتها. وزر التقويم يجعل أحد أعمدة القسم عمودَ التاريخ فيظهر ما يوافقه هجرياً وميلادياً.</span></div>
      <div class="tb-cols" id="tbCols"></div>
      <button type="button" class="btn sm" id="tbAdd">${icon('plus')}أضف عموداً</button>
      <div class="tb-prev"><span class="hint">شكل الملخص</span><div id="tbPrev"></div></div>`,
    buttons: [{ label: init.saveLabel || 'احفظ واستعمله', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    focus: '#tbName',
    noEnter: true,
    onOpen: () => {
      draw();
      const box = $('#tbCols');
      box.addEventListener('input', (e) => {
        const r = e.target.closest('.tb-row'); if (!r) return;
        if (e.target.dataset.f === 'title') { cols[+r.dataset.i].title = e.target.value; $('#tbPrev').innerHTML = preview(); }
      });
      box.addEventListener('change', (e) => {
        const r = e.target.closest('.tb-row'); if (!r) return;
        if (e.target.dataset.f === 'key') keyIdx = +r.dataset.i;
      });
      box.addEventListener('click', (e) => {
        const r = e.target.closest('.tb-row'); if (!r) return;
        const i = +r.dataset.i;
        const lv = e.target.closest('[data-lv]');
        if (lv) { cols[i].level = lv.dataset.lv; if (cols[i].level !== 'stage' && keyIdx === i) keyIdx = -1; return draw(); }
        const sw = e.target.closest('[data-color]');
        if (sw) { cols[i].color = sw.dataset.color; return draw(); }
        if (e.target.closest('[data-rm]')) {
          if (cols.length < 2) return;
          cols.splice(i, 1);
          if (keyIdx === i) keyIdx = -1; else if (keyIdx > i) keyIdx--;
          return draw();
        }
        const mv = e.target.closest('[data-mv]');
        if (mv) {
          const j = i + +mv.dataset.mv;
          if (j < 0 || j >= cols.length) return;
          [cols[i], cols[j]] = [cols[j], cols[i]];
          if (keyIdx === i) keyIdx = j; else if (keyIdx === j) keyIdx = i;
          draw();
        }
      });
      $('#tbU1').addEventListener('input', () => { $('#tbPrev').innerHTML = preview(); });
      $('#tbU2').addEventListener('input', () => { $('#tbPrev').innerHTML = preview(); });
      $('#tbAdd').addEventListener('click', () => {
        cols.push({ title: '', level: 'row', color: '' });
        draw();
        $$('#tbCols input[data-f="title"]').pop().focus();
      });
      modal.validate = () => {
        if (!cols.some((c) => c.title.trim())) { toast('اكتب عنوان عمود واحد على الأقل'); $('#tbCols input[data-f="title"]').focus(); return false; }
        return true;
      };
      modal.read = () => ({ name: $('#tbName').value.trim(), u1: $('#tbU1').value.trim(), u2: $('#tbU2').value.trim() });
    },
  });
  if (res !== 'ok') return null;
  const d = modal.read();
  const kept = cols.map((c, i) => ({ ...c, isKey: i === keyIdx })).filter((c) => c.title.trim());
  let stageRole = false;
  const outCols = kept.map((c) => {
    const o = { title: c.title.trim(), level: c.level, color: c.color || '', width: c.width || (c.level === 'stage' ? 190 : c.level === 'event' ? 320 : 300) };
    if (c.isKey && c.level === 'stage') { o.role = 'date'; o.width = c.width || 110; if (!c.color) o.color = '#1d1d1f'; }
    else if (!stageRole && c.level === 'stage') { o.role = 'stage'; stageRole = true; }
    if (!o.color) delete o.color;
    return o;
  });
  const n = myTemplatesOf(type).length + 1;
  const tpl = {
    id: 'my-' + uid(),
    custom: true,
    type,
    name: d.name || `نموذجي ${nf(n)}`,
    units: [d.u1 || 'قسم', d.u2 || 'نقطة'],
    cols: outCols,
    created: Date.now(),
  };
  store.templates.push(tpl);
  scheduleSave();
  toast(`حُفظ النموذج «${tpl.name}» في «نماذجي»`);
  return tpl;
}

/* «حفظ كنموذج»: هيكل الملخص المفتوح (الأعمدة والوحدتان) بلا محتواه */
async function saveAsTemplate(p, S) {
  const u = unitsOf(p);
  return templateBuilder(p.type, {
    title: 'حفظ هيكل الملخص كنموذج',
    saveLabel: 'احفظ النموذج',
    name: (S.title || p.name) + ' — نموذج',
    units: u,
    cols: S.columns.map((c) => ({ title: c.title, level: c.level, role: c.role, color: c.color || '', width: c.width })),
  });
}
