/* مساري — المشاريع والتسويق الشخصي والمسار الوظيفي */
'use strict';
(() => {
const C = M.C, A = M.actions;
const log = (item) => [...new Set([...(item?.activity || []), U.today()])];

/* ---------- المشاريع ---------- */
const projectFields = [
  { k: 'name', label: 'اسم المشروع', required: true, wide: true },
  { k: 'desc', label: 'الوصف', type: 'textarea', rows: 2 },
  { k: 'cat', label: 'التصنيف', type: 'select', options: C.projectCats },
  { k: 'field', label: 'المجال', ph: 'شعار، منشورات، واجهة…' },
  { k: 'status', label: 'الحالة', type: 'select', options: C.projectStatus },
  { k: 'priority', label: 'الأولوية', type: 'select', options: C.priorities },
  { k: 'start', label: 'تاريخ البداية', type: 'date' },
  { k: 'due', label: 'الموعد المستهدف', type: 'date' },
  { k: 'software', label: 'البرنامج المستخدم', ph: 'Affinity، Canva، Figma' },
  { k: 'link', label: 'رابط ملفات المشروع', type: 'url', ph: 'https://' },
  { k: 'files', label: 'الصور والملفات المرجعية', type: 'files' },
  { k: 'notes', label: 'الملاحظات', type: 'textarea', rows: 2 },
  { k: 'challenges', label: 'التحديات', type: 'textarea', rows: 2 },
  { k: 'skills', label: 'المهارات التي تعلمتها (افصلي بفاصلة)', wide: true },
  { k: 'score', label: 'التقييم النهائي', type: 'select', options: [['', 'لم يُقيَّم'], ...[1, 2, 3, 4, 5].map(n => [String(n), n + ' من 5'])] },
  { k: 'review', label: 'ما الذي نجح وما الذي ستغيرينه؟', type: 'textarea', rows: 2 },
];
function editProject(id, preset) {
  const old = id ? S.get(id) : null;
  UI.form({ title: old ? 'تعديل المشروع' : 'مشروع جديد', fields: projectFields, values: old || preset,
    onSave: async (v) => {
      const done = v.status === 'done';
      await S.save('project', { ...old, ...v, doneDate: done ? (old?.doneDate || U.today()) : '', activity: log(old) });
      if (done && old?.status !== 'done') UI.toast('مشروع مكتمل. وثّقيه واعرضيه.', 'good');
    },
    onDelete: old ? () => S.removeWithUndo(id, 'المشروع') : null });
}
A.projectAdd = () => { const f = M.state.pcat; editProject(null, { cat: C.projectCats[f] ? f : 'training', status: f === 'done' ? 'done' : 'todo', priority: 'med', start: U.today() }); };
A.projectEdit = (el) => editProject(el.dataset.id);
A.exerciseToday = async () => {
  const pool = S.list('lesson', l => l.status !== 'done' && l.exercise);
  if (!pool.length) return UI.toast('أضيفي دروسًا بتمارين أولًا.');
  const l = U.pick(pool.slice(0, 8), U.daySeed(U.today()));
  await editProject(null, { name: 'تمرين: ' + l.title, desc: l.exercise, cat: 'daily', status: 'todo', priority: 'med', start: U.today(), software: C.tracks[l.track] });
};

M.pages.projects = () => {
  const cat = M.state.pcat || 'all';
  const all = S.list('project').reverse();
  const list = all.filter(p => cat === 'all' ? true : cat === 'done' ? p.status === 'done' : p.cat === cat);
  return `${UI.head('التطبيق العملي والمشاريع', 'حوّلي ما تتعلمينه إلى أعمال تُرى.', '<button class="btn ghost" data-act="exerciseToday">تمرين مقترح</button><button class="btn" data-act="projectAdd">+ مشروع</button>')}
    ${UI.tabs('pcat', { all: 'الكل', ...C.projectCats, done: 'مشاريع مكتملة' }, cat)}
    <div class="grid">${list.map(p => `<article class="card project">
      <header><h3>${U.esc(p.name)}</h3>${UI.chip(C.projectStatus[p.status], p.status === 'done' ? 'good' : p.status === 'review' ? 'warn' : '')}</header>
      <p class="muted">${[C.projectCats[p.cat], p.field, p.software].filter(Boolean).map(U.esc).join(' · ')}</p>
      ${p.desc ? `<p>${U.esc(p.desc)}</p>` : ''}
      <p class="muted">${p.priority === 'high' ? 'أولوية عالية · ' : ''}${p.start ? 'بدأ ' + U.fmt(p.start) : ''}${p.due ? ' · الموعد ' + U.fmt(p.due) : ''}${p.due && p.due < U.today() && p.status !== 'done' ? ' — حددي موعدًا جديدًا' : ''}</p>
      ${p.score ? `<p>التقييم: ${U.esc(p.score)} من 5</p>` : ''}
      ${M.Files.gallery(p.files)}
      <div class="row">${UI.link(p.link, 'الملفات')}<span class="grow"></span><button class="btn small ghost" data-act="projectTask" data-id="${p.id}">خطوة لليوم</button><button class="btn small ghost" data-act="projectEdit" data-id="${p.id}">تعديل</button></div>
    </article>`).join('')}</div>
    ${list.length ? '' : UI.empty('لا مشاريع هنا بعد.', '<button class="btn" data-act="projectAdd">+ أضيفي مشروعًا</button>')}`;
};
A.projectTask = (el) => { const p = S.get(el.dataset.id); M.Tasks.edit(null, { title: `خطوة في «${p.name}»: `, date: U.today(), priority: 'med', category: 'project' }); };

/* ---------- التسويق الشخصي ---------- */
const postFields = (platform) => platform === 'tiktok' ? [
  { k: 'title', label: 'عنوان الفيديو', required: true, wide: true },
  { k: 'idea', label: 'فكرة الفيديو', type: 'textarea', rows: 2 },
  { k: 'goal', label: 'الهدف', wide: true, ph: 'إظهار مهارة، جذب عميل…' },
  { k: 'script', label: 'النص أو السيناريو (نصوص تظهر على الشاشة)', type: 'textarea', rows: 5 },
  { k: 'scenes', label: 'المشاهد المطلوبة', type: 'textarea', rows: 3 },
  { k: 'screen', label: 'تسجيل الشاشة: ماذا ستسجلين؟', type: 'textarea', rows: 2 },
  { k: 'stage', label: 'مرحلة التجهيز', type: 'select', options: C.stagesPost },
  { k: 'date', label: 'تاريخ النشر', type: 'date' },
  { k: 'url', label: 'رابط المنشور', type: 'url', wide: true },
  { k: 'views', label: 'المشاهدات', type: 'number' },
  { k: 'engagement', label: 'التفاعل (إعجاب + تعليق + مشاركة)', type: 'number' },
  { k: 'notes', label: 'الملاحظات', type: 'textarea', rows: 2 },
] : [
  { k: 'title', label: 'فكرة المنشور', required: true, wide: true },
  { k: 'kind', label: 'نوع المنشور', type: 'select', options: C.xKinds },
  { k: 'stage', label: 'الحالة', type: 'select', options: { idea: 'فكرة', script: 'مسودة', ready: 'جاهز للنشر', published: 'منشور' } },
  { k: 'script', label: 'النص الجاهز', type: 'textarea', rows: 6 },
  { k: 'date', label: 'تاريخ النشر', type: 'date' },
  { k: 'url', label: 'رابط المنشور', type: 'url' },
  { k: 'views', label: 'المشاهدات', type: 'number' },
  { k: 'engagement', label: 'التفاعل', type: 'number' },
  { k: 'notes', label: 'النتائج والملاحظات', type: 'textarea', rows: 2 },
];
function editPost(id, platform, preset) {
  const old = id ? S.get(id) : null;
  const p = old?.platform || platform;
  UI.form({ title: p === 'tiktok' ? 'فيديو TikTok' : 'منشور X', fields: postFields(p), values: old || preset,
    onSave: async (v) => {
      /* المنشور بلا تاريخ يُحتسب بتاريخ تحويله إلى «منشور» */
      if (v.stage === 'published' && !v.date) v.date = U.today();
      await S.save('post', { ...old, ...v, platform: p });
      if (v.stage === 'published' && old?.stage !== 'published') UI.toast('نُشر. ظهورك المهني يكبر خطوة خطوة.', 'good');
    },
    onDelete: old ? () => S.removeWithUndo(id, 'المنشور') : null });
}
const newPost = (platform, extra = {}) => editPost(null, platform, { stage: 'idea', kind: 'edu', ...extra });
A.postAdd = (el) => newPost(el.dataset.p || (M.state.mk === 'x' ? 'x' : 'tiktok'), { date: el.dataset.date || '' });
A.postEdit = (el) => editPost(el.dataset.id);
A.useIdea = (el) => { const [g, title, scenes] = C.tiktokIdeas[+el.dataset.i]; newPost('tiktok', { title, idea: g, scenes, screen: 'سجلي الشاشة من إعدادات iPad أثناء العمل (بدون ميكروفون).' }); };
A.useTemplate = (el) => { const [kind, title, script] = C.xTemplates[+el.dataset.i]; newPost('x', { kind, title, script, stage: 'script' }); };
A.copyPost = (el) => UI.copy(S.get(el.dataset.id).script || S.get(el.dataset.id).title);
A.calMonth = (el) => { M.state[el.dataset.key] = U.addMonths(M.state[el.dataset.key] || U.today(), +el.dataset.d); M.render(); };

M.calendar = (key, cell) => {
  const m = U.monthStart(M.state[key] || U.today()), end = U.monthEnd(m), ws = +S.settings.weekStart;
  const days = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const lead = (U.parse(m).getDay() - ws + 7) % 7;
  let cells = '<span></span>'.repeat(lead);
  for (let d = m; d <= end; d = U.addDays(d, 1)) cells += cell(d, U.parse(d).getDate());
  return `<div class="cal-head"><button class="btn small ghost" data-act="calMonth" data-key="${key}" data-d="-1">السابق</button><h3>${U.fmt(m, { month: 'long', year: 'numeric' })}</h3><button class="btn small ghost" data-act="calMonth" data-key="${key}" data-d="1">التالي</button></div>
    <div class="cal">${[0, 1, 2, 3, 4, 5, 6].map(i => `<b>${days[(ws + i) % 7]}</b>`).join('')}${cells}</div>`;
};

M.pages.marketing = () => {
  const tab = M.state.mk || 'tiktok';
  const head = `${UI.head('التسويق الشخصي', 'سوّقي بما تعلمتِه ونفذتِه فعلًا. الصدق يبني الثقة.', tab === 'cal' ? '' : `<button class="btn" data-act="postAdd">+ ${tab === 'x' ? 'منشور' : 'فيديو'}</button>`)}${UI.tabs('mk', { tiktok: 'TikTok', x: 'منصة X', cal: 'تقويم المحتوى' }, tab)}`;
  if (tab === 'cal') {
    const posts = S.list('post');
    return `${head}<section class="card">${M.calendar('mkMonth', (d, n) => {
      const ps = posts.filter(p => p.date === d);
      return `<div class="day ${d === U.today() ? 'today' : ''}"><button class="num" data-act="postAdd" data-p="tiktok" data-date="${d}" aria-label="إضافة محتوى ${U.fmt(d)}">${n}</button>${ps.map(p => `<button class="ev ${p.stage === 'published' ? 'good' : ''}" data-act="postEdit" data-id="${p.id}">${p.platform === 'x' ? 'X' : 'TT'} ${U.esc(p.title)}</button>`).join('')}</div>`;
    })}<p class="muted">اضغطي رقم اليوم لإضافة فيديو فيه. منشورات X المؤرخة تظهر هنا أيضًا.</p></section>`;
  }
  const list = S.list('post', p => p.platform === tab).reverse();
  const stages = tab === 'tiktok' ? C.stagesPost : { idea: 'فكرة', script: 'مسودة', ready: 'جاهز للنشر', published: 'منشور' };
  const ideas = tab === 'tiktok'
    ? C.tiktokIdeas.map((x, i) => `<button class="card tile" data-act="useIdea" data-i="${i}"><h3>${x[0]}</h3><p>${x[1]}</p><span>استخدمي الفكرة</span></button>`).join('')
    : C.xTemplates.map((x, i) => `<button class="card tile" data-act="useTemplate" data-i="${i}"><h3>${x[1]}</h3><p class="pre">${U.esc(x[2])}</p><span>${C.xKinds[x[0]]} · استخدمي القالب</span></button>`).join('');
  return `${head}
    <div class="list">${list.map(p => `<article class="card">
      <header><h3>${U.esc(p.title)}</h3>${UI.chip(stages[p.stage] || p.stage, p.stage === 'published' ? 'good' : p.stage === 'ready' ? 'warn' : '')}</header>
      <p class="muted">${[p.platform === 'x' ? C.xKinds[p.kind] : p.goal, p.date && U.fmt(p.date), p.views ? 'مشاهدات ' + U.num(p.views) : '', p.engagement ? 'تفاعل ' + U.num(p.engagement) : ''].filter(Boolean).map(U.esc).join(' · ')}</p>
      ${p.script ? `<p class="pre clamp">${U.esc(p.script)}</p>` : p.idea ? `<p>${U.esc(p.idea)}</p>` : ''}
      <div class="row">${UI.link(p.url, 'المنشور')}<span class="grow"></span>${p.script ? `<button class="btn small ghost" data-act="copyPost" data-id="${p.id}">نسخ النص</button>` : ''}<button class="btn small ghost" data-act="reviewPost" data-id="${p.id}">راجعي</button><button class="btn small ghost" data-act="postEdit" data-id="${p.id}">تعديل</button></div>
    </article>`).join('')}</div>
    ${list.length ? '' : UI.empty('ابدئي بفكرة من الأسفل. لا تحتاجين إلى إظهار وجهك أو صوتك.')}
    <h2 class="section-title">${tab === 'tiktok' ? 'أفكار دون وجه أو صوت' : 'قوالب صادقة، املئي الفراغات'}</h2>
    <div class="grid">${ideas}</div>`;
};

/* ---------- المسار الوظيفي ---------- */
const jobFields = [
  { k: 'company', label: 'اسم الشركة', required: true },
  { k: 'title', label: 'المسمى الوظيفي', required: true },
  { k: 'field', label: 'المجال' },
  { k: 'mode', label: 'نوع العمل', type: 'select', options: ['حضوري', 'عن بعد', 'هجين'] },
  { k: 'city', label: 'المدينة' },
  { k: 'status', label: 'حالة الطلب', type: 'select', options: C.jobStatus },
  { k: 'url', label: 'رابط الوظيفة', type: 'url', wide: true },
  { k: 'appliedDate', label: 'تاريخ التقديم', type: 'date' },
  { k: 'salary', label: 'الراتب المتوقع' },
  { k: 'requirements', label: 'متطلبات الوظيفة', type: 'textarea' },
  { k: 'notes', label: 'ملاحظات ومواعيد المقابلة', type: 'textarea', rows: 2 },
];
function editJob(id) {
  const old = id ? S.get(id) : null;
  UI.form({ title: old ? 'تعديل الفرصة' : 'فرصة عمل جديدة', fields: jobFields, values: old || { status: 'saved', mode: 'عن بعد' },
    onSave: async (v) => {
      const history = [...(old?.history || [])];
      if (!old || old.status !== v.status) history.push({ status: v.status, date: U.today() });
      const sent = !['saved', 'toapply'].includes(v.status);
      if (sent && !v.appliedDate) v.appliedDate = U.today();
      await S.save('job', { ...old, ...v, history });
    },
    onDelete: old ? () => S.removeWithUndo(id, 'الفرصة') : null });
}
A.jobAdd = () => editJob();
A.jobEdit = (el) => editJob(el.dataset.id);

const CK = {
  skill: ['المهارات', 'مهارة', 'المستوى الحالي'], experience: ['الخبرات', 'خبرة', 'الجهة والمدة'], cert: ['الشهادات', 'شهادة', 'الجهة'],
  course: ['الدورات', 'دورة', 'الجهة'], project: ['مشاريع السيرة', 'مشروع', 'دورك والنتيجة'], need: ['مهارات أحتاج تطويرها', 'مهارة للتطوير', 'خطتك لها'],
  interview: ['ملاحظات المقابلات', 'ملاحظة مقابلة', 'الأسئلة وما ستحسنينه'], cvplan: ['خطة تحسين السيرة', 'خطوة', 'تفاصيل'],
};
function editCareer(id, kind) {
  const old = id ? S.get(id) : null, k = old?.kind || kind;
  UI.form({ title: (old ? 'تعديل ' : 'إضافة ') + CK[k][1], values: old || {}, fields: [
    { k: 'title', label: CK[k][1], required: true, wide: true }, { k: 'detail', label: CK[k][2], type: 'textarea', rows: 3 },
    ...(k === 'skill' || k === 'need' ? [{ k: 'level', label: 'نسبة التقدم', type: 'range', wide: true }] : []),
    { k: 'date', label: 'التاريخ', type: 'date' }, ...(k === 'cvplan' ? [{ k: 'done', label: 'أُنجزت', type: 'checkbox' }] : [])],
    onSave: (v) => S.save('career', { ...old, ...v, kind: k }), onDelete: old ? () => S.removeWithUndo(id, 'العنصر') : null });
}
A.careerAdd = (el) => editCareer(null, el.dataset.k);
A.careerEdit = (el) => editCareer(el.dataset.id);
A.cvAdd = () => UI.form({ title: 'حفظ نسخة من السيرة الذاتية', fields: [{ k: 'title', label: 'اسم النسخة', required: true, wide: true, ph: 'مثل: سيرة مصممة - ديسمبر' }, { k: 'files', label: 'الملف (PDF أو صورة)', type: 'files' }, { k: 'text', label: 'نص السيرة (يلزم لمراجعتها نصيًا)', type: 'textarea', rows: 8 }],
  onSave: (v) => S.save('cv', { ...v, date: U.today() }) });
A.cvEdit = (el) => { const old = S.get(el.dataset.id); UI.form({ title: 'تعديل نسخة السيرة', values: old, fields: [{ k: 'title', label: 'اسم النسخة', required: true, wide: true }, { k: 'files', label: 'الملف', type: 'files' }, { k: 'text', label: 'نص السيرة', type: 'textarea', rows: 8 }],
  onSave: (v) => S.save('cv', { ...old, ...v }), onDelete: () => S.removeWithUndo(old.id, 'النسخة') }); };

M.pages.career = () => {
  const tab = M.state.cr || 'jobs';
  const head = `${UI.head('المسار الوظيفي', 'تابعي فرصك ومهاراتك أسبوعًا بأسبوع.', tab === 'jobs' ? '<button class="btn" data-act="jobAdd">+ فرصة</button>' : '')}${UI.tabs('cr', { jobs: 'فرص العمل', cv: 'السيرة الذاتية', dev: 'التطوير المهني', week: 'تقدم الأسبوع' }, tab)}`;
  const block = (k) => {
    const list = S.list('career', c => c.kind === k);
    return `<section class="card"><header><h2>${CK[k][0]}</h2><button class="btn small ghost" data-act="careerAdd" data-k="${k}">+ إضافة</button></header>
      ${list.length ? `<ul class="mini">${list.map(c => `<li><button class="row-btn" data-act="careerEdit" data-id="${c.id}"><b>${c.done ? '✓ ' : ''}${U.esc(c.title)}</b><span>${U.esc(c.detail)}${c.date ? ' · ' + U.fmt(c.date) : ''}</span>${c.level !== undefined ? UI.bar(c.level) : ''}</button></li>`).join('')}</ul>` : UI.empty('لا شيء بعد.')}</section>`;
  };
  if (tab === 'jobs') {
    const f = M.state.jf || 'all';
    const jobs = S.list('job').reverse(), list = jobs.filter(j => f === 'all' || j.status === f);
    return `${head}<div class="field narrow"><label for="jf">عرض الحالة</label><select id="jf" data-change="jobFilter">${UI.options({ all: `الكل (${jobs.length})`, ...Object.fromEntries(Object.entries(C.jobStatus).map(([k, l]) => [k, `${l} (${jobs.filter(j => j.status === k).length})`])) }, f)}</select></div>
      <div class="grid">${list.map(j => `<article class="card"><header><h3>${U.esc(j.title)}</h3>${UI.chip(C.jobStatus[j.status], j.status === 'accepted' ? 'good' : ['interview', 'waiting', 'applied'].includes(j.status) ? 'warn' : '')}</header>
        <p><b>${U.esc(j.company)}</b></p><p class="muted">${[j.field, j.mode, j.city, j.salary && 'الراتب المتوقع ' + j.salary, j.appliedDate && 'قُدم ' + U.fmt(j.appliedDate)].filter(Boolean).map(U.esc).join(' · ')}</p>
        ${j.requirements ? `<p class="pre clamp">${U.esc(j.requirements)}</p>` : ''}
        <div class="row">${UI.link(j.url, 'صفحة الوظيفة')}<span class="grow"></span><button class="btn small ghost" data-act="jobEdit" data-id="${j.id}">تعديل الحالة</button></div></article>`).join('')}</div>
      ${list.length ? '' : UI.empty('سجلي أول فرصة تلفت انتباهك، حتى لو لم تقدمي عليها بعد.', '<button class="btn" data-act="jobAdd">+ أضيفي فرصة</button>')}`;
  }
  if (tab === 'cv') {
    const cvs = S.list('cv').reverse();
    return `${head}<section class="card"><header><h2>نسخ السيرة الذاتية</h2><span class="row tight"><button class="btn small ghost" data-act="reviewCV">راجعي السيرة</button><button class="btn small" data-act="cvAdd">+ نسخة</button></span></header>
      ${cvs.length ? `<ul class="mini">${cvs.map(c => `<li><div class="grow"><b>${U.esc(c.title)}</b><span>${U.fmt(c.date)}</span>${M.Files.gallery(c.files)}</div><button class="btn small ghost" data-act="cvEdit" data-id="${c.id}">تعديل</button></li>`).join('')}</ul>` : UI.empty('ارفعي ملف سيرتك أو الصقي نصها.')}</section>
      <div class="grid two">${['skill', 'experience', 'cert', 'course', 'project', 'need'].map(block).join('')}</div>`;
  }
  if (tab === 'dev') return `${head}<div class="grid two">${['skill', 'need', 'interview', 'cvplan'].map(block).join('')}</div>`;
  const rows = [0, 1, 2, 3].map(i => { const [a, b] = M.R.week(U.addDays(U.today(), -7 * i)); const m = M.R.metrics(a, b);
    return `<tr><th>${i === 0 ? 'هذا الأسبوع' : U.fmt(a, { day: 'numeric', month: 'short' })}</th><td>${m.applied.length}</td><td>${m.jobMoves.filter(h => h.status === 'interview').length}</td><td>${S.list('career', c => U.inRange(U.ymd(new Date(c.createdAt)), a, b)).length}</td></tr>`; }).join('');
  return `${head}<section class="card"><h2>آخر أربعة أسابيع</h2><div class="scroll"><table><thead><tr><th>الأسبوع</th><th>تقديمات</th><th>مقابلات</th><th>إضافات للملف المهني</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
};
M.changes.jobFilter = (el) => { M.state.jf = el.value; M.render(); };
})();
