'use strict';
/* الاختصارات: تكتب اختصاراً (مثل «صلعم») فيظهر ما يصير إليه، وتقبله بـ Tab،
   أو يُستبدل تلقائياً بعد المسافة إن فُعّل الاستبدال التلقائي. تعمل في المحرّر وفي مربعات النص كلها.
   تُحفظ في store.settings.shortcuts = { auto, list: [{ from, to }] } فتنتقل مع المزامنة. */

const SC_DEFAULTS = [
  ['صلعم', 'صلى الله عليه وسلم'],
  ['صص', 'ﷺ'],
  ['رضه', 'رضي الله عنه'],
  ['رضها', 'رضي الله عنها'],
  ['رضهما', 'رضي الله عنهما'],
  ['رضهم', 'رضي الله عنهم'],
  ['عس', 'عليه السلام'],
  ['رحه', 'رحمه الله'],
  ['رحها', 'رحمها الله'],
  ['رحهم', 'رحمهم الله'],
  ['سبتع', 'سبحانه وتعالى'],
  ['عزج', 'عز وجل'],
  ['جج', 'جل جلاله'],
].map(([from, to]) => ({ from, to }));

function scConf() {
  const st = store.settings;
  if (!st.shortcuts || typeof st.shortcuts !== 'object' || !Array.isArray(st.shortcuts.list)) {
    st.shortcuts = { auto: true, list: SC_DEFAULTS.map((x) => ({ ...x })) };
  }
  return st.shortcuts;
}
const scFind1 = (w) => (w ? scConf().list.find((x) => x.from === w && filled(x.to)) : null);
/* يقبل واو العطف أو الفاء ملتصقة بالاختصار (مثل «ورضه»): يُستبدل الاختصار ويبقى الحرف */
function scMatch(w) {
  const it = scFind1(w);
  if (it) return { it, word: w };
  const m = w && w.length > 2 && /^[وف]/.test(w) ? scFind1(w.slice(1)) : null;
  return m ? { it: m, word: w.slice(1) } : null;
}
// حدود الكلمة: المسافات وعلامات الترقيم
const SC_WORD = /[^\s.,،؛;:!؟?()[\]{}«»"'“”‘’<>\-–—/\\|]+$/;
const SC_BOUND = /[\s.,،؛;:!؟?)\]}»"'”’]$/;

/* النص قبل المؤشر في الحقل الحالي (مربع نص أو محرّر)، داخل عقدة نصية واحدة */
function scBefore(el) {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    if (el.selectionStart !== el.selectionEnd) return null;
    return { text: el.value.slice(0, el.selectionStart) };
  }
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return null;
  const n = sel.anchorNode;
  if (!n || n.nodeType !== 3 || !el.contains(n)) return null;
  return { text: n.data.slice(0, sel.anchorOffset), node: n, off: sel.anchorOffset };
}
/* يستبدل len حرفاً تبدأ عند start (في مربع النص، أو في عقدة node من المحرّر) بنص جديد،
   ويبقى المؤشر حيث كان بالنسبة إلى ما بعده. يدخل الاستبدال في سجل التراجع (Ctrl+Z). */
function scReplace(el, node, start, len, text) {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const caret = el.selectionStart;
    el.setSelectionRange(start, start + len);
    if (!document.execCommand('insertText', false, text)) {
      el.setRangeText(text, start, start + len, 'end');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const p = caret >= start + len ? caret + text.length - len : start + text.length;
    el.setSelectionRange(p, p);
  } else {
    const sel = getSelection();
    const after = sel.anchorNode === node ? Math.max(0, sel.anchorOffset - (start + len)) : 0;
    const r = document.createRange();
    r.setStart(node, start); r.setEnd(node, start + len);
    sel.removeAllRanges(); sel.addRange(r);
    if (document.execCommand('insertText', false, text)) {
      for (let i = 0; i < after; i++) sel.modify('move', 'forward', 'character');
    } else {   // احتياط: تعديل النص مباشرة
      node.replaceData(start, len, text);
      const c = document.createRange();
      c.setStart(node, start + text.length + after); c.collapse(true);
      sel.removeAllRanges(); sel.addRange(c);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}
const scField = (t) => t && t.closest && (t.matches('textarea, [contenteditable="plaintext-only"], [contenteditable="true"], [contenteditable=""]') || t.closest('[contenteditable="plaintext-only"]'))
  && !t.closest('[data-nosc]');

let scBusy = false;
let scHint = null;   // { el, from, to }
function scHide() { scHint = null; const h = $('#scHint'); if (h) h.hidden = true; }
function scShow(el, it) {
  let h = $('#scHint');
  if (!h) {
    h = document.createElement('div');
    h.id = 'scHint'; h.className = 'sc-hint'; h.hidden = true;
    h.addEventListener('pointerdown', (e) => { e.preventDefault(); if (scHint) scAccept(); });
    h.addEventListener('mousedown', (e) => e.preventDefault());
    document.body.appendChild(h);
  }
  scHint = { el, from: it.from, to: it.to };
  const auto = scConf().auto;
  h.innerHTML = `<b dir="auto" data-noi18n>${esc(it.to)}</b><span class="k">${auto ? 'بعد المسافة، أو Tab' : 'Tab للاستبدال'}</span>`;
  h.hidden = false;
  let r = null;
  if (el.tagName === 'TEXTAREA') r = el.getBoundingClientRect();
  else { const sel = getSelection(); if (sel.rangeCount) r = sel.getRangeAt(0).getBoundingClientRect(); if (!r || (!r.width && !r.height && !r.top)) r = el.getBoundingClientRect(); }
  const w = h.offsetWidth, hh = h.offsetHeight;
  let top = (el.tagName === 'TEXTAREA' ? r.bottom + 4 : r.bottom + 6);
  if (top + hh > innerHeight - 8) top = r.top - hh - 6;
  let left = (el.tagName === 'TEXTAREA' ? r.right - w : r.left - w / 2);
  h.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + 'px';
  h.style.top = Math.max(8, top) + 'px';
}
function scAccept() {
  const { el, from, to } = scHint;
  scHide();
  const info = scBefore(el);
  if (!info || !info.text.endsWith(from)) return;
  el.focus();
  scBusy = true;
  try { scReplace(el, info.node, info.text.length - from.length, from.length, to); } finally { scBusy = false; }
}

document.addEventListener('input', (e) => {
  if (scBusy || e.isComposing || !store || !scField(e.target)) return;
  const el = e.target.closest('textarea, [contenteditable]');
  const info = scBefore(el);
  if (!info) return scHide();
  const t = info.text;
  // اكتملت كلمة: استبدال تلقائي (بعد انتهاء حدث الكتابة، حتى يدخل في سجل التراجع)
  if (scConf().auto && SC_BOUND.test(t) && e.inputType && e.inputType.startsWith('insert')) {
    const wm = t.slice(0, -1).match(SC_WORD);
    const mt = wm && scMatch(wm[0]);
    if (mt) {
      scHide();
      const it = mt.it, from = mt.word, start = t.length - 1 - from.length;
      const node = info.node;
      setTimeout(() => {
        if (document.activeElement !== el) return;
        const cur = node ? node.data : el.value;
        if (node && !node.isConnected) return;
        // الكلمة ما زالت في موضعها وبعدها فاصل، وقبلها بداية النص أو فاصل
        if (cur.slice(start, start + from.length) !== from || !SC_BOUND.test(cur[start + from.length] || '')) return;
        const pre = cur.slice(0, start).match(SC_WORD);
        if (pre && !(from !== wm[0] && pre[0].length === 1 && /[وف]/.test(pre[0]))) return;
        scBusy = true;
        try { scReplace(el, node, start, from.length, it.to); } finally { scBusy = false; }
      }, 0);
      return;
    }
  }
  const wm = t.match(SC_WORD);
  const mt = wm && !SC_BOUND.test(t) && scMatch(wm[0]);
  if (mt) scShow(el, mt.it); else scHide();
}, true);
document.addEventListener('keydown', (e) => {
  if (!scHint) return;
  if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); scAccept(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); scHide(); }
}, true);
document.addEventListener('focusout', () => setTimeout(() => { if (scHint && document.activeElement !== scHint.el) scHide(); }, 0));
addEventListener('scroll', () => scHide(), true);

/* نافذة إدارة الاختصارات */
async function shortcutsDialog() {
  const c = scConf();
  let rows = c.list.map((x) => ({ ...x }));
  const rowHTML = (x, i) => `<div class="sc-row" data-i="${i}">
      <input class="sc-from" dir="auto" value="${esc(x.from)}" placeholder="الاختصار" data-nosc>
      <span class="sc-arr">←</span>
      <input class="sc-to" dir="auto" value="${esc(x.to)}" placeholder="يصبح" data-nosc>
      <button type="button" class="icon-btn" data-del="${i}" title="احذف">${icon('x')}</button></div>`;
  const draw = () => { $('#scList').innerHTML = rows.map(rowHTML).join('') || '<p class="hint">لا اختصارات.</p>'; };
  const read = () => { rows = $$('#scList .sc-row').map((r) => ({ from: $('.sc-from', r).value.trim(), to: $('.sc-to', r).value })); };
  const r = await modal({
    title: 'الاختصارات', noEnter: true,
    body: `<p class="hint">اكتب الاختصار في الملخص أو في أي مربع نص، فيظهر ما يصير إليه: اضغط Tab لتستبدله. ومع الاستبدال التلقائي يتغيّر بعد المسافة مباشرة. وتستطيع التراجع بـ Ctrl+Z.</p>
      <label class="chk"><input type="checkbox" id="scAuto" ${c.auto ? 'checked' : ''}> استبدال تلقائي عند الكتابة</label>
      <div class="sc-head"><span>الاختصار</span><span></span><span>يصبح</span><span></span></div>
      <div id="scList" class="sc-list"></div>
      <div class="sc-acts"><button type="button" class="btn sm" id="scAdd">${icon('plus')}أضف اختصاراً</button>
        <button type="button" class="link" id="scReset">استعد الاختصارات الإسلامية</button></div>`,
    buttons: [{ label: 'احفظ', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    onOpen: () => {
      draw();
      $('#modalBody').onclick = (e) => {
        const d = e.target.closest('[data-del]');
        if (d) { read(); rows.splice(+d.dataset.del, 1); draw(); }
        if (e.target.closest('#scAdd')) { read(); rows.push({ from: '', to: '' }); draw(); const l = $$('#scList .sc-from'); l[l.length - 1].focus(); }
        if (e.target.closest('#scReset')) {
          read();
          SC_DEFAULTS.forEach((x) => { if (!rows.some((y) => y.from === x.from)) rows.push({ ...x }); });
          draw();
        }
      };
      modal.validate = () => {
        read();
        const seen = new Set();
        for (const x of rows) {
          if (!x.from && !x.to.trim()) continue;
          if (/\s/.test(x.from)) { toast(`الاختصار «${x.from}» كلمة واحدة بلا مسافات`); return false; }
          if (!x.from || !x.to.trim()) { toast('أكمل الاختصار وما يصير إليه، أو احذف السطر'); return false; }
          if (seen.has(x.from)) { toast(`الاختصار «${x.from}» مكرّر`); return false; }
          seen.add(x.from);
        }
        return true;
      };
    },
  });
  if (r !== 'ok') return;
  c.list = rows.filter((x) => x.from && x.to.trim());
  c.auto = !!$('#scAuto').checked;
  scheduleSave();
  toast('حُفظت الاختصارات');
}
