'use strict';
/* المزامنة بين الأجهزة عبر مجلد سحابي (OneDrive أو Google Drive أو Dropbox).
   البرنامج يحفظ بياناته وملفات كتبه في المجلد المختار، وخدمة السحابة تنقلها إلى أجهزتك الأخرى.
   - قبل كل حفظ يتأكد البرنامج أن جهازاً آخر لم يغيّر الملف؛ فإن غيّره سأل المستخدم (syncConflict).
   - كل 20 ثانية يفحص وصول تغييرات من جهاز آخر، فيحدّث الصفحة إن لم يكن المستخدم في منتصف عمل. */

const SYNC = { info: null, timer: null, asking: false };
const syncOn = () => !!(SYNC.info && SYNC.info.synced);

function syncButtonHTML() {
  if (!api.has('sync_info')) return '';
  const st = SYNC.info ? (SYNC.info.missing ? 'warn' : SYNC.info.synced ? 'on' : '') : '';
  return `<button class="nav sync-nav" data-sync title="المزامنة بين أجهزتك">${icon('cloud')}<span>المزامنة</span><i class="sync-dot ${st}"></i></button>`;
}

async function syncRefresh() {
  if (!api.has('sync_info')) return null;
  try { SYNC.info = JSON.parse(await pywebview.api.sync_info()); } catch { SYNC.info = null; }
  return SYNC.info;
}

/* بعد بدء البرنامج */
async function syncBoot() {
  const info = await syncRefresh();
  if (!info) return;
  renderRail();
  if (info.missing) {
    modal({
      title: 'مجلد المزامنة غير متاح',
      body: `<p>لم يُعثر على مجلد المزامنة:</p><p class="sync-path" dir="ltr" data-noi18n>${esc(info.missing)}</p>
        <p class="hint">تعمل الآن على نسخة هذا الجهاز وحده. تأكّد أن Google Drive يعمل وأن المجلد موجود، ثم أعد تشغيل حصيف. ما تكتبه الآن لا يصل إلى أجهزتك الأخرى.</p>`,
      size: 'small', buttons: [{ label: 'حسناً', value: 'ok', cls: 'primary' }],
    });
  } else if (info.other) {
    toast(`حصيف مفتوح أيضاً على جهاز «${info.other}». أغلقه هناك حتى لا تتعارض التعديلات.`, 9000);
  }
  if (info.synced) syncStartPoll();
}

function syncStartPoll() {
  clearInterval(SYNC.timer);
  SYNC.timer = setInterval(syncCheck, 20000);
}

/* هل وصلت تغييرات من جهاز آخر؟ */
async function syncCheck() {
  if (!syncOn() || SYNC.asking) return;
  let changed = false;
  try { changed = await pywebview.api.sync_poll(); } catch { return; }
  if (!changed) return;
  const st = $('#saveState') && $('#saveState').dataset.s;
  const busy = st === 'saving' || !$('#modalBack').hidden || (document.activeElement && document.activeElement.matches('input, textarea, [contenteditable="true"], [contenteditable=""]'));
  if (st === 'saving') return syncConflict();      // تعديلات لم تُحفظ بعد: يُسأل المستخدم عند الحفظ
  if (!busy) return syncReloadData();
  toast('وصلت تغييرات من جهاز آخر', { ms: 12000, action: { label: 'حدّث الآن', fn: syncReloadData } });
}

/* إعادة تحميل البيانات من الملف (تحفظ الصفحة الحالية والتبويبات في الملف نفسه، فتعود كما كانت) */
function syncReloadData() {
  clearTimeout(saveTimer);
  toast('جارٍ تحديث بياناتك من جهازك الآخر…');
  setTimeout(() => location.reload(), 300);
}

/* الحفظ وجد الملف قد تغيّر من جهاز آخر */
async function syncConflict() {
  if (SYNC.asking) return;
  if (!$('#modalBack').hidden) {   // نافذة أخرى مفتوحة: نسأل بعد إغلاقها
    setSaveState('error');
    clearTimeout(SYNC.later);
    SYNC.later = setTimeout(syncConflict, 1500);
    return;
  }
  SYNC.asking = true;
  setSaveState('error');
  const r = await modal({
    title: 'تغيّرت بياناتك من جهاز آخر',
    body: `<p>حُفظت تعديلات من جهاز آخر بعد آخر تحديث هنا، ولهذا الجهاز تعديلات لم تُحفظ بعد.</p>
      <p class="hint">«ادمج» تُبقي تعديلات الجهازين؛ وإن عُدّل الكتاب أو الملخص نفسه على الجهازين فالأحدث يغلب. «اعتمد نسخة الجهاز الآخر» تترك تعديلات هذا الجهاز الأخيرة، و«احتفظ بنسختي» تكتب فوق تعديلات الجهاز الآخر. وفي كل حال تبقى على هذا الجهاز نسخة احتياطية مما استُبدل.</p>`,
    noEnter: true,
    buttons: [{ label: 'ادمج', value: 'merge', cls: 'primary' }, { label: 'اعتمد نسخة الجهاز الآخر', value: 'theirs', cls: 'ghost' }, { label: 'احتفظ بنسختي', value: 'mine', cls: 'ghost' }],
  });
  SYNC.asking = false;
  if (r === 'merge') return syncMerge();
  if (r === 'theirs') {
    try { await pywebview.api.sync_backup(JSON.stringify(store)); } catch { /* */ }
    return syncReloadData();
  }
  if (r === 'mine') {
    try { await pywebview.api.save(JSON.stringify(store), true); setSaveState('saved'); toast('حُفظت نسختك'); } catch (err) { setSaveState('error'); toast('تعذّر الحفظ: ' + err, 5000); }
    return;
  }
  setSaveState('error');   // أُغلق السؤال: يُعاد عند الحفظ التالي
}

/* الدمج: لكل كتاب أو ملخص تُؤخذ النسخة الأحدث تعديلاً (updated)، وما أُضيف على أي جهاز يبقى. الإعدادات من هذا الجهاز. */
async function syncMerge() {
  try {
    await pywebview.api.sync_backup(JSON.stringify(store));
    const theirs = normalizeStore(JSON.parse(await pywebview.api.load()));   // تُعدّ بعدها النسخة المعروفة، فيمر الحفظ
    const mine = new Map(store.projects.map((p) => [p.id, p]));
    const seen = new Set();
    const out = theirs.projects.map((t) => {
      seen.add(t.id);
      const m = mine.get(t.id);
      return m && (m.updated || 0) >= (t.updated || 0) ? m : t;
    });
    store.projects.forEach((m) => { if (!seen.has(m.id)) out.push(m); });
    store.projects = out;
    await saveNow();
    toast('دُمجت تعديلات الجهازين');
    clearTimeout(saveTimer);
    setTimeout(() => location.reload(), 600);
  } catch (err) { setSaveState('error'); toast('تعذّر الدمج: ' + err, 6000); }
}

const syncWhen = (ms) => (ms ? `${gregText(ms)} · ${new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : '');
const syncCounts = (x) => [x.books != null ? booksWord(x.books) : '', x.projects ? `${nf(x.projects)} في المكتب` : ''].filter(Boolean).join('، ');

async function syncDialog() {
  const info = await syncRefresh();
  if (!info) return;
  renderRail();
  if (info.synced) {
    const r = await modal({
      title: 'المزامنة مفعّلة',
      body: `<div class="sync-box">${icon('cloud')}<div><p>بياناتك وملفات كتبك محفوظة في:</p>
        <p class="sync-path" dir="ltr" data-noi18n>${esc(info.dir)}</p>
        <p class="hint">ينقلها Google Drive إلى أجهزتك الأخرى. على كل جهاز: ثبّت حصيف وGoogle Drive بالحساب نفسه، ثم اضغط «المزامنة» ثم «اربط بـ Google Drive».</p>
        <p class="hint">هذا الجهاز: <span dir="ltr" data-noi18n>${esc(info.device)}</span>. لا تفتح البرنامج على جهازين في الوقت نفسه.</p></div></div>`,
      buttons: [{ label: 'تم', value: 'ok', cls: 'primary' }, { label: 'أوقف المزامنة', value: 'stop', cls: 'ghost' }],
    });
    if (r === 'stop' && await confirmBox('إيقاف المزامنة؟', 'تبقى على هذا الجهاز نسخة من أحدث بياناتك، ولا تصله تعديلات أجهزتك الأخرى بعد الآن.', 'أوقف')) {
      await saveNow();
      await pywebview.api.sync_stop();
      toast('أُوقفت المزامنة');
      setTimeout(() => location.reload(), 500);
    }
    return;
  }
  const clouds = info.clouds || [];
  const intro = '<p>يحفظ حصيف بياناتك وملفات كتبك في مجلد خاص به على Google Drive اسمه «⁨Haseef - حصيف⁩»، فتصل إلى كل جهاز سجّلت فيه الدخول بحساب Google نفسه.</p>';
  const missing = info.missing ? `<p class="hint warn">مجلد المزامنة السابق غير متاح: <span dir="ltr" data-noi18n>${esc(info.missing)}</span></p>` : '';
  const pickBtn = `<button type="button" class="sync-opt sync-other" data-cloud="pick">${icon('open')}<span><b>مجلد آخر…</b><small>أي مجلد متزامن آخر</small></span></button>`;
  const onOpen = () => {
    $('#modalBody').onclick = (e) => {
      const b = e.target.closest('[data-cloud]');
      if (b) modal.close(b.dataset.cloud);
    };
  };
  let r;
  if (!clouds.length) {   // Google Drive للكمبيوتر غير مثبّت أو لم يُسجَّل فيه الدخول
    r = await modal({
      title: 'المزامنة عبر Google Drive',
      body: `<div class="sync-box">${icon('cloud')}<div>${intro}${missing}
        <p><b>لم أجد Google Drive على هذا الجهاز.</b></p>
        <ol class="sync-steps"><li>نزّل تطبيق Google Drive للكمبيوتر وثبّته.</li><li>سجّل الدخول فيه بحساب Google، وهو الإيميل نفسه على كل أجهزتك.</li><li>عد إلى «المزامنة» واضغط «اربط بـ Google Drive».</li></ol>
        <div class="sync-opts">${pickBtn}</div></div></div>`,
      noEnter: true, onOpen,
      buttons: [{ label: 'نزّل Google Drive', value: 'download', cls: 'primary' }, { label: 'تحقّق مرة أخرى', value: 'again', cls: 'ghost' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    });
    if (r === 'download') { try { await pywebview.api.sync_open_download(); } catch { /* */ } return; }
    if (r === 'again') return syncDialog();
  } else {
    r = await modal({
      title: 'المزامنة عبر Google Drive',
      body: `<div class="sync-box">${icon('cloud')}<div>${intro}${missing}
        <div class="sync-opts">${clouds.map((c, i) => `<button type="button" class="sync-opt" data-cloud="${i}">${icon('cloud')}<span><b>اربط بـ Google Drive</b><small dir="ltr" data-noi18n>${esc(c.target)}</small>${c.ready === false ? '<em class="sync-warn">تطبيق Google Drive متوقف على هذا الجهاز</em>' : ''}</span></button>`).join('')}${pickBtn}</div>
        <p class="hint">على جهازك الآخر: ثبّت حصيف وGoogle Drive وسجّل الدخول بالحساب نفسه، ثم اضغط هنا «اربط بـ Google Drive»، فيجد حصيف مجلده ويعتمد بياناتك.</p></div></div>`,
      buttons: [{ label: 'إلغاء', value: null, cls: 'ghost' }], onOpen,
    });
  }
  if (r == null) return;
  if (r !== 'pick' && clouds[+r].ready === false) {
    const go2 = await modal({
      title: 'Google Drive غير جاهز على هذا الجهاز',
      body: `<p>تطبيق Google Drive متوقف، فما يُحفظ في مجلده لن يصل إلى أجهزتك الأخرى حتى يعمل.</p>
        <p class="hint">افتح Google Drive من قائمة ابدأ وسجّل الدخول بحساب Google، وهو الإيميل نفسه على كل أجهزتك، ثم عد إلى «المزامنة».</p>`,
      size: 'small', noEnter: true,
      buttons: [{ label: 'حسناً، سأفتحه أولاً', value: null, cls: 'primary' }, { label: 'تابع على أي حال', value: 'go', cls: 'ghost' }],
    });
    if (go2 !== 'go') return;
  }
  let target;
  try {
    if (r === 'pick') { const x = await pywebview.api.sync_choose(); if (!x) return; target = JSON.parse(x); }
    else target = JSON.parse(await pywebview.api.sync_inspect(clouds[+r].path));
  } catch (err) { toast('تعذّر فتح المجلد: ' + err, 5000); return; }
  await syncConnect(target);
}

async function syncConnect(t) {
  if (t.same) return toast('هذا هو مجلد بياناتك الحالي');
  let mode = 'move';
  const here = `${booksWord(books().length)}، ${nf(live().filter((p) => p.type !== 'books').length)} في المكتب`;
  if (t.hasData && !t.bad) {
    const r = await modal({
      title: 'في هذا المجلد بيانات حصيف',
      body: `<p class="sync-path" dir="ltr" data-noi18n>${esc(t.path)}</p>
        <div class="sync-cmp"><div><b>في المجلد</b><span>${syncCounts(t)}</span><small>آخر تعديل: ${syncWhen(t.at)}</small></div>
        <div><b>على هذا الجهاز</b><span>${here}</span></div></div>
        <p class="hint">إن كان هذا جهازك الثاني فاعتمد البيانات الموجودة في المجلد. يُحفظ ما على هذا الجهاز نسخةً احتياطية.</p>`,
      noEnter: true,
      buttons: [{ label: 'اعتمد بيانات المجلد', value: 'use', cls: 'primary' }, { label: 'استبدلها ببيانات هذا الجهاز', value: 'move', cls: 'ghost' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    });
    if (!r) return;
    mode = r;
    if (mode === 'move' && !(await confirmBox('استبدال بيانات المجلد؟', 'تحل بيانات هذا الجهاز محل الموجودة في المجلد، وتصل إلى أجهزتك الأخرى. تبقى نسخة احتياطية من البيانات المستبدلة على هذا الجهاز.', 'استبدل'))) return;
  } else {
    const r = await modal({
      title: 'تفعيل المزامنة',
      body: `<p>ستُنقل بياناتك (${here}) وملفات كتبك إلى:</p><p class="sync-path" dir="ltr" data-noi18n>${esc(t.path)}</p>
        <p class="hint">على جهازك الآخر: ثبّت حصيف وGoogle Drive وسجّل الدخول بالحساب نفسه، ثم اضغط «المزامنة» ثم «اربط بـ Google Drive».</p>`,
      size: 'small', buttons: [{ label: 'فعّل المزامنة', value: 'ok', cls: 'primary' }, { label: 'إلغاء', value: null, cls: 'ghost' }],
    });
    if (r !== 'ok') return;
  }
  if (mode === 'move') await saveNow();
  try { await pywebview.api.sync_apply(t.path, mode); } catch (err) { toast('تعذّر تفعيل المزامنة: ' + err, 6000); return; }
  toast('فُعّلت المزامنة');
  clearTimeout(saveTimer);
  setTimeout(() => location.reload(), 500);
}

document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('[data-sync]')) syncDialog();
});
