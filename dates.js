'use strict';
/* التواريخ الهجرية والميلادية
   - الهجري: التقويم الحسابي (الجدولي)، وقد يختلف يوماً أو يومين عن الرؤية.
   - الميلادي: اليولياني قبل 15 أكتوبر 1582، والغريغوري بعده (كما في كتب التاريخ).
   السنة 0 أو أقل تعني «قبل الهجرة» أو «قبل الميلاد»: 1 ق.هـ = 0، 2 ق.هـ = -1 ... */

const HM = {
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
  en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'],
  tr: ['Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'],
};
const GM = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
};
// أسماء إضافية شائعة تُقبل عند القراءة
const HM_ALT = [['المحرم'], [], ['ربيع أول', 'ربيع الاول'], ['ربيع الثاني', 'ربيع ثاني'], ['جمادى الاولى', 'جمادى الأول'], ['جمادى الثانية', 'جمادى الآخر'], [], [], [], [], ['ذي القعدة', 'ذو القعده'], ['ذي الحجة', 'ذو الحجه']];
const GM_ALT = [['كانون الثاني'], ['شباط'], ['آذار', 'اذار'], ['نيسان', 'إبريل'], ['أيار', 'ايار'], ['حزيران', 'يونيه'], ['تموز', 'يوليه'], ['آب', 'اغسطس'], ['أيلول', 'ايلول'], ['تشرين الأول'], ['تشرين الثاني'], ['كانون الأول']];
const SUF = {
  ar: { h: 'هـ', bh: 'ق.هـ', g: 'م', bg: 'ق.م' },
  en: { h: 'AH', bh: 'BH', g: 'CE', bg: 'BCE' },
  tr: { h: 'H.', bh: 'H.Ö.', g: 'M.', bg: 'M.Ö.' },
};

/* لغة كتابة التواريخ: العربية للغات العربية الخط، والتركية للتركية، والإنجليزية لغيرها */
function dLang() {
  const l = (typeof I18N !== 'undefined' && I18N.lang) || 'ar';
  return ['ar', 'ur', 'fa'].includes(l) ? 'ar' : l === 'tr' ? 'tr' : 'en';
}

/* ---------- أيام جوليان ---------- */
const isl2jdn = (y, m, d) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439;
function jdn2isl(j) {
  const y = Math.floor((30 * (j - 1948440) + 10646) / 10631);
  const m = Math.min(12, Math.ceil((j - 29 - isl2jdn(y, 1, 1)) / 29.5) + 1);
  return { y, m, d: j - isl2jdn(y, m, 1) + 1 };
}
function west2jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12), y2 = y + 4800 - a, m2 = m + 12 * a - 3;
  const greg = y > 1582 || (y === 1582 && (m > 10 || (m === 10 && d >= 15)));
  const base = d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4);
  return greg ? base - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045 : base - 32083;
}
function jdn2west(j) {
  let b, c;
  if (j >= 2299161) { const a = j + 32044; b = Math.floor((4 * a + 3) / 146097); c = a - Math.floor(146097 * b / 4); }
  else { b = 0; c = j + 32082; }
  const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
}
const toJdn = (cal, y, m, d) => (cal === 'h' ? isl2jdn(y, m, d) : west2jdn(y, m, d));
const fromJdn = (cal, j) => (cal === 'h' ? jdn2isl(j) : jdn2west(j));

function jdnRange(p) {
  const s = toJdn(p.cal, p.y, p.m || 1, p.d || 1);
  if (p.d) return [s, s];
  if (p.m) return [s, (p.m === 12 ? toJdn(p.cal, p.y + 1, 1, 1) : toJdn(p.cal, p.y, p.m + 1, 1)) - 1];
  return [s, toJdn(p.cal, p.y + 1, 1, 1) - 1];
}
/* تحويل إلى التقويم الآخر بنفس الدقة (يوم/شهر/سنة).
   السنة الهجرية تُنسب للسنة الميلادية التي بدأت فيها (1 هـ = 622 م كما في كتب التاريخ)،
   والميلادية تُنسب للهجرية التي يقع فيها منتصفها. */
function convertDate(p, cal) {
  if (p.cal === cal) return { ...p };
  const [a, b] = jdnRange(p);
  const r = fromJdn(cal, p.d || (p.cal === 'h' && !p.m) ? a : Math.floor((a + b) / 2));
  if (p.d) return { cal, y: r.y, m: r.m, d: r.d };
  if (p.m) return { cal, y: r.y, m: r.m };
  return { cal, y: r.y };
}

/* ---------- الكتابة ---------- */
function fmtYear(cal, y, lang = dLang()) {
  const s = SUF[lang] || SUF.ar;
  return y > 0 ? `${y} ${cal === 'h' ? s.h : s.g}` : `${1 - y} ${cal === 'h' ? s.bh : s.bg}`;
}
function formatDate(p, lang = dLang()) {
  const names = (p.cal === 'h' ? HM : GM)[lang] || HM.ar;
  const parts = [];
  if (p.d) parts.push(p.d);
  if (p.m) parts.push(names[p.m - 1]);
  parts.push(fmtYear(p.cal, p.y, lang));
  return parts.join(' ');
}
/* ما يقابل التاريخ في التقويم الآخر (للعرض تحت الخانة) */
function equivText(p) {
  const other = p.cal === 'h' ? 'g' : 'h';
  const [a, b] = jdnRange(p);
  const A = fromJdn(other, a), B = fromJdn(other, b);
  if (p.d) return formatDate({ cal: other, ...A });
  const s = SUF[dLang()] || SUF.ar;
  if (p.m) {
    const names = (other === 'h' ? HM : GM)[dLang()] || HM.ar;
    if (A.y === B.y) return A.m === B.m ? formatDate({ cal: other, y: A.y, m: A.m }) : `${names[A.m - 1]} – ${names[B.m - 1]} ${fmtYear(other, A.y)}`;
    return `${names[A.m - 1]} ${fmtYear(other, A.y)} – ${names[B.m - 1]} ${fmtYear(other, B.y)}`;
  }
  if (A.y === B.y) return fmtYear(other, A.y);
  if (A.y > 0 && B.y > 0) return `${A.y}–${B.y} ${other === 'h' ? s.h : s.g}`;
  if (A.y <= 0 && B.y <= 0) return `${1 - A.y}–${1 - B.y} ${other === 'h' ? s.bh : s.bg}`;
  return `${fmtYear(other, A.y)} – ${fmtYear(other, B.y)}`;
}

/* ---------- القراءة ---------- */
const normDate = (s) => String(s ?? '')
  .replace(/[٠-٩۰-۹]/g, (d) => ({ '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 }[d]))
  .replace(/[ً-ْـ]/g, '').replace(/\s+/g, ' ').trim();
let MONTH_INDEX = null;
function monthIndex() {
  if (MONTH_INDEX) return MONTH_INDEX;
  const list = [];
  const add = (name, cal, m) => list.push({ k: norm(name), cal, m });
  for (const lang of ['ar', 'en', 'tr']) {
    HM[lang].forEach((n, i) => add(n, 'h', i + 1));
    GM[lang].forEach((n, i) => add(n, 'g', i + 1));
  }
  HM_ALT.forEach((a, i) => a.forEach((n) => add(n, 'h', i + 1)));
  GM_ALT.forEach((a, i) => a.forEach((n) => add(n, 'g', i + 1)));
  list.sort((a, b) => b.k.length - a.k.length);   // الأطول أولاً: «ربيع الأول» قبل «ربيع»
  return (MONTH_INDEX = list);
}
/* يعيد {cal, y, m?, d?} أو null */
function parseDate(text, defCal) {
  let s = normDate(text);
  if (!s) return null;
  const BH = /ق\s*\.?\s*هـ?(?=$|[\s.])|قبل الهجرة|(^|[^a-z])bh(?![a-z])|h\.?\s*ö/i;
  const BG = /ق\s*\.?\s*م(?=$|[\s.])|قبل الميلاد|(^|[^a-z])bce?(?![a-z])|m\.?\s*ö/i;
  const H = /هـ|(^|[\s\d])ه(?=$|[\s.])|هجري|هجرية|(^|[^a-z])ah(?![a-z])|(^|[\s\d])h\.|hicri/i;
  const G = /(^|[\s\d])م(?=$|[\s.])|ميلادي|ميلادية|(^|[^a-z])(ce|ad)(?![a-z])|(^|[\s\d])m\.|miladi/i;
  let cal = null, before = false;
  if (BH.test(s)) { cal = 'h'; before = true; } else if (BG.test(s)) { cal = 'g'; before = true; }
  else if (H.test(s)) cal = 'h'; else if (G.test(s)) cal = 'g';

  let y, m, d;
  const iso = s.match(/^(\d{3,4})-(\d{1,2})-(\d{1,2})$/);
  const sl = s.match(/(\d+)\s*[/\-.]\s*(\d+)\s*[/\-.]\s*(\d+)/);
  if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; cal ||= 'g'; }
  else if (sl) {
    const [a, b, c] = [+sl[1], +sl[2], +sl[3]];
    if (a > 31) { y = a; m = b; d = c; } else { d = a; m = b; y = c; }
  } else {
    const ns = norm(s);
    const mon = monthIndex().find((x) => ns.includes(x.k));
    if (mon) { m = mon.m; if (!cal) cal = mon.cal; }
    const nums = (s.match(/\d+/g) || []).map(Number);
    if (mon && nums.length === 2) { d = nums[0]; y = nums[1]; }
    else if (nums.length === 1) y = nums[0];
    else return null;
  }
  cal ||= defCal;
  if (!cal || !y || (m && (m < 1 || m > 12)) || (d && (d < 1 || d > (cal === 'h' ? 30 : 31)))) return null;
  if (before) y = 1 - y;
  const p = { cal, y };
  if (m) p.m = m;
  if (d) p.d = d;
  return p;
}
