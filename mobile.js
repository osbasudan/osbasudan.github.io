'use strict';
/* حصيف على الجوال: زر «المزيد» في الشريط السفلي (سلة المحذوفات، المزامنة، اللغة)، وما لا يحتاجه الجوال */

const isPhone = () => matchMedia('(max-width: 760px)').matches;

const mRenderRail0 = renderRail;
renderRail = function () {   // eslint-disable-line no-global-assign
  mRenderRail0();
  if (!isPhone()) return;
  const nav = $('#railNav');
  if (nav && !nav.querySelector('[data-mmore]')) {
    const on = ['trash'].includes(view && view.name);
    nav.insertAdjacentHTML('beforeend', `<button class="nav ${on ? 'on' : ''}" data-mmore title="المزيد">${icon('dots')}<span>المزيد</span></button>`);
  }
};

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-mmore]');
  if (!b) return;
  e.stopPropagation();
  const trashN = store.projects.filter((p) => p.deletedAt).length;
  popMenu(b, [
    { label: 'سلة المحذوفات' + (trashN ? ` (${nf(trashN)})` : ''), icon: 'trash', fn: () => go({ name: 'trash' }) },
    { label: 'المزامنة', icon: 'cloud', fn: () => syncDialog() },
    { label: 'اللغة · Language', icon: 'lang', fn: () => setTimeout(() => {
      const r = b.getBoundingClientRect();
      popMenu(b, LANGS.map(([code, name]) => ({ label: name, icon: code === I18N.lang ? 'check' : '', fn: () => applyLang(code) })));
      const pop = $('#pop');
      pop.classList.add('lang-pop');
      pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px';
    }, 0) },
    { label: 'تعرّف على حصيف', icon: 'info', fn: () => aboutDialog() },
  ]);
  const r = b.getBoundingClientRect(), pop = $('#pop');
  pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px';
  pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left + r.width / 2 - pop.offsetWidth / 2)) + 'px';
}, true);

addEventListener('resize', () => { if (typeof store !== 'undefined' && store) renderRail(); });

/* الملخص: المحتويات درج يُفتح بزرّه ويُغلق عند اختيار قسم، دون تغيير إعداد الكمبيوتر */
document.addEventListener('click', (e) => {
  if (!isPhone() || !e.target.closest) return;
  const t = e.target.closest('.dk-bar [data-act="toc"]');
  if (t) {
    e.stopPropagation(); e.preventDefault();
    document.body.classList.toggle('m-toc');
    return;
  }
  if (document.body.classList.contains('m-toc') && (e.target.closest('.dk-toc [data-go]') || e.target.closest('.m-toc-x'))) {
    setTimeout(() => document.body.classList.remove('m-toc'), 0);
  }
}, true);
addEventListener('hashchange', () => document.body.classList.remove('m-toc'));
const mObs = new MutationObserver(() => { if (!document.querySelector('.dk')) document.body.classList.remove('m-toc'); });
mObs.observe(document.getElementById('main'), { childList: true });
