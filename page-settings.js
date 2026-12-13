/* مساري — الإعدادات والنسخ الاحتياطي */
'use strict';
(() => {
const A = M.actions;
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const TYPES = ['challenge', 'task', 'session', 'journal', 'lesson', 'brand', 'project', 'post', 'job', 'career', 'cv', 'client', 'deal', 'expense', 'review', 'designReview', 'chat'];

const Backup = M.Backup = {
  toDataURL: (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); }),
  fromDataURL(u) {
    const [head, data] = u.split(','), bin = atob(data), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: (head.match(/data:([^;]*)/) || [])[1] || 'application/octet-stream' });
  },
  async build(withFiles = true) {
    const items = [...S.items.values()];
    const files = [];
    if (withFiles) {
      const used = new Set(items.flatMap(i => i.files || []));
      for (const f of await DB.all('files')) if (used.has(f.id)) files.push({ id: f.id, name: f.name, type: f.type, size: f.size, createdAt: f.createdAt, data: await Backup.toDataURL(f.blob) });
    }
    return { app: 'masari', format: 1, version: M.VERSION, exportedAt: new Date().toISOString(), settings: S.settings, meta: S.meta, items, files };
  },
  validate(d) {
    if (!d || d.app !== 'masari' || d.format !== 1 || !Array.isArray(d.items)) throw new Error('هذا ليس ملف نسخة احتياطية من «مساري».');
    if (d.items.some(i => !i || typeof i.id !== 'string' || !TYPES.includes(i.type))) throw new Error('الملف تالف أو يحوي عناصر غير معروفة.');
    /* المعرفات تدخل في خصائص HTML، فنرفض أي محرف غير متوقع */
    const ok = (s) => /^[\w-]+$/.test(s);
    if (d.items.some(i => !ok(i.id) || (i.files || []).some(f => !ok(String(f)))) || (d.files || []).some(f => !ok(f.id) || !String(f.data).startsWith('data:'))) throw new Error('الملف يحوي قيمًا غير صالحة.');
    return d;
  },
  async snapshot(label) {
    const data = await Backup.build(false);
    await DB.put('snapshots', { id: U.uid(), at: Date.now(), label, data });
    const all = (await DB.all('snapshots')).sort((a, b) => b.at - a.at);
    for (const s of all.slice(5)) await DB.del('snapshots', s.id);
  },
  async restore(d, mode) {
    Backup.validate(d);
    /* نفك الملفات كلها أولًا، فإن فشل أحدها لا يتغير شيء */
    const files = (d.files || []).map(f => ({ id: f.id, name: f.name, type: f.type, size: f.size, createdAt: f.createdAt, blob: Backup.fromDataURL(f.data) }));
    await Backup.snapshot('تلقائية قبل الاستيراد');
    if (files.length) await DB.put('files', ...files);
    let items = d.items;
    if (mode === 'merge') items = items.filter(i => { const cur = S.items.get(i.id); return !cur || (i.updatedAt || 0) > (cur.updatedAt || 0); });
    if (mode === 'replace') { const keep = new Set(d.items.map(i => i.id)); for (const id of [...S.items.keys()]) if (!keep.has(id)) await S.remove(id); }
    if (items.length) await DB.put('items', ...items);
    items.forEach(i => S.items.set(i.id, i));
    if (mode === 'replace') { if (d.settings) await S.saveSettings({ ...d.settings }); if (d.meta) await S.saveMeta(d.meta); }
    await M.seed();
    return items.length;
  },
};
const DB = M.DB;

A.exportData = async () => {
  UI.toast('أجهز النسخة…');
  const data = await Backup.build(true);
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const ok = await UI.saveBlob(blob, `masari-backup-${U.today()}.json`);
  if (ok) { await S.saveSettings({ lastBackup: U.today() }); M.render(); UI.toast('احفظي الملف في «الملفات» أو iCloud Drive.', 'good'); }
};
A.copyBackup = async () => { const d = await Backup.build(false); UI.copy(JSON.stringify(d)); };
A.snapshotNow = async () => { await Backup.snapshot('يدوية'); UI.toast('حُفظت نسخة داخل التطبيق', 'good'); M.render(); };
async function askImport(text) {
  let d;
  try { d = Backup.validate(JSON.parse(text)); }
  catch (e) { return UI.toast(e instanceof SyntaxError ? 'الملف ليس JSON صالحًا.' : e.message, 'bad'); }
  const m = UI.modal('استيراد نسخة', `<p>نسخة بتاريخ ${U.esc(String(d.exportedAt).slice(0, 10))}: ${d.items.length} عنصرًا و${(d.files || []).length} ملفًا.</p>
    <p class="muted">«دمج» يضيف الجديد ويحدث الأقدم دون حذف. «استبدال» يجعل البيانات مطابقة للملف. تُحفظ نسخة تلقائية قبل أي منهما.</p>
    <div class="row end"><button class="btn ghost" data-act="closeModal">إلغاء</button><button class="btn danger" id="imp-replace">استبدال</button><button class="btn" id="imp-merge">دمج</button></div>`);
  const run = (mode) => async () => {
    UI.close();
    try { const n = await Backup.restore(d, mode); M.applyTheme(); M.Timer.load(); M.render(); UI.toast(`اكتمل الاستيراد: ${n} عنصرًا`, 'good'); }
    catch (e) { console.error(e); UI.toast('تعذر الاستيراد. لم تُحذف بياناتك.', 'bad'); }
  };
  m.querySelector('#imp-merge').onclick = run('merge');
  m.querySelector('#imp-replace').onclick = run('replace');
}
M.changes.importFile = async (el) => { const f = el.files[0]; el.value = ''; if (f) askImport(await f.text()); };
A.importPaste = () => UI.form({ title: 'استيراد من نص', submit: 'متابعة', fields: [{ k: 't', label: 'الصقي محتوى النسخة', type: 'textarea', rows: 8, required: true }], onSave: (v) => setTimeout(() => askImport(v.t)) });
A.snapRestore = async (el) => {
  if (!(await UI.confirm('ستعود البيانات إلى حالة هذه النسخة. تُحفظ نسخة من الحالة الحالية أولًا.', 'استعيدي'))) return;
  const s = await DB.get('snapshots', el.dataset.id);
  await Backup.restore(s.data, 'replace'); M.render(); UI.toast('استُعيدت النسخة', 'good');
};
A.wipe = () => UI.form({ title: 'حذف كل البيانات', submit: 'احذفي نهائيًا', fields: [{ k: 't', label: 'هذا لا يمكن التراجع عنه. اكتبي كلمة «حذف» للتأكيد', required: true, wide: true }],
  onSave: async (v) => {
    if (v.t !== 'حذف') return UI.toast('لم يُحذف شيء.');
    for (const s of ['items', 'kv', 'files', 'snapshots']) await DB.clear(s);
    try { localStorage.removeItem('masari.timer'); } catch (e) {}
    S.items.clear(); S.settings = { ...S.settings, name: '', goals: '', messages: '', incomeGoal: 0, lastBackup: '' }; S.meta = {};
    await M.seed(); M.applyTheme(); UI.toast('حُذفت البيانات.');
  } });

/* تذكير تقويمي مجاني بدل الإشعارات التي تحتاج خادمًا */
A.ics = async () => {
  const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  const stamp = U.ymd(d).replace(/-/g, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//masari//AR', 'BEGIN:VEVENT', 'UID:masari-weekly@local', `DTSTAMP:${stamp}T000000Z`, `DTSTART:${stamp}T190000`, 'DURATION:PT30M', 'RRULE:FREQ=WEEKLY;BYDAY=FR',
    'SUMMARY:مساري: المراجعة الأسبوعية', 'DESCRIPTION:راجعي أسبوعك وصدّري نسخة احتياطية', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:المراجعة الأسبوعية', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  await UI.saveBlob(new Blob([ics], { type: 'text/calendar' }), 'masari-friday.ics');
};
A.persist = async () => {
  const ok = await navigator.storage?.persist?.().catch(() => false);
  UI.toast(ok ? 'منح المتصفح التخزين الدائم.' : 'لم يمنحه المتصفح. ثبتي التطبيق على الشاشة الرئيسية وصدّري نسخًا دورية.');
  M.render();
};
M.status = { persisted: null, offline: false };

M.pages.prefs = () => {
  const s = S.settings;
  const field = (k, label, type = 'text', extra = '') => `<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" type="${type}" data-set="${k}" value="${U.esc(s[k])}" ${extra}></div>`;
  const num = (k, label, min, max) => field(k, label, 'number', `min="${min}" max="${max}" inputmode="numeric"`);
  setTimeout(async () => {
    const list = (await DB.all('snapshots')).sort((a, b) => b.at - a.at), box = document.getElementById('snaps');
    if (box) box.innerHTML = list.length ? `<ul class="mini">${list.map(x => `<li><span>${U.fmt(U.ymd(new Date(x.at)))} ${new Date(x.at).toTimeString().slice(0, 5)} · ${U.esc(x.label)}</span><button class="btn small ghost" data-act="snapRestore" data-id="${x.id}">استعادة</button></li>`).join('')}</ul>` : '<p class="muted">لا توجد نسخ داخلية بعد.</p>';
  });
  return `${UI.head('الإعدادات والنسخ الاحتياطي', 'التغييرات تُحفظ فور إدخالها.')}
    <section class="card"><h2>النسخ الاحتياطي</h2>
      <p class="note">بياناتك محفوظة في هذا المتصفح على هذا الجهاز فقط. حذف بيانات الموقع من Safari أو ضياع الجهاز يمحوها، والملف المصدّر هو ضمانك الوحيد.</p>
      <p>آخر تصدير: <b>${s.lastBackup ? U.fmt(s.lastBackup, { day: 'numeric', month: 'long', year: 'numeric' }) : 'لم يتم بعد'}</b></p>
      <div class="row"><button class="btn" data-act="exportData">تصدير كل البيانات (JSON)</button>
        <label class="btn ghost file-btn">استيراد نسخة<input type="file" accept=".json,application/json" data-change="importFile"></label>
        <button class="btn ghost" data-act="snapshotNow">حفظ نسخة داخل التطبيق</button></div>
      <div class="row"><button class="link" data-act="copyBackup">نسخ البيانات كنص (دون الملفات)</button><button class="link" data-act="importPaste">استيراد من نص</button></div>
      <div class="grid-form">${`<div class="field"><label for="s-backupDays">ذكريني بالنسخ كل</label><select id="s-backupDays" data-set="backupDays">${UI.options({ 3: '3 أيام', 7: 'أسبوع', 14: 'أسبوعين', 30: 'شهر', 0: 'لا تذكير' }, s.backupDays)}</select></div>`}</div>
      <h3>نسخ داخل التطبيق (آخر 5)</h3><p class="muted">تفيد للتراجع عن خطأ، ولا تحمي من ضياع الجهاز.</p><div id="snaps"></div>
    </section>
    <section class="card"><h2>أنا وأهدافي</h2><div class="grid-form">
      ${field('name', 'اسمي')}${field('currency', 'العملة')}${field('workStart', 'بداية العمل', 'time')}${field('workEnd', 'نهاية العمل', 'time')}
      ${field('incomeGoal', 'هدف الدخل الشهري', 'number', 'min="0" inputmode="decimal"')}${num('maxToday', 'أقصى مهام ظاهرة لليوم', 1, 15)}
      <div class="field wide"><label for="s-goals">أهدافي</label><textarea id="s-goals" data-set="goals" rows="3">${U.esc(s.goals)}</textarea></div>
      <fieldset class="field wide"><legend>أيام العمل</legend><div class="checks">${DAYS.map((d, i) => `<label class="check"><input type="checkbox" data-change="workDay" value="${i}" ${s.workDays.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></fieldset>
    </div></section>
    <section class="card"><h2>المظهر والمؤقت</h2><div class="grid-form">
      <div class="field"><label for="s-theme">الوضع</label><select id="s-theme" data-set="theme">${UI.options({ auto: 'حسب الجهاز', light: 'فاتح', dark: 'داكن' }, s.theme)}</select></div>
      <div class="field"><label for="s-weekStart">بداية الأسبوع</label><select id="s-weekStart" data-set="weekStart">${UI.options({ 6: 'السبت', 0: 'الأحد', 1: 'الاثنين' }, s.weekStart)}</select></div>
      ${num('focusMin', 'دقائق التركيز', 1, 180)}${num('breakMin', 'دقائق الراحة', 1, 60)}
      <label class="check wide"><input type="checkbox" data-set="sound" ${s.sound ? 'checked' : ''}><span>صوت عند انتهاء الجلسة (والتطبيق مفتوح)</span></label>
      <div class="field wide"><label for="s-messages">رسائلي التحفيزية (سطر لكل رسالة)</label><textarea id="s-messages" data-set="messages" rows="3">${U.esc(s.messages)}</textarea></div>
    </div></section>
    <section class="card"><h2>التثبيت والتذكير والتخزين</h2>
      <h3>الإضافة إلى الشاشة الرئيسية في iPad</h3>
      <ol><li>افتحي رابط التطبيق في Safari.</li><li>اضغطي زر المشاركة.</li><li>اختاري «إضافة إلى الشاشة الرئيسية» ثم «إضافة».</li><li>استخدمي التطبيق من الأيقونة فقط. بياناتها منفصلة عن بيانات علامة تبويب Safari.</li></ol>
      <p>العمل دون إنترنت: <b>${M.status.offline ? 'جاهز على هذا الجهاز' : 'غير مفعّل هنا'}</b> · التخزين الدائم: <b>${M.status.persisted ? 'ممنوح' : 'غير ممنوح'}</b> · الحفظ: <b>${DB.mode === 'idb' ? 'IndexedDB' : 'مؤقت فقط!'}</b></p>
      <div class="row">${M.status.persisted ? '' : '<button class="btn ghost" data-act="persist">اطلبي التخزين الدائم</button>'}<button class="btn ghost" data-act="ics">أضيفي تذكير الجمعة إلى التقويم</button></div>
      <p class="muted">لا يرسل التطبيق إشعارات وهو مغلق، لأن ذلك يحتاج خادمًا. تذكير التقويم يعوض ذلك.</p>
    </section>
    <section class="card"><h2>منطقة الحذف</h2><button class="btn danger" data-act="wipe">حذف كل البيانات</button><p class="muted">الإصدار ${M.VERSION}</p></section>`;
};
M.changes.workDay = async () => { await S.saveSettings({ workDays: [...document.querySelectorAll('[data-change=workDay]:checked')].map(x => +x.value) }); };
})();
