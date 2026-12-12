/* مساري — المستشار: محلي يعتمد على قواعد وبياناتك. ليس ذكاءً اصطناعيًا */
'use strict';
(() => {
const C = M.C, A = M.actions;

/* ---------- نقطة الربط المستقبلية بمزود ذكاء اصطناعي ----------
   الربط يكون عبر خادم وسيط تملكينه يحفظ المفتاح عنده. لا يوضع أي مفتاح هنا.
   عند التفعيل: وفري endpoint ثم نفذي ask(). */
M.AI = { connected: false, endpoint: '', async ask() { throw new Error('المستشار غير متصل بذكاء اصطناعي'); } };

const preamble = 'أنت مستشاري المهني ومراجع أعمالي. أنا مصممة مبتدئة أطور مهاراتي. كن صريحًا وعمليًا ومحترمًا، لا تكتفِ بالتشجيع، ولا تفترض خبرة ليست عندي. أنهِ ردك بخطوة واحدة واضحة أبدأ بها.';
const wrap = (ask, body) => `${preamble}\n\n${ask}\n\n---\n${body}`;
const goals = () => S.settings.goals ? `أهدافي: ${S.settings.goals}\n\n` : '';

A.shareText = async (el) => {
  const text = document.getElementById(el.dataset.target).value;
  if (navigator.share && !window.claude) { try { return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; } }
  UI.copy(text);
};
A.copyText = (el) => UI.copy(document.getElementById(el.dataset.target).value);
const reportBox = (id, text) => `<label for="${id}">النص الجاهز (يمكنك تعديله قبل الإرسال)</label><textarea id="${id}" class="mono" rows="12">${U.esc(text)}</textarea>
  <div class="row"><button class="btn" data-act="copyText" data-target="${id}">نسخ</button><button class="btn ghost" data-act="shareText" data-target="${id}">مشاركة</button><a class="link" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">فتح Claude ↗</a></div>
  <p class="muted">لا يُرسل شيء تلقائيًا. أنتِ من تنسخين النص وتلصقينه.</p>`;

/* ---------- المتابعة اليومية ---------- */
function daily() {
  const t = U.today(), m = M.R.metrics(t, t), j = M.Journal.get(), saved = S.get('review-daily-' + t);
  const open = M.Tasks.sorted(S.list('task', x => !x.done && x.date && x.date <= t));
  return `<section class="card chat">
      <p class="bubble">«أرسلي لي ما أنجزتِ اليوم.»</p>
      <p>من سجلك: ${m.done.length} مهام مكتملة، ${U.mins(m.totalMin)} وقت مسجل، ${m.lessons.length} دروس.</p>
      ${m.done.length ? `<ul>${m.done.map(x => `<li>${U.esc(x.title)}</li>`).join('')}</ul>` : ''}
      <form id="daily-form" class="grid-form one">
        <div class="field"><label for="d-actual">ما الذي أنجزتِه فعلًا ولم يُسجل كمهمة؟</label><textarea id="d-actual" name="actual" rows="2">${U.esc(j.actual)}</textarea></div>
        <p class="bubble">«ما الشيء الذي تعلمتِه اليوم؟»</p>
        <div class="field"><label for="d-learned">تعلمت</label><textarea id="d-learned" name="learned" rows="2">${U.esc(j.learned)}</textarea></div>
        <p class="bubble">«أرسلي لي العمل الذي نفذتِه اليوم حتى نراجعه.»</p>
        <div class="field"><label for="d-applied">طبقت (وصف العمل)</label><textarea id="d-applied" name="applied" rows="2">${U.esc(j.applied)}</textarea></div>
        <button type="button" class="btn ghost small start" data-act="advTab" data-val="design">أرفقي العمل وراجعيه</button>
        ${open.length ? `<p class="bubble">«ما الذي منعك من إكمال المهمة؟»</p>
        <p class="muted">بقي: ${open.slice(0, 5).map(x => U.esc(x.title)).join('، ')}</p>
        <div class="checks">${C.reasons.map(r => `<label class="check"><input type="checkbox" name="reason" value="${r}" ${(j.reasons || []).includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div>` : ''}
        <div class="field"><label for="d-improve">ما الذي يحتاج إلى تحسين؟</label><textarea id="d-improve" name="improve" rows="2">${U.esc(j.improve)}</textarea></div>
        <button class="btn start" type="submit">قيّمي يومي</button>
      </form></section>
    ${saved ? `<section class="card result" id="daily-result"><h2>تقييم اليوم</h2><p><b>${U.esc(saved.verdict)}</b></p>
      ${saved.points.map(p => `<p>${U.esc(p)}</p>`).join('')}
      <div class="step"><span>خطوة واحدة للغد</span><b>${U.esc(saved.next)}</b></div>
      <div class="row"><button class="btn" data-act="addNext">أضيفيها لمهام الغد</button></div></section>` : ''}`;
}
async function evaluateDay(f) {
  const t = U.today();
  const reasons = [...f.querySelectorAll('[name=reason]:checked')].map(x => x.value);
  const v = { actual: f.actual.value.trim(), learned: f.learned.value.trim(), applied: f.applied.value.trim(), improve: f.improve.value.trim() };
  await M.Journal.save({ ...v, reasons });
  const m = M.R.metrics(t, t);
  const evidence = (m.done.length > 0) + (m.totalMin >= 25) + !!(v.applied || m.practiceMin) + !!(v.learned || m.lessons.length);
  const verdict = evidence >= 3 ? 'يوم منتج: لديك إنجاز فعلي واضح.'
    : evidence === 2 ? 'يوم جيد جزئيًا: تقدمتِ، وهناك حلقة ناقصة.'
    : evidence === 1 ? 'بداية صغيرة. تُحسب، لكنها لا تكفي وحدها إن تكررت.'
    : v.actual ? 'سجلتِ عملًا خارج المهام. وثّقيه كمهمة أو وقت حتى يُحتسب.' : 'لم يُسجل إنجاز اليوم. هذا وارد، والمهم أن يكون الغد أخف وأوضح.';
  const points = [`الإنجاز الفعلي المسجل: ${m.done.length} مهام، ${U.mins(m.totalMin)}، ${m.lessons.length} دروس.`];
  if (v.learned) points.push('ما تعلمتِه: ' + v.learned);
  if (!v.applied && !m.practiceMin && (v.learned || m.learnMin)) points.push('للتحسين: تعلمتِ دون تطبيق. التطبيق هو ما يثبت المهارة.');
  else if (!m.totalMin) points.push('للتحسين: لم يُسجل وقت. استخدمي المؤقت ولو لخمس دقائق.');
  else if (v.improve) points.push('للتحسين: ' + v.improve);
  reasons.forEach(r => points.push(`${r}: ${C.reasonAdvice[r]}`));
  const open = M.Tasks.sorted(S.list('task', x => !x.done));
  const target = open[0];
  const next = reasons.includes('المهمة كبيرة أو غير واضحة') && target ? `عشر دقائق: اكتبي أول إجراء في «${target.title}» ونفذيه`
    : reasons.includes('تعب أو ضغط') ? 'خمس دقائق فقط على أسهل خطوة'
    : !v.applied && v.learned ? 'طبقي ما تعلمتِه اليوم في تمرين مدته 25 دقيقة'
    : target ? `25 دقيقة على «${target.title}»` : 'اختاري درسًا واحدًا ونفذي تمرينه';
  await S.save('review', { id: 'review-daily-' + t, kind: 'daily', date: t, verdict, points, next });
  M.render();
  document.getElementById('daily-result')?.scrollIntoView({ block: 'start' });
}
A.addNext = async () => {
  const r = S.get('review-daily-' + U.today());
  await M.Tasks.save(null, { title: r.next, date: U.addDays(U.today(), 1), priority: 'high', category: 'learn', isMain: true });
  UI.toast('أضيفت لمهام الغد', 'good');
};

/* ---------- المراجعة الأسبوعية ---------- */
function weekly() {
  const offset = M.state.revWeek || 0;
  const [a, b] = M.R.week(U.addDays(U.today(), offset * 7));
  const id = 'review-weekly-' + a, saved = S.get(id) || {};
  const m = M.R.metrics(a, b), i = M.R.insights(m);
  const list = (arr) => arr.length ? `<ul>${arr.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>` : '<p class="muted">لا يوجد بعد.</p>';
  const extra = saved.works ? `\n\n## إجاباتي\nالأعمال والإنجازات: ${saved.works}\nما يحتاج إلى تحسين: ${saved.improve || '-'}\nأولويات الأسبوع القادم:\n${saved.priorities || '-'}` : '';
  return `<div class="row between"><button class="btn small ghost" data-act="revWeek" data-d="-1">الأسبوع السابق</button><b>${U.fmt(a)} – ${U.fmt(b)}</b><button class="btn small ghost" data-act="revWeek" data-d="1" ${offset >= 0 ? 'disabled' : ''}>التالي</button></div>
    <section class="card chat"><p class="bubble">«أرسلي لي الأعمال والإنجازات التي حققتِها هذا الأسبوع حتى نراجع تقدمك.»</p>
      <form id="weekly-form" class="grid-form one" data-id="${id}" data-date="${a}">
        <div class="field"><label for="w-works">أعمالي وإنجازاتي</label><textarea id="w-works" name="works" rows="3" required>${U.esc(saved.works)}</textarea></div>
        <div class="field"><label for="w-improve">ما الذي يحتاج إلى تحسين؟</label><textarea id="w-improve" name="improve" rows="2">${U.esc(saved.improve)}</textarea></div>
        <div class="field"><label for="w-pri">أولويات الأسبوع القادم (سطر لكل أولوية، 3 كحد أقصى)</label><textarea id="w-pri" name="priorities" rows="3">${U.esc(saved.priorities)}</textarea></div>
        <label class="check"><input type="checkbox" name="addTasks" ${saved.tasksAdded ? 'disabled checked' : 'checked'}><span>${saved.tasksAdded ? 'أُضيفت الأولويات إلى المهام' : 'أضيفي الأولويات كمهام للأسبوع القادم'}</span></label>
        <p class="form-error" hidden></p>
        <button class="btn start" type="submit">احفظي المراجعة</button>
      </form></section>
    <section class="card result"><h2>تقرير الأسبوع</h2>
      <div class="stats">${UI.stat('مهام منجزة', m.done.length)}${UI.stat('غير مكتملة', m.missed.length)}${UI.stat('تعلم', U.mins(m.learnMin))}${UI.stat('تطبيق', U.mins(m.practiceMin))}
      ${UI.stat('مشاريع تقدمت', m.advanced.length)}${UI.stat('محتوى منشور', m.posts.length)}${UI.stat('تقديمات', m.applied.length)}${UI.stat('دخل مستلم', U.num(m.received), S.settings.currency)}</div>
      <h3>المهارات التي تطورت</h3>${list(m.skills)}<h3>نقاط القوة</h3>${list(i.good)}<h3>التحديات</h3>${list(i.bad)}<h3>توصيات الأسبوع القادم</h3>${list(i.next)}
      <details><summary>أرسلي التقرير إلى Claude لمراجعته</summary>${reportBox('weekly-text', wrap('راجع أسبوعي وحدد أهم ضعف وأولويات الأسبوع القادم.', goals() + M.R.text(m, 'تقريري الأسبوعي') + extra))}</details>
    </section>`;
}
A.revWeek = (el) => { M.state.revWeek = Math.min(0, (M.state.revWeek || 0) + +el.dataset.d); M.render(); };
async function saveWeekly(f) {
  const works = f.works.value.trim(), err = f.querySelector('.form-error');
  if (!works) { err.textContent = 'اكتبي ولو إنجازًا واحدًا، أو اكتبي «لم أنجز» بصدق.'; err.hidden = false; return; }
  const { id, date } = f.dataset, old = S.get(id) || {};
  const priorities = f.priorities.value.trim();
  let tasksAdded = old.tasksAdded || false;
  if (!tasksAdded && f.addTasks.checked && priorities) {
    let d = U.addDays(date, 7);
    if (d <= U.today()) d = U.addDays(U.today(), 1);
    while (!S.settings.workDays.includes(U.parse(d).getDay()) && S.settings.workDays.length) d = U.addDays(d, 1);
    for (const title of priorities.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3)) await M.Tasks.save(null, { title, date: d, priority: 'high', category: 'learn' });
    tasksAdded = true;
  }
  await S.save('review', { ...old, id, kind: 'weekly', date: U.today(), week: date, works, improve: f.improve.value.trim(), priorities, tasksAdded });
  UI.toast('حُفظت المراجعة الأسبوعية', 'good'); M.render();
}

/* ---------- التشخيص ---------- */
function analysis() {
  const t = U.today(), m = M.R.metrics(U.addDays(t, -27), t), i = M.R.insights(m);
  const open = S.list('task', x => !x.done), overdue = open.filter(x => x.date && x.date < t);
  const lessons = S.list('lesson'), done = lessons.filter(l => l.status === 'done');
  const byTrack = Object.entries(C.tracks).map(([k, n]) => { const ls = lessons.filter(l => l.track === k), d = ls.filter(l => l.status === 'done');
    return [n, d.length, ls.length, d.length ? Math.round(U.sum(d, l => l.mastery) / d.length) : 0]; });
  const procrast = [];
  if (overdue.length) procrast.push(`${overdue.length} مهام تجاوزت موعدها.`);
  open.filter(x => (x.reschedules || 0) >= 2).slice(0, 3).forEach(x => procrast.push(`«${x.title}» أُجلت ${x.reschedules} مرات.`));
  if (open.length > 15) procrast.push(`${open.length} مهمة مفتوحة. كثرة الخيارات تشتت.`);
  const away = M.R.daysAway(); if (away >= 3) procrast.push(`مرّت ${away} أيام دون تسجيل. العودة تبدأ بخمس دقائق.`);
  const list = (arr, none) => arr.length ? `<ul>${arr.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>` : `<p class="muted">${none}</p>`;
  return `<section class="card result"><h2>آخر 28 يومًا</h2>
      <div class="step"><span>الخطوة التالية المقترحة</span><b>${U.esc(i.next[0])}</b></div>
      <h3>نقاط القوة</h3>${list(i.good, 'تحتاج إلى بيانات أكثر.')}
      <h3>نقاط الضعف</h3>${list(i.bad, 'لا إشارات ضعف واضحة.')}
      <h3>التسويف والتشتت</h3>${list(procrast, 'لا علامات تعثر الآن.')}
      <div class="row">${procrast.length ? '<button class="btn" data-act="fiveMinutes">ابدئي بخمس دقائق</button><button class="btn ghost" data-act="lighten">خففي اليوم</button>' : ''}</div>
    </section>
    <section class="card"><h2>مستوى التعلم</h2><p>${done.length} من ${lessons.length} درسًا. الإتقان بحسب تقييمك الذاتي.</p>
      <div class="scroll"><table><thead><tr><th>المسار</th><th>مكتمل</th><th>متوسط الإتقان</th></tr></thead><tbody>${byTrack.map(r => `<tr><th>${r[0]}</th><td>${r[1]} / ${r[2]}</td><td>${r[1] ? r[3] + '%' : '—'}</td></tr>`).join('')}</tbody></table></div></section>`;
}

/* ---------- مراجعة التصميم ---------- */
function design() {
  const d = M.state.dr || (M.state.dr = { title: '', context: '', files: [], scores: {} });
  const brand = S.get(d.brandId);
  const past = S.list('designReview').reverse();
  return `<section class="card"><h2>مراجعة تصميم أو ملف</h2>
      <p class="note">أنا لا أرى التصميم ولا أحلله بذكاء اصطناعي. أساعدك على تقييمه بعشرة معايير، وأفحص ألوان الصور وتباينها تقنيًا، ثم أجهز طلب مراجعة ترسلينه إلى Claude مع الملف.</p>
      <div class="grid-form">
        <div class="field"><label for="dr-title">اسم العمل</label><input id="dr-title" data-dr="title" value="${U.esc(d.title)}"></div>
        <div class="field"><label for="dr-context">الهدف والجمهور</label><input id="dr-context" data-dr="context" value="${U.esc(d.context)}"></div>
        <div class="field wide"><label for="dr-file">صورة التصميم أو ملف PDF</label><input id="dr-file" type="file" accept="image/*,application/pdf" data-change="drFile" multiple></div>
      </div>
      ${brand ? `<p class="muted">مرتبط بمشروع الهوية: ${U.esc(brand.name)}</p>` : ''}
      ${M.Files.gallery(d.files)}
      <div id="tech"></div>
      <h3>قيّمي عملك (1 ضعيف، 5 قوي)</h3>
      <ul class="criteria">${C.criteria.map(([n, q], i) => `<li><div><b>${n}</b><span>${q}</span></div><div class="scores" role="group" aria-label="${n}">${[1, 2, 3, 4, 5].map(v => `<button class="${d.scores[i] === v ? 'on' : ''}" aria-pressed="${d.scores[i] === v}" data-act="score" data-i="${i}" data-v="${v}">${v}</button>`).join('')}</div></li>`).join('')}</ul>
      <div class="row"><button class="btn" data-act="drSave">احفظي المراجعة وجهزي الطلب</button><button class="btn ghost" data-act="drClear">مراجعة جديدة</button></div>
      <div id="dr-out">${d.report ? reportBox('dr-text', d.report) : ''}${d.report && d.files.length ? '<div class="row"><button class="btn ghost" data-act="drShareFile">مشاركة الملف مع تطبيق Claude</button></div>' : ''}</div>
    </section>
    ${past.length ? `<section class="card"><h2>مراجعاتي السابقة</h2><ul class="mini">${past.map(r => `<li><button class="row-btn" data-act="drOpen" data-id="${r.id}"><b>${U.esc(r.title || 'عمل بلا اسم')}</b><span>${U.fmt(r.date)} · المتوسط ${r.avg || '—'} من 5</span></button><button class="icon-btn" data-act="drDel" data-id="${r.id}" aria-label="حذف">✕</button></li>`).join('')}</ul></section>` : ''}`;
}
M.changes.drFile = async (el) => { for (const f of el.files) { const id = await M.Files.add(f); if (id) M.state.dr.files.push(id); } M.state.dr.report = ''; M.render(); };
A.score = (el) => {
  M.state.dr.scores[el.dataset.i] = +el.dataset.v; M.state.dr.report = '';
  el.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
};
A.drClear = () => { M.state.dr = null; M.render(); };
A.drOpen = (el) => { const r = S.get(el.dataset.id); M.state.dr = { id: r.id, title: r.title, context: r.context, files: [...(r.files || [])], scores: { ...r.scores }, brandId: r.brandId, report: r.report }; M.render(); window.scrollTo(0, 0); };
A.drDel = (el) => S.removeWithUndo(el.dataset.id, 'المراجعة');
A.drSave = async () => {
  const d = M.state.dr;
  const scored = C.criteria.map((c, i) => [c[0], d.scores[i]]).filter(x => x[1]);
  if (!scored.length) return UI.toast('قيّمي معيارًا واحدًا على الأقل.');
  const avg = (U.sum(scored, x => x[1]) / scored.length).toFixed(1);
  const weak = scored.filter(x => x[1] <= 3).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]);
  const brand = S.get(d.brandId);
  d.report = wrap('راجع التصميم المرفق وفق المعايير العشرة. أعط كل معيار درجة من 5 مع سبب محدد وتعديل عملي، وقارن بتقييمي لنفسي.',
`اسم العمل: ${d.title || '-'}
الهدف والجمهور: ${d.context || '-'}${brand ? `\nالعلامة: ${brand.name} (${brand.field || '-'})\nالفكرة: ${brand.idea || '-'}\nالألوان: ${brand.colors || '-'}\nالخطوط: ${brand.fonts || '-'}` : ''}
تقييمي الذاتي:
${C.criteria.map((c, i) => `- ${c[0]}: ${d.scores[i] ? d.scores[i] + '/5' : 'لم أقيّم'}`).join('\n')}
${d.tech ? 'فحص تقني: ' + d.tech : ''}
(سأرفق ملف التصميم مع هذه الرسالة.)`);
  const item = await S.save('designReview', { id: d.id, title: d.title, context: d.context, files: d.files, scores: d.scores, brandId: d.brandId, report: d.report, date: U.today(), avg });
  d.id = item.id;
  M.render();
  UI.toast(weak.length ? `ابدئي بتحسين: ${weak.join('، ')}` : 'تقييمك مرتفع. اطلبي رأيًا خارجيًا للتأكد.', 'good');
};
A.drShareFile = async () => {
  const files = [];
  for (const id of M.state.dr.files) { const f = await M.Files.url(id); if (f) files.push(new File([f.rec.blob], f.rec.name, { type: f.rec.type })); }
  const text = document.getElementById('dr-text').value;
  if (!window.claude && navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.clipboard.writeText(text); } catch (e) {}
    try { await navigator.share({ files }); UI.toast('الصقي نص الطلب مع الملف.'); } catch (e) {}
  } else UI.toast('المشاركة غير مدعومة هنا. أرفقي الملف يدويًا في Claude.');
};
/* فحص تقني للصورة: الألوان السائدة وأعلى تباين بينها */
async function techCheck() {
  const box = document.getElementById('tech'), d = M.state.dr;
  if (!box || !d) return;
  for (const id of d.files) {
    const f = await M.Files.url(id);
    if (!f || !f.rec.type.startsWith('image/')) continue;
    try {
      const img = new Image(); img.src = f.url; await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64);
      const px = x.getImageData(0, 0, 64, 64).data, bins = new Map();
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 128) continue;
        const k = (px[i] >> 5) + ',' + (px[i + 1] >> 5) + ',' + (px[i + 2] >> 5), b = bins.get(k) || [0, 0, 0, 0];
        b[0]++; b[1] += px[i]; b[2] += px[i + 1]; b[3] += px[i + 2]; bins.set(k, b);
      }
      const total = [...bins.values()].reduce((s, b) => s + b[0], 0);
      const top = [...bins.values()].sort((a, b) => b[0] - a[0]).filter(b => b[0] / total > .02).slice(0, 5)
        .map(b => ({ rgb: [1, 2, 3].map(i => Math.round(b[i] / b[0])), share: Math.round(b[0] / total * 100) }));
      const hex = (r) => '#' + r.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
      const lum = (r) => { const [a, b, c2] = r.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * a + .7152 * b + .0722 * c2; };
      let best = 1;
      for (const a of top) for (const b of top) { const l1 = lum(a.rgb), l2 = lum(b.rgb); best = Math.max(best, (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05)); }
      d.tech = `ألوان سائدة: ${top.map(t => `${hex(t.rgb)} (${t.share}%)`).join('، ')}. أعلى تباين بينها ${best.toFixed(1)}:1.`;
      box.innerHTML = `<h4>فحص تقني تقريبي</h4><div class="swatches">${top.map(t => `<span class="swatch"><i style="background:${hex(t.rgb)}"></i><bdi>${hex(t.rgb)}</bdi> ${t.share}%</span>`).join('')}</div>
        <p>أعلى تباين بين الألوان السائدة <bdi>${best.toFixed(1)}:1</bdi>. ${best < 4.5 ? 'منخفض للنصوص الصغيرة (المعيار 4.5:1). تأكدي من وضوح أي نص.' : 'يوجد تباين كافٍ للنص إن استخدمتِ اللونين المتباعدين.'} هذا لا يقيّم جودة الفكرة أو التكوين.</p>`;
      return;
    } catch (e) {}
  }
}

/* ---------- تقارير للمراجعة ---------- */
const SCOPES = { today: 'يومي', week: 'أسبوعي', month: 'شهري', projects: 'مشاريعي', content: 'المحتوى التسويقي', cv: 'السيرة الذاتية', career: 'المسار الوظيفي', money: 'الدخل والمال' };
function buildReport(scope) {
  const t = U.today(), list = (arr, f) => arr.length ? arr.map(f).join('\n') : 'لا توجد بيانات مسجلة بعد.';
  if (scope === 'today') return wrap('قيّم يومي واقترح خطوة واحدة للغد.', goals() + M.R.text(M.R.metrics(t, t), 'تقرير اليوم'));
  if (scope === 'week') return wrap('راجع أسبوعي.', goals() + M.R.text(M.R.metrics(...M.R.week()), 'تقرير الأسبوع'));
  if (scope === 'month') return wrap('راجع شهري وحدد الاتجاه.', goals() + M.R.text(M.R.metrics(...M.R.month()), 'تقرير الشهر'));
  if (scope === 'projects') return wrap('راجع مشاريعي: ما الذي أكمله أولًا وما الذي ينقص كل مشروع؟', list(S.list('project'), p => `## ${p.name} (${C.projectStatus[p.status]})\n${p.desc || ''}\nالتحديات: ${p.challenges || '-'}\nالمهارات: ${p.skills || '-'}\nمراجعتي: ${p.review || '-'}`));
  if (scope === 'content') return wrap('راجع المحتوى التسويقي: الوضوح، الصدق، وما الذي أحسنه. لا تقترح ادعاء خبرة ليست عندي.', list(S.list('post'), p => `## ${p.platform === 'x' ? 'X' : 'TikTok'}: ${p.title}\n${p.script || p.idea || ''}\nالحالة: ${C.stagesPost[p.stage] || p.stage} | مشاهدات: ${p.views || 0} | تفاعل: ${p.engagement || 0}`));
  if (scope === 'cv') {
    const part = (k, n) => `## ${n}\n${list(S.list('career', c => c.kind === k), c => `- ${c.title}${c.detail ? ': ' + c.detail : ''}`)}`;
    const cv = S.list('cv').pop();
    return wrap('راجع سيرتي الذاتية بصراحة: ما الضعيف وما الناقص وكيف أصيغه دون مبالغة.', `${cv?.text ? '## نص السيرة\n' + cv.text + '\n\n' : '(سأرفق ملف السيرة إن وجد.)\n\n'}${part('skill', 'المهارات')}\n\n${part('experience', 'الخبرات')}\n\n${part('cert', 'الشهادات')}\n\n${part('course', 'الدورات')}\n\n${part('project', 'المشاريع')}`);
  }
  if (scope === 'career') return wrap('نظم مساري الوظيفي: ما أولوياتي هذا الأسبوع؟', list(S.list('job'), j => `- ${j.title} في ${j.company} (${C.jobStatus[j.status]})${j.requirements ? '\n  المتطلبات: ' + j.requirements : ''}`) + '\n\n## أحتاج تطويرها\n' + list(S.list('career', c => c.kind === 'need'), c => '- ' + c.title));
  const f = M.Money.summary(U.today());
  return wrap('قيّم تقدمي التجاري والمالي واقترح طريقة واقعية لزيادة الدخل تناسب مستواي.', `هدف الشهر: ${U.num(f.goal)} ${S.settings.currency}\nالمستلم: ${U.num(f.received)}\nالمستحق: ${U.num(f.outstanding)}\nالمصروفات: ${U.num(f.expenses)}\n\n## المشاريع المدفوعة والعروض\n${list(S.list('deal'), d => `- ${d.title}: ${U.num(d.value)} (${C.dealStage[d.stage]})`)}`);
}
M.changes.scope = (el) => { M.state.scope = el.value; M.render(); };
function claudeTab() {
  const scope = M.state.scope || 'week';
  return `<section class="card"><h2>تقرير جاهز لـ Claude</h2>
    <div class="field narrow"><label for="scope">ماذا تريدين مراجعته؟</label><select id="scope" data-change="scope">${UI.options(SCOPES, scope)}</select></div>
    ${reportBox('claude-text', buildReport(scope))}
    <p class="note">الربط المباشر بذكاء اصطناعي غير مفعّل. يحتاج إلى مفتاح API مدفوع وخادم وسيط يحفظه، ولن يضاف دون موافقتك.</p></section>`;
}

const goReview = (tab, scope) => { M.state.adv = tab; if (scope) M.state.scope = scope; M.go('advisor'); };
A.advTab = (el) => { M.state.adv = el.dataset.val; M.render(); };
A.reviewBrand = (el) => { const b = S.get(el.dataset.id); M.state.dr = { title: 'هوية ' + b.name, context: b.audience || '', files: [], scores: {}, brandId: b.id }; goReview('design'); };
A.reviewPost = () => goReview('claude', 'content');
A.reviewCV = () => goReview('claude', 'cv');

M.pages.advisor = () => {
  const tab = M.state.adv || 'daily';
  const body = { daily, weekly, analysis, design, claude: claudeTab }[tab]();
  return `${UI.head('المستشار', 'يعمل الآن على بياناتك المسجلة بقواعد واضحة، داخل جهازك.')}
    ${UI.tabs('adv', { daily: 'متابعة اليوم', weekly: 'مراجعة الأسبوع', analysis: 'تشخيص وخطوة تالية', design: 'مراجعة تصميم', claude: 'تقرير لـ Claude' }, tab)}${body}`;
};
M.after = M.after || {};
M.after.advisor = () => {
  document.getElementById('daily-form')?.addEventListener('submit', (e) => { e.preventDefault(); evaluateDay(e.target); });
  document.getElementById('weekly-form')?.addEventListener('submit', (e) => { e.preventDefault(); saveWeekly(e.target); });
  techCheck();
};
})();
