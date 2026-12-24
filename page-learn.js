/* مساري — مسارات التعلم والهوية البصرية */
'use strict';
(() => {
const C = M.C, A = M.actions;
const STATUS = { todo: 'لم يبدأ', doing: 'قيد التعلم', done: 'مكتمل' };
const log = (item) => [...new Set([...(item.activity || []), U.today()])];

const lessonFields = [
  { k: 'title', label: 'اسم الدرس', required: true, wide: true },
  { k: 'track', label: 'المسار', type: 'select', options: C.tracks },
  { k: 'level', label: 'المستوى', type: 'select', options: C.levels },
  { k: 'desc', label: 'وصف قصير', type: 'textarea', rows: 2 },
  { k: 'goal', label: 'الهدف التعليمي', type: 'textarea', rows: 2 },
  { k: 'url', label: 'رابط المصدر (يوتيوب أو موقع)', type: 'url', wide: true, ph: 'https://' },
  { k: 'exercise', label: 'التمرين العملي', type: 'textarea', rows: 2 },
  { k: 'status', label: 'حالة الدرس', type: 'select', options: STATUS },
  { k: 'mastery', label: 'نسبة الإتقان', type: 'range' },
  { k: 'notes', label: 'ملاحظاتي', type: 'textarea' },
];
async function saveLesson(old, v) {
  const done = v.status === 'done';
  const changed = !old || ['status', 'mastery', 'notes'].some(k => old[k] !== v[k]);
  await S.save('lesson', { ...old, ...v, doneDate: done ? (old?.doneDate || U.today()) : '', activity: old && changed ? log(old) : old?.activity || [] });
  if (done && old?.status !== 'done') UI.confetti();
  if (done && old?.status !== 'done') UI.toast('أكملتِ درسًا. طبقي تمرينه إن لم تفعلي.', 'good');
}
function editLesson(id, preset) {
  const old = id ? S.get(id) : null;
  UI.form({ title: old ? 'تعديل الدرس' : 'درس جديد', fields: lessonFields, values: old || preset, onSave: (v) => saveLesson(old, v),
    onDelete: old ? () => S.removeWithUndo(id, 'الدرس') : null });
}
A.lessonAdd = () => editLesson(null, { track: M.state.track || 'path', level: M.state.level || 'beg', status: 'todo', mastery: 0 });
A.lessonEdit = (el) => editLesson(el.dataset.id);
A.lessonStart = async (el) => { const l = S.get(el.dataset.id); await saveLesson(l, { ...l, status: 'doing' }); M.render(); };
A.lessonDone = (el) => {
  const l = S.get(el.dataset.id);
  UI.form({ title: 'إكمال: ' + l.title, fields: [{ k: 'mastery', label: 'كم تقدرين إتقانك؟', type: 'range', wide: true }, { k: 'notes', label: 'ما الذي تعلمتِه؟', type: 'textarea' }],
    values: { mastery: l.mastery || 60, notes: l.notes }, submit: 'سجلي كمكتمل', onSave: (v) => saveLesson(l, { ...l, ...v, status: 'done' }) });
};
A.lessonTask = async (el) => {
  const l = S.get(el.dataset.id);
  await M.Tasks.save(null, { title: 'تمرين: ' + l.title, notes: l.exercise, date: U.today(), priority: 'med', category: 'learn' });
  UI.toast('أُضيف التمرين إلى مهام اليوم', 'good'); M.render();
};
A.lessonTaskN = async (el) => {
  const l = S.get(el.dataset.id), t = (l.tasks || [])[+el.dataset.i]; if (!t) return;
  await M.Tasks.save(null, { title: 'واجب: ' + t.slice(0, 60), notes: t + '\n(من درس: ' + l.title + ')', date: U.today(), priority: 'med', category: 'design' });
  UI.toast('أُضيف الواجب إلى مهام اليوم', 'good'); M.render();
};
A.track = (el) => { M.state.track = el.dataset.id; M.state.level = ''; M.render(); };

M.pages.learn = () => {
  const track = M.state.track in C.tracks ? M.state.track : 'path';
  const all = S.list('lesson', l => l.track === track);
  const list = all;
  const cards = Object.entries(C.tracks).map(([k, name]) => {
    const ls = S.list('lesson', l => l.track === k), d = ls.filter(l => l.status === 'done').length;
    return `<button class="track ${k === track ? 'on' : ''}" data-act="track" data-id="${k}" aria-pressed="${k === track}"><b>${name}</b><span>${d} من ${ls.length}</span>${UI.bar(U.pct(d, ls.length))}</button>`;
  }).join('');
  const next = all.find(l => l.status === 'doing') || all.find(l => l.status !== 'done');
  return `${UI.head('مسارات التعلم', 'فيديو واحد، ثم واجب تنفذينه بنفسك. خطوة خطوة، بلا استعجال.', '<button class="btn" data-act="lessonAdd">+ درس</button>')}
    <div class="tracks">${cards}</div>
    <p class="note">كل قسم فيه فيديو واحد يكفي للبدء (والباقي بدائل)، وواجب تنفذينه. اخترت فيديوهات لمصممين يطبقون العمل بأنفسهم، ومعظمها بالإنجليزية: افتحي الفيديو ثم ⚙ ← الترجمة ← ترجمة تلقائية ← العربية. اخترتها من عناوين نتائج بحث يوتيوب ولم أشاهدها، فلا أضمن مدتها ولا جودتها. إن لم يعجبك فيديو أو لم يفتح فاستخدمي «تعديل» أو رابط البحث.</p>
    ${next ? `<div class="banner soft"><span>خطوتك التالية: <b>${U.esc(next.title)}</b></span><button class="btn small ghost" data-act="lessonTask" data-id="${next.id}">أضيفي تمرينها لليوم</button></div>` : ''}
    <div class="list">${list.length ? list.map(l => `<article class="card lesson">
      <header><h3>${U.esc(l.title)}</h3>${UI.chip(STATUS[l.status], l.status === 'done' ? 'good' : l.status === 'doing' ? 'warn' : '')}</header>
      <p>${U.esc(l.desc)}</p>
      ${l.goal ? `<p><b>الهدف:</b> ${U.esc(l.goal)}</p>` : ''}
      ${l.exercise ? `<p class="exercise"><b>الواجب:</b> ${U.esc(l.exercise)}</p>` : ''}
      ${(l.res || []).length ? `<div class="res"><h4>شاهدي (فيديو واحد يكفي للبدء)</h4><ul>${l.res.map(r => U.safeUrl(r[2]) ? `<li><span class="chip">${C.resKinds[r[0]] || 'مصدر'}</span> <a class="link" href="${U.esc(U.safeUrl(r[2]))}" target="_blank" rel="noopener noreferrer">${U.esc(r[1])} ↗</a></li>` : '').join('')}</ul></div>` : ''}
      ${(l.guide || []).length ? `<details class="guide" ${l.status === 'doing' ? 'open' : ''}><summary>الدليل المكتوب</summary>${l.guide.map(g => `<h4>${U.esc(g[0])}</h4><ul>${g[1].map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`).join('')}</details>` : ''}
      ${(l.tasks || []).length ? `<div class="res"><h4>واجبات (أضيفيها لمهامك)</h4><ul>${l.tasks.map((t, i) => `<li><span>${U.esc(t)}</span> <button class="btn small ghost" data-act="lessonTaskN" data-id="${l.id}" data-i="${i}">أضيفي الواجب</button></li>`).join('')}</ul></div>` : ''}
      ${l.notes ? `<p class="muted"><b>ملاحظاتي:</b> ${U.esc(l.notes)}</p>` : ''}
      <div class="mastery"><span>الإتقان ${+l.mastery}%</span>${UI.bar(l.mastery)}</div>
      <div class="row">
        ${UI.link(l.url, 'رابطي الإضافي') || `<button class="link" data-act="lessonEdit" data-id="${l.id}">+ أضيفي رابطًا</button>`}
        <span class="grow"></span>
        ${l.status === 'todo' ? `<button class="btn small ghost" data-act="lessonStart" data-id="${l.id}">بدأت</button>` : ''}
        ${l.status !== 'done' ? `<button class="btn small" data-act="lessonDone" data-id="${l.id}">أكملته</button>` : ''}
        <button class="btn small ghost" data-act="lessonEdit" data-id="${l.id}">تعديل</button>
      </div></article>`).join('') : UI.empty('لا دروس في هذا المستوى.', '<button class="btn" data-act="lessonAdd">+ أضيفي درسًا</button>')}</div>`;
};

/* ---------- الهوية البصرية ---------- */
const brandFields = [
  { k: 'name', label: 'اسم العلامة التجارية', required: true },
  { k: 'field', label: 'مجال النشاط' },
  { k: 'practice', label: 'مشروع تدريبي (ليس لعميل حقيقي)', type: 'checkbox' },
  { k: 'desc', label: 'وصف المشروع', type: 'textarea' },
  { k: 'audience', label: 'الجمهور', type: 'textarea', rows: 2 },
  { k: 'competitors', label: 'المنافسون', type: 'textarea', rows: 2 },
  { k: 'idea', label: 'الفكرة الإبداعية', type: 'textarea', rows: 2 },
  { k: 'colors', label: 'الألوان (أكواد مثل ‎#3C1F66‎)', wide: true },
  { k: 'fonts', label: 'الخطوط', wide: true },
  { k: 'notes', label: 'الملاحظات', type: 'textarea' },
  { k: 'link', label: 'رابط ملفات المشروع', type: 'url', wide: true },
  { k: 'files', label: 'الملفات والصور', type: 'files' },
];
function editBrand(id) {
  const old = id ? S.get(id) : null;
  UI.form({ title: old ? 'تعديل مشروع الهوية' : 'مشروع هوية جديد', fields: brandFields, values: old || { practice: true },
    onSave: async (v) => { const it = await S.save('brand', { ...old, ...v, stages: old?.stages || {}, answers: old?.answers || {}, activity: old ? log(old) : [U.today()] }); M.state.brand = it.id; },
    onDelete: old ? () => { M.state.brand = ''; S.removeWithUndo(id, 'المشروع'); } : null });
}
A.brandAdd = () => editBrand();
A.brandEdit = (el) => editBrand(el.dataset.id);
A.brandOpen = (el) => { M.state.brand = el.dataset.id; M.render(); window.scrollTo(0, 0); };
A.stage = async (el) => {
  const b = S.get(M.state.brand), i = el.dataset.i, stages = { ...b.stages };
  if (stages[i]) delete stages[i]; else stages[i] = U.today();
  const all = Object.keys(stages).length === C.stages.length;
  await S.patch(b.id, { stages, activity: log(b), doneDate: all ? (b.doneDate || U.today()) : '' });
  if (all) UI.toast('اكتملت مراحل الهوية كلها. هذا إنجاز كبير.', 'good');
  M.render();
};
A.stageOpen = (el) => { M.state.stage = M.state.stage === el.dataset.i ? '' : el.dataset.i; M.render(); };
const resList = (arr) => `<ul class="res-list">${arr.map(r => U.safeUrl(r[2]) ? `<li><span class="chip">${C.resKinds[r[0]] || 'مصدر'}</span> <a class="link" href="${U.esc(U.safeUrl(r[2]))}" target="_blank" rel="noopener noreferrer">${U.esc(r[1])} ↗</a></li>` : '').join('')}</ul>`;
const swatches = (s) => (String(s || '').match(/#[0-9a-fA-F]{6}\b/g) || []).map(h => `<span class="swatch"><i style="background:${h}"></i>${h}</span>`).join('');

M.pages.identity = () => {
  const brand = S.get(M.state.brand);
  if (!brand) {
    const list = S.list('brand');
    return `${UI.head('الهوية البصرية والتصميم', 'كل مشروع يمر بست عشرة مرحلة، ولكل مرحلة مخرج وسؤال يدربك على التفكير.', '<button class="btn" data-act="brandAdd">+ مشروع هوية</button>')}
      <div class="grid">${list.map(b => { const n = Object.keys(b.stages || {}).length; return `<button class="card tile" data-act="brandOpen" data-id="${b.id}"><h3>${U.esc(b.name)}</h3><p>${U.esc(b.field)}${b.practice ? ' · تدريبي' : ''}</p><span>${n} من ${C.stages.length} مرحلة</span>${UI.bar(U.pct(n, C.stages.length))}</button>`; }).join('')}</div>
      ${list.length ? '' : UI.empty('ابدئي بعلامة تدريبية، مثل مقهى أو متجر من خيالك.', '<button class="btn" data-act="brandAdd">أنشئي أول مشروع</button>')}
      <section class="card"><h2>شروحات تصميم هوية متكاملة (مجانية)</h2><p class="muted">اختاري البرنامج الذي تعملين به. لا أدّعي أن لكل برنامج فيديو عربيًا كاملًا، وما لم أجده كتبته لك صراحة.</p>
        ${C.brandGuides.map(g => `<details><summary>${g.t}</summary><p>${U.esc(g.note)}</p>${resList(g.r)}</details>`).join('')}</section>
      <section class="card"><h2>ترتيب عرض الهوية في الموكابات</h2><ol class="roadmap">${C.brandOrder.map(x => `<li><b>${U.esc(x)}</b></li>`).join('')}</ol><p class="muted">رتبي الشرائح بهذا التسلسل في عرض واحد، ثم ضعي التطبيقات داخل موكابات واقعية.</p></section>
      <section class="card"><h2>خريطة المراحل</h2><ol class="roadmap">${C.stages.map(s => `<li><b>${s[0]}</b><span>${s[1]}</span></li>`).join('')}</ol></section>`;
  }
  const n = Object.keys(brand.stages || {}).length;
  const info = [['وصف المشروع', brand.desc], ['الجمهور', brand.audience], ['المنافسون', brand.competitors], ['الفكرة الإبداعية', brand.idea], ['الخطوط', brand.fonts], ['الملاحظات', brand.notes]];
  const current = C.stages.findIndex((_, i) => !brand.stages?.[i]);
  const open = M.state.stage === undefined ? String(current) : M.state.stage;
  return `<button class="link back" data-act="brandOpen" data-id="">→ كل المشاريع</button>
    ${UI.head(brand.name, (brand.field || '') + (brand.practice ? ' · مشروع تدريبي' : ''), `<button class="btn ghost" data-act="brandEdit" data-id="${brand.id}">تعديل البيانات</button><button class="btn" data-act="reviewBrand" data-id="${brand.id}">راجعي تصميمًا</button>`)}
    <div class="mastery"><span>${n} من ${C.stages.length} مرحلة</span>${UI.bar(U.pct(n, C.stages.length))}</div>
    <div class="cols">
      <section class="card"><h2>مراحل البناء</h2><ol class="stages">${C.stages.map((s, i) => `<li class="${brand.stages?.[i] ? 'done' : ''}">
        <button class="tick" data-act="stage" data-i="${i}" aria-pressed="${!!brand.stages?.[i]}" aria-label="إنجاز: ${s[0]}">${brand.stages?.[i] ? '✓' : i + 1}</button>
        <div class="grow"><button class="stage-name" data-act="stageOpen" data-i="${i}" aria-expanded="${open === String(i)}">${s[0]}</button>
        ${open === String(i) ? `<p>المخرج: ${s[1]}</p><label for="st-${i}">${s[2]}</label><textarea id="st-${i}" rows="3" data-stage="${i}" placeholder="اكتبي إجابتك">${U.esc(brand.answers?.[i])}</textarea>` : ''}</div></li>`).join('')}</ol></section>
      <section class="card"><h2>ملف المشروع</h2>
        ${swatches(brand.colors) ? `<div class="swatches">${swatches(brand.colors)}</div>` : brand.colors ? `<p><b>الألوان:</b> ${U.esc(brand.colors)}</p>` : ''}
        ${info.filter(x => x[1]).map(x => `<h4>${x[0]}</h4><p class="pre">${U.esc(x[1])}</p>`).join('') || UI.empty('أضيفي الجمهور والمنافسين والفكرة من «تعديل البيانات».')}
        ${UI.link(brand.link, 'ملفات المشروع')}
        ${M.Files.gallery(brand.files)}
      </section>
    </div>`;
};
})();
