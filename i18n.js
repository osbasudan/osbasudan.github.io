'use strict';
/* لغات الواجهة: الواجهة تُكتب بالعربية، وتُترجم نصوصها عند ظهورها في الصفحة من قاموس اللغة المختارة (lang/xx.js).
   الأرقام وما بين «» تصبح {0} {1}… في مفتاح القاموس، ثم تُعاد في الترجمة كما هي.
   ما يكتبه المستخدم (الحقول ومربعات النص والمحرّر) لا يُترجم. */

const LANGS = [
  ['ar', 'العربية', 'rtl'], ['en', 'English'], ['zh', '中文'], ['hi', 'हिन्दी'], ['es', 'Español'],
  ['fr', 'Français'], ['bn', 'বাংলা'], ['pt', 'Português'], ['ru', 'Русский'], ['ur', 'اردو', 'rtl'],
  ['id', 'Bahasa Indonesia'], ['de', 'Deutsch'], ['ja', '日本語'], ['tr', 'Türkçe'], ['fa', 'فارسی', 'rtl'],
  ['ko', '한국어'], ['it', 'Italiano'], ['vi', 'Tiếng Việt'], ['ms', 'Bahasa Melayu'], ['sw', 'Kiswahili'],
];
const I18N_DICT = {};
const I18N = { lang: 'ar', dict: null, orig: new WeakMap(), attrs: new WeakMap(), obs: null, misses: new Set(), cache: new Map(), phr: null };
const I18N_AR = /[؀-ۿ]/;
const I18N_ATTRS = ['placeholder', 'title', 'aria-label'];
const I18N_SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'svg', 'SVG']);

/* المفتاح: الأرقام → {n}، وما بين «» → «{n}» */
function i18nKey(s) {
  const vals = [];
  const k = s.replace(/«([^»]*)»|[0-9٠-٩]+(?:[.,٫٬][0-9٠-٩]+)*/g, (m, g) => {
    vals.push(g !== undefined ? g : m);
    return g !== undefined ? `«{${vals.length - 1}}»` : `{${vals.length - 1}}`;
  });
  return { k: k.replace(/\s+/g, ' ').trim(), vals };
}
/* إن لم يوجد المفتاح كاملاً: يُركَّب من عبارات معروفة (الأطول أولاً)، مثل «قرأت اليوم» + «{0} صفحة» أو التواريخ
   «7 ديسمبر 2026». لا يُقبل إلا إن لم يبقَ فيه حرف عربي. */
const I18N_LETTER = /[ء-يٱ-ۓ]/;
function i18nWords(k) {
  const d = I18N.dict;
  if (I18N.cache.has(k)) return I18N.cache.get(k);
  if (!I18N.phr) I18N.phr = Object.keys(d).filter((x) => !/\{\d+\}/.test(x) && I18N_LETTER.test(x)).sort((a, b) => b.length - a.length);
  let s = k;
  const parts = [];
  for (const ph of I18N.phr) {
    if (!I18N_LETTER.test(s)) break;
    let idx = s.indexOf(ph);
    while (idx >= 0) {
      const b = s[idx - 1], a = s[idx + ph.length];
      if ((!b || !I18N_LETTER.test(b)) && (!a || !I18N_LETTER.test(a))) {
        const tok = `\u0002${parts.length}\u0003`;
        parts.push(d[ph]);
        s = s.slice(0, idx) + tok + s.slice(idx + ph.length);
        idx = s.indexOf(ph, idx + tok.length);
      } else idx = s.indexOf(ph, idx + 1);
    }
  }
  const out = I18N_LETTER.test(s) ? null : s.replace(/\u0002(\d+)\u0003/g, (m, i) => parts[+i]);
  if (out && !langInfo(I18N.lang)[2]) return I18N.cache.set(k, out.replace(/،/g, ',').replace(/؛/g, ';').replace(/؟/g, '?')).get(k);
  I18N.cache.set(k, out);
  return out;
}
function i18nTr(text, depth = 0) {
  if (!I18N.dict || !I18N_AR.test(text)) return null;
  if (text.includes(' · ') && !I18N.dict[i18nKey(text).k]) {   // جمل مركّبة بالنقطة الوسطى: كل جزء وحده
    const segs = text.split(' · ').map((x) => (I18N_AR.test(x) ? i18nTr1(x, depth + 1) : x));
    if (!segs.includes(null)) return segs.join(' · ');
    const t = i18nTpl(text, depth);
    if (t == null && !depth) I18N.misses.add(i18nKey(text).k);
    return t;
  }
  return i18nTr1(text, depth);
}
/* قوالب: مفتاح فيه {0} يطابق جملةً رُكّبت من أجزاء (مثل «قرأت اليوم {0}. أحسنت!» مع «30 صفحة»)،
   فيُترجم القالب ثم يُترجم كل جزء وحده. الأطول نصاً يُجرَّب أولاً. */
function i18nTpl(text, depth) {
  if (depth > 2) return null;
  const s = text.replace(/\s+/g, ' ').trim();
  const ck = '\u0001' + s;
  if (I18N.cache.has(ck)) return I18N.cache.get(ck);
  if (!I18N.tpl) {
    const esc = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    I18N.tpl = Object.keys(I18N.dict).filter((x) => /\{\d+\}/.test(x) && I18N_LETTER.test(x)).map((x) => {
      const ids = [], after = [];
      const parts = x.split(/(\{\d+\})/);
      const re = new RegExp('^' + parts.map((p, i) => { const m = p.match(/^\{(\d+)\}$/); if (m) { ids.push(+m[1]); after.push(parts[i + 1] || ''); return '(.+?)'; } return esc(p); }).join('') + '$');
      return { x, re, ids, after, lit: x.replace(/\{\d+\}/g, '').length };
    }).sort((a, b) => b.lit - a.lit);
  }
  let out = null;
  // لا يُفصل العدد عن المعدود: «بقي {0}» مع «218 صفحة» أولى من «{0} صفحة» مع «بقي 218»
  const splits = (t, m) => t.ids.some((id, i) => /[0-9٠-٩]$/.test(m[i + 1]) && /^ [ء-ي]/.test(t.after[i]));
  const ranked = [];
  for (const t of I18N.tpl) { const m = s.match(t.re); if (m) ranked.push([t, m]); }
  ranked.sort((a, b) => splits(...a) - splits(...b));
  for (const [t, m] of ranked) {
    const vals = [];
    let ok = true;
    t.ids.forEach((id, i) => {
      const v = m[i + 1];
      if (!I18N_AR.test(v)) { vals[id] = v; return; }
      const tr = i18nTr(v, depth + 1);
      if (tr == null) ok = false; else vals[id] = tr;
    });
    if (!ok) continue;
    out = I18N.dict[t.x].replace(/\{(\d+)\}/g, (q, i) => (vals[+i] !== undefined ? vals[+i] : q));
    out = out.replace(/(^|[^.])\.\.(?!\.)/g, '$1.');   // «30 стр.» + «.»
    break;
  }
  I18N.cache.set(ck, out);
  return out;
}
function i18nTr1(text, depth = 0) {
  const { k, vals } = i18nKey(text);
  if (!k) return null;
  let t = I18N.dict[k];
  if (t == null) {   // القوالب أولاً (تحفظ صيغة الجمع مع العدد)، ثم تركيب العبارات
    const tp = i18nTpl(text, depth);
    if (tp != null) { const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0]; return lead + tp + trail; }
    t = i18nWords(k);
    if (t == null) { if (!depth) I18N.misses.add(k); return null; }
  }
  const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
  // ما بين «» قد يكون اسم زر أو قسم من الواجهة (مثل «المزامنة»): يُترجم إن كان في القاموس
  const val = (i) => { const v = vals[+i]; return v !== undefined && I18N.dict[v] != null && I18N_AR.test(v) ? I18N.dict[v] : v; };
  return lead + t.replace(/\{(\d+)\}/g, (m, i) => (vals[+i] !== undefined ? val(i) : m)) + trail;
}
/* هل العقدة داخل ما يكتبه المستخدم؟ (أسماء الكتب والمؤلفين والملاحظات تُعرض بـ dir="auto") */
function i18nUserArea(el) {
  return !!(el && el.closest && el.closest('[contenteditable=""],[contenteditable="true"],[data-noi18n],[dir="auto"]'));
}
function i18nText(n) {
  const cur = n.nodeValue;
  const st = I18N.orig.get(n);
  const src = st && st.out === cur ? st.src : cur;   // نصّنا نحن: نترجم من الأصل
  if (I18N.lang === 'ar' || !I18N.dict) {
    if (st && st.out === cur) n.nodeValue = st.src;
    I18N.orig.delete(n);
    return;
  }
  if (!I18N_AR.test(src) || i18nUserArea(n.parentElement)) return;
  const out = i18nTr(src);
  if (out == null) { if (st && st.out === cur) n.nodeValue = src; I18N.orig.delete(n); return; }
  I18N.orig.set(n, { src, out });
  if (out !== cur) n.nodeValue = out;
}
function i18nAttrs(el) {
  let map = I18N.attrs.get(el);
  for (const a of I18N_ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const cur = el.getAttribute(a);
    const st = map && map[a];
    const src = st && st.out === cur ? st.src : cur;
    if (I18N.lang === 'ar' || !I18N.dict) { if (st && st.out === cur) el.setAttribute(a, st.src); if (map) delete map[a]; continue; }
    if (!I18N_AR.test(src)) continue;
    const out = i18nTr(src);
    if (out == null) continue;
    if (!map) { map = {}; I18N.attrs.set(el, map); }
    map[a] = { src, out };
    if (out !== cur) el.setAttribute(a, out);
  }
}
function i18nWalk(root) {
  if (!root) return;
  if (root.nodeType === 3) return i18nText(root);
  if (root.nodeType !== 1 || I18N_SKIP.has(root.tagName)) return;
  if (root.isContentEditable || root.hasAttribute('data-noi18n')) return;
  i18nAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && (I18N_SKIP.has(n.tagName) || n.isContentEditable || n.hasAttribute('data-noi18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let n = tw.nextNode();
  while (n) { if (n.nodeType === 3) i18nText(n); else i18nAttrs(n); n = tw.nextNode(); }
}
function i18nObserve() {
  if (I18N.obs) return;
  I18N.obs = new MutationObserver((muts) => {
    if (I18N.lang === 'ar') return;
    for (const m of muts) {
      if (m.type === 'characterData') i18nText(m.target);
      else if (m.type === 'attributes') i18nAttrs(m.target);
      else m.addedNodes.forEach((x) => i18nWalk(x));
    }
  });
  I18N.obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
}
function i18nLoad(code) {
  if (code === 'ar' || I18N_DICT[code]) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = `lang/${code}.js?m=20261209171127`;
    s.onload = () => resolve(!!I18N_DICT[code]);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}
const langInfo = (code) => LANGS.find((x) => x[0] === code) || LANGS[0];
/* تطبيق اللغة على الصفحة كلها */
async function applyLang(code, initial) {
  if (!langInfo(code) || langInfo(code)[0] !== code) code = 'ar';
  const ok = await i18nLoad(code);
  if (!ok) { if (!initial) toast('تعذّر تحميل اللغة'); code = 'ar'; }
  I18N.lang = code;
  I18N.dict = code === 'ar' ? null : I18N_DICT[code];
  I18N.cache = new Map(); I18N.phr = null; I18N.tpl = null; I18N.misses.clear();
  const info = langInfo(code);
  document.documentElement.lang = code;
  document.documentElement.dir = info[2] || 'ltr';
  document.body.classList.toggle('ltr', !info[2]);
  if (store) { if ((vc().lang || 'ar') !== code) { vc().lang = code; scheduleSave(); } }
  i18nObserve();
  i18nWalk(document.body);
  document.title = code === 'ar' ? 'حصيف' : (i18nTr('حصيف') || 'Haseef');
  if (!initial && store) { renderRail(); }
}
function langButtonHTML() {
  const cur = langInfo(I18N.lang);
  return `<button class="nav lang-nav" data-langmenu title="اللغة · Language">${icon('lang')}<span data-noi18n>${cur[1]}</span></button>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-langmenu]');
  if (!b) return;
  popMenu(b, LANGS.map(([code, name]) => ({ label: name, icon: code === I18N.lang ? 'check' : '', fn: () => applyLang(code) })));
  $('#pop').classList.add('lang-pop');
  const r = b.getBoundingClientRect(), pop = $('#pop');   // قائمة من عمودين فوق الزر
  pop.style.top = Math.max(8, r.top - pop.offsetHeight - 6) + 'px';
  const w = pop.offsetWidth, left = document.documentElement.dir === 'rtl' ? r.right - w : r.left;
  pop.style.left = clamp(left, 8, innerWidth - w - 8) + 'px';
});
{ const pm = popMenu; popMenu = function (anchor, items) { $('#pop').classList.remove('lang-pop'); return pm(anchor, items); }; }
window.__i18nMisses = () => [...I18N.misses];
