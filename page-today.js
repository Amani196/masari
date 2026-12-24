/* مساري — لوحة اليوم والمهام ومؤقت التركيز */
'use strict';
(() => {
const C = M.C, A = M.actions;

/* ---------- المهام ---------- */
const T = M.Tasks = {
  fields: () => [
    { k: 'title', label: 'المهمة', required: true, wide: true, ph: 'خطوة صغيرة وواضحة' },
    { k: 'date', label: 'التاريخ', type: 'date' },
    { k: 'priority', label: 'الأولوية', type: 'select', options: C.priorities, def: 'med' },
    { k: 'category', label: 'المجال', type: 'select', options: C.categories },
    { k: 'isMain', label: 'اجعليها المهمة الأساسية', type: 'checkbox' },
    { k: 'notes', label: 'تفاصيل أو خطوات', type: 'textarea' },
  ],
  planned(old, date) { const p = new Set(old?.planned || []); if (date) p.add(date); return [...p]; },
  async save(old, v) {
    const moved = old && old.date && v.date && v.date > old.date && !old.done;
    let planned = T.planned(old, v.date);
    /* إن نُقلت من يوم لم يأتِ بعد فلا تُحسب على ذلك اليوم */
    if (old && old.date && old.date !== v.date && old.date > U.today()) planned = planned.filter(d => d !== old.date);
    const item = await S.save('task', { ...old, ...v, done: old?.done || false, planned, reschedules: (old?.reschedules || 0) + (moved ? 1 : 0) });
    if (v.isMain) await T.setMain(item.id);
    return item;
  },
  edit(id, preset = {}) {
    const old = id ? S.get(id) : null;
    UI.form({ title: old ? 'تعديل المهمة' : 'مهمة جديدة', fields: T.fields(), values: old || preset,
      onSave: (v) => T.save(old, v), onDelete: old ? () => S.removeWithUndo(id, 'المهمة') : null });
  },
  async setMain(id) {
    for (const t of S.list('task', t => t.isMain && t.id !== id)) await S.patch(t.id, { isMain: false });
    await S.patch(id, { isMain: true });
  },
  async toggle(id) {
    const t = S.get(id); if (!t) return;
    const done = !t.done;
    await S.patch(id, { done, doneDate: done ? U.today() : '', isMain: done ? false : t.isMain });
    if (t.challengeId) { const ch = S.get(t.challengeId); if (ch) await S.patch(ch.id, { status: done ? 'done' : 'accepted', doneDate: done ? U.today() : '' }); }
    if (done) { UI.confetti(); UI.toast(U.pick(C.celebrations, Date.now()), 'good'); if (M.Timer.state.taskId === id) M.Timer.setTask(''); }
    M.render();
  },
  async move(id, date) {
    const t = S.get(id);
    await T.save(t, { ...t, date, isMain: false });
  },
  todays() { const t = U.today(); return S.list('task', x => !x.done && x.date === t); },
  sorted(list) { return list.sort((a, b) => (b.isMain ? 1 : 0) - (a.isMain ? 1 : 0) || (a.order ?? a.createdAt) - (b.order ?? b.createdAt)); },
  main() {
    const today = T.sorted(T.todays());
    return S.list('task', t => t.isMain && !t.done)[0] || today[0] || null;
  },
  row(t, opts = {}) {
    return `<li class="task ${t.done ? 'done' : ''}">
      <button class="tick" data-act="taskToggle" data-id="${t.id}" aria-label="${t.done ? 'إلغاء الإكمال' : 'إكمال'}: ${U.esc(t.title)}" aria-pressed="${!!t.done}">${t.done ? '✓' : ''}</button>
      <button class="task-main" data-act="taskEdit" data-id="${t.id}"><b>${U.esc(t.title)}</b>
        <span>${C.categories[t.category] || ''}${t.priority === 'high' ? ' · أولوية عالية' : ''}${opts.date && t.date ? ' · ' + U.fmt(t.date) : ''}</span></button>
      ${opts.order && !t.done ? `<span class="reorder"><button class="icon-btn" data-act="taskMove" data-id="${t.id}" data-d="-1" aria-label="أعلى" ${opts.first ? 'disabled' : ''}>▲</button><button class="icon-btn" data-act="taskMove" data-id="${t.id}" data-d="1" aria-label="أسفل" ${opts.last ? 'disabled' : ''}>▼</button></span>` : ''}
      ${opts.reschedule ? `<span class="row tight"><button class="btn small ghost" data-act="taskToday" data-id="${t.id}">اليوم</button><button class="btn small ghost" data-act="taskTomorrow" data-id="${t.id}">غدًا</button><button class="btn small ghost" data-act="taskLater" data-id="${t.id}">موعد آخر</button></span>`
        : !t.done ? `<button class="btn small ghost" data-act="timerTask" data-id="${t.id}">ابدئي</button>` : ''}
    </li>`;
  },
};
A.taskAdd = (el) => T.edit(null, { date: el?.dataset.date ?? U.today(), priority: 'med', category: el?.dataset.cat || 'learn' });
A.taskEdit = (el) => T.edit(el.dataset.id);
A.taskToggle = async (el) => {
  const t = S.get(el.dataset.id);
  if (t && !t.done) { el.closest('li, .hero')?.classList.add('completing'); await new Promise(r => setTimeout(r, 320)); }
  return T.toggle(el.dataset.id);
};
A.taskMove = async (el) => {
  const mainId = T.main()?.id, list = T.sorted(T.todays()).filter(t => t.id !== mainId);
  const i = list.findIndex(t => t.id === el.dataset.id), j = i + +el.dataset.d;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = list[i], b = list[j], oa = a.order ?? a.createdAt, ob = b.order ?? b.createdAt;
  await S.patch(a.id, { order: ob === oa ? ob + (el.dataset.d > 0 ? 1 : -1) : ob }); await S.patch(b.id, { order: oa });
  M.render();
};
M.after = M.after || {};
M.after.today = () => {
  const f = document.getElementById('quick-add'); if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = f.q.value.trim(); if (!title) return f.q.focus();
    await T.save(null, { title, date: U.today(), priority: 'med', category: f.cat.value, order: Date.now() });
    M.state.qcat = f.cat.value; M.render(); document.getElementById('qa')?.focus();
  });
};
A.taskToday = async (el) => { await T.move(el.dataset.id, U.today()); M.render(); };
A.taskTomorrow = async (el) => { await T.move(el.dataset.id, U.addDays(U.today(), 1)); M.render(); UI.toast('نُقلت إلى الغد'); };
A.taskLater = (el) => {
  const t = S.get(el.dataset.id);
  UI.form({ title: 'إعادة الجدولة', fields: [{ k: 'date', label: 'التاريخ الجديد', type: 'date', required: true }, { k: 'reason', label: 'ما سبب التأجيل؟ (اختياري)', type: 'select', options: ['', ...C.reasons] }],
    values: { date: U.addDays(U.today(), 2) },
    onSave: async (v) => {
      await T.move(t.id, v.date);
      if (v.reason) { await M.Journal.addReason(v.reason); UI.toast(C.reasonAdvice[v.reason]); }
    } });
};
A.taskMain = async (el) => { await T.setMain(el.dataset.id); UI.close(); M.render(); };
A.pickMain = () => {
  const open = T.sorted(S.list('task', t => !t.done));
  if (!open.length) return T.edit(null, { date: U.today(), priority: 'high', category: 'learn', isMain: true });
  UI.modal('اختاري المهمة الأساسية', `<ul class="pick">${open.map(t => `<li><button data-act="taskMain" data-id="${t.id}"><b>${U.esc(t.title)}</b><span>${C.categories[t.category] || ''}</span></button></li>`).join('')}</ul>`);
};
A.lighten = async () => {
  const list = T.sorted(T.todays());
  if (list.length <= 1) return UI.toast('قائمتك خفيفة بالفعل.');
  if (!(await UI.confirm(`سأُبقي «${list[0].title}» لليوم وأنقل ${list.length - 1} إلى الغد. هل تريدين ذلك؟`, 'خففي اليوم'))) return;
  for (const t of list.slice(1)) await T.move(t.id, U.addDays(U.today(), 1));
  M.render(); UI.toast('خُففت الخطة. ركزي على واحدة.', 'good');
};
A.moveOverdue = async () => {
  /* توزيع المتأخرات على الأيام القادمة بدل تكديسها في يوم واحد */
  const list = T.sorted(S.list('task', t => !t.done && t.date && t.date < U.today()));
  for (let i = 0; i < list.length; i++) await T.move(list[i].id, U.addDays(U.today(), 1 + Math.floor(i / 2)));
  M.render(); UI.toast(`وُزعت ${list.length} مهام بمعدل مهمتين يوميًا من الغد.`, 'good');
};
A.distracted = () => { M.state.calm = !M.state.calm; M.render(); };

/* ---------- السجل اليومي ---------- */
const J = M.Journal = {
  id: (d) => 'journal-' + d,
  get: (d = U.today()) => S.get('journal-' + d) || { id: 'journal-' + d, date: d },
  save: (patch, d = U.today()) => S.save('journal', { ...J.get(d), ...patch }),
  addReason: (r) => J.save({ reasons: [...(J.get().reasons || []), r] }),
};
A.rate = async (el) => { await J.save({ rating: +el.dataset.val }); M.render(); };
A.logTime = () => UI.form({ title: 'تسجيل وقت', fields: [
    { k: 'minutes', label: 'المدة بالدقائق', type: 'number', required: true }, { k: 'kind', label: 'النوع', type: 'select', options: C.timeKinds },
    { k: 'date', label: 'التاريخ', type: 'date', required: true }, { k: 'note', label: 'على ماذا عملتِ؟', wide: true }],
  values: { date: U.today(), kind: 'learn' },
  onSave: async (v) => { if (v.minutes > 1440) return UI.toast('المدة أكبر من يوم كامل.', 'bad'); await S.save('session', { ...v, source: 'manual' }); UI.toast('سُجل الوقت', 'good'); } });
A.sessionDel = (el) => S.removeWithUndo(el.dataset.id, 'سجل الوقت');

/* ---------- مؤقت التركيز ---------- */
const KEY = 'masari.timer';
const Timer = M.Timer = {
  state: { phase: 'focus', minutes: 25, left: 25 * 60, endAt: 0, taskId: '', kind: 'learn' },
  load() {
    Timer.state.minutes = +S.settings.focusMin; Timer.state.left = Timer.state.minutes * 60;
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) Object.assign(Timer.state, s); } catch (e) {}
  },
  persist() { try { localStorage.setItem(KEY, JSON.stringify(Timer.state)); } catch (e) {} },
  running: () => !!Timer.state.endAt,
  left: () => Timer.running() ? Math.max(0, Math.round((Timer.state.endAt - Date.now()) / 1000)) : Timer.state.left,
  elapsed: () => Timer.state.minutes * 60 - Timer.left(),
  start() {
    if (Timer.running()) return;
    if (Timer.state.left <= 0) Timer.state.left = Timer.state.minutes * 60;
    Timer.state.endAt = Date.now() + Timer.state.left * 1000;
    Timer.persist(); Timer.unlockAudio(); M.render();
  },
  pause() { Timer.state.left = Timer.left(); Timer.state.endAt = 0; Timer.persist(); M.render(); },
  set(minutes, phase = 'focus') { Object.assign(Timer.state, { phase, minutes, left: minutes * 60, endAt: 0 }); Timer.persist(); },
  reset() { Timer.set(Timer.state.minutes, Timer.state.phase); M.render(); },
  setTask(id) {
    Timer.state.taskId = id;
    const t = S.get(id);
    if (t) Timer.state.kind = t.category === 'learn' ? 'learn' : ['design', 'project'].includes(t.category) ? 'practice' : 'work';
    Timer.persist();
  },
  async log(seconds, dateMs) {
    const minutes = Math.round(seconds / 60);
    if (Timer.state.phase !== 'focus' || minutes < 1) return false;
    await S.save('session', { date: U.ymd(new Date(dateMs || Date.now())), minutes, kind: Timer.state.kind, taskId: Timer.state.taskId, source: 'timer' });
    return true;
  },
  async stopAndLog() {
    const ok = await Timer.log(Timer.elapsed());
    Timer.set(Timer.state.minutes, Timer.state.phase); M.render();
    UI.toast(ok ? 'سُجل الوقت الذي أنجزتِه.' : 'أقل من دقيقة، لم يُسجل شيء.', ok ? 'good' : '');
  },
  ctx: null,
  unlockAudio() { try { Timer.ctx = Timer.ctx || new (window.AudioContext || window.webkitAudioContext)(); Timer.ctx.resume(); } catch (e) {} },
  beep() {
    if (!S.settings.sound || !Timer.ctx) return;
    try {
      [0, .35, .7].forEach(t => { const o = Timer.ctx.createOscillator(), g = Timer.ctx.createGain(); o.frequency.value = 660; o.connect(g); g.connect(Timer.ctx.destination);
        g.gain.setValueAtTime(.15, Timer.ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, Timer.ctx.currentTime + t + .3); o.start(Timer.ctx.currentTime + t); o.stop(Timer.ctx.currentTime + t + .3); });
    } catch (e) {}
  },
  finishing: false,
  async tick() {
    Timer.paint();
    if (!Timer.running() || Timer.left() > 0 || Timer.finishing) return;
    Timer.finishing = true;
    const { phase, minutes, endAt } = Timer.state;
    const late = Date.now() - endAt > 5 * 60 * 1000;
    Timer.state.endAt = 0; Timer.state.left = 0; Timer.persist();
    if (phase === 'focus') {
      let count = true;
      if (late) count = await UI.confirm(`انتهت جلسة ${minutes} دقيقة بينما كان التطبيق مغلقًا. هل عملتِ خلالها؟`, 'نعم، سجليها');
      if (count) { await Timer.log(minutes * 60, endAt); UI.toast(`اكتملت جلسة ${minutes} دقيقة. خذي راحة قصيرة.`, 'good'); }
      Timer.set(+S.settings.breakMin, 'break');
    } else { UI.toast('انتهت الراحة. جاهزة لجلسة جديدة؟'); Timer.set(+S.settings.focusMin, 'focus'); }
    Timer.beep(); M.render(); Timer.finishing = false;
  },
  clock: (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`,
  paint() {
    const s = Timer.left(), txt = Timer.clock(s);
    document.querySelectorAll('[data-clock]').forEach(e => e.textContent = txt);
    const ring = document.querySelector('[data-ring]');
    if (ring) ring.style.setProperty('--p', (1 - s / (Timer.state.minutes * 60 || 1)) * 100);
    const mini = document.getElementById('mini-timer');
    if (mini) { mini.hidden = !Timer.running() || M.route() === 'today'; if (!mini.hidden) mini.textContent = `${Timer.state.phase === 'focus' ? 'تركيز' : 'راحة'} ${txt}`; }
  },
  card() {
    const st = Timer.state, running = Timer.running(), task = S.get(st.taskId), paused = !running && st.left < st.minutes * 60 && st.left > 0;
    const open = M.Tasks.sorted(S.list('task', t => !t.done));
    return `<section class="card timer" id="timer-card" aria-label="مؤقت التركيز">
      <h2>${st.phase === 'focus' ? 'مؤقت التركيز' : 'وقت الراحة'}</h2>
      <p class="timer-note">${running ? (st.phase === 'focus' ? 'أنتِ في جلسة تركيز. تنفسي بهدوء وأكملي، فكل دقيقة تقربك من هدفك.' : 'وقت راحة يستحقه عقلك. اشربي ماءً وتمدّدي قليلًا.') : st.phase === 'focus' ? 'حان وقت أن نخطط للمستقبل. جهزي كوبًا من مشروبك المفضل، وابتعدي عن المشتتات، وأحضري ورقة وقلمًا، ثم اضغطي «ابدئي» لنبدأ المؤقت معًا.' : 'استريحي قليلًا، فقد أنجزتِ جلسة جميلة.'}</p>
      <div class="ring" data-ring style="--p:${(1 - Timer.left() / (st.minutes * 60 || 1)) * 100}"><div><span class="clock" data-clock dir="ltr">${Timer.clock(Timer.left())}</span><small>${task ? U.esc(task.title) : st.minutes + ' دقيقة'}</small></div></div>
      <div class="row center">
        ${running ? '<button class="btn" data-act="timerPause">إيقاف مؤقت</button>' : `<button class="btn" data-act="timerStart">${paused ? 'استئناف' : 'ابدئي'}</button>`}
        <button class="btn ghost" data-act="timerReset">إعادة</button>
        ${(running || paused) && st.phase === 'focus' ? '<button class="btn ghost" data-act="timerStop">إنهاء وتسجيل</button>' : ''}
      </div>
      <div class="row center presets">
        <button class="pill ${st.phase === 'focus' && st.minutes === +S.settings.focusMin ? 'on' : ''}" data-act="timerPreset" data-m="${+S.settings.focusMin}" data-p="focus">تركيز ${+S.settings.focusMin}</button>
        <button class="pill ${st.phase === 'break' ? 'on' : ''}" data-act="timerPreset" data-m="${+S.settings.breakMin}" data-p="break">راحة ${+S.settings.breakMin}</button>
        <button class="pill" data-act="timerCustom">مدة مخصصة</button>
      </div>
      <div class="pair">
        <div class="field"><label for="timer-task">أعمل على</label><select id="timer-task" data-change="timerSelect">${UI.options({ '': 'دون مهمة محددة', ...Object.fromEntries(open.map(t => [t.id, t.title])) }, st.taskId)}</select></div>
        <div class="field"><label for="timer-kind">يُحتسب كـ</label><select id="timer-kind" data-change="timerKind">${UI.options(C.timeKinds, st.kind)}</select></div>
      </div>
    </section>`;
  },
};
A.timerStart = () => Timer.start();
A.timerPause = () => Timer.pause();
A.timerReset = () => Timer.reset();
A.timerStop = () => Timer.stopAndLog();
A.timerPreset = async (el) => {
  if (Timer.running() && !(await UI.confirm('هناك جلسة جارية. هل تريدين إلغاءها دون تسجيل؟', 'ألغيها'))) return;
  Timer.set(+el.dataset.m, el.dataset.p); M.render();
};
A.timerCustom = () => UI.form({ title: 'مدة مخصصة', fields: [{ k: 'm', label: 'الدقائق (1 إلى 180)', type: 'number', required: true }], values: { m: Timer.state.minutes },
  onSave: (v) => { Timer.set(Math.min(180, Math.max(1, Math.round(v.m)))); } });
A.timerTask = (el) => {
  if (Timer.running()) return UI.toast('أوقفي الجلسة الجارية أولًا.');
  Timer.set(+S.settings.focusMin); Timer.setTask(el.dataset.id); Timer.start(); M.go('today');
};
A.fiveMinutes = async (el) => {
  if (Timer.running()) return UI.toast('هناك جلسة جارية بالفعل.');
  const t = el?.dataset.id ? S.get(el.dataset.id) : T.main();
  Timer.set(5); Timer.setTask(t ? t.id : ''); Timer.start(); M.go('today');
  UI.toast('خمس دقائق فقط. بعدها قرري إن كنتِ ستكملين.', 'good');
};
M.changes = M.changes || {};
M.changes.timerSelect = (el) => { Timer.setTask(el.value); M.render(); };
M.changes.timerKind = (el) => { Timer.state.kind = el.value; Timer.persist(); };

/* ---------- تحدي اليوم ---------- */
const Ch = M.Challenge = {
  id: (d = U.today()) => 'challenge-' + d,
  get: (d = U.today()) => S.get(Ch.id(d)) || { id: Ch.id(d), date: d, swaps: 0, status: 'open' },
  of(c) { if (c.title) return { kind: c.kind, title: c.title, desc: c.desc, min: c.min, intro: c.intro, sections: c.sections }; return C.brief(U.daySeed(c.date) + (c.swaps || 0) * 37); },
  streak() {
    let d = U.today(), n = 0;
    if (S.get(Ch.id(d))?.status !== 'done') d = U.addDays(d, -1);
    while (S.get(Ch.id(d))?.status === 'done') { n++; d = U.addDays(d, -1); }
    return n;
  },
  card() {
    const c = Ch.get(), x = Ch.of(c), n = Ch.streak(), total = S.list('challenge', k => k.status === 'done').length;
    const meta = `<p class="muted">حوالي ${x.min} دقيقة${n ? ` · سلسلة ${n} ${n === 1 ? 'يوم' : 'أيام'}` : ''}${total ? ` · أنجزتِ ${total} تحديًا` : ''}</p>`;
    let body;
    if (c.status === 'done') body = `<p class="win">أنجزتِ تحدي اليوم. عودي غدًا لتحدٍ جديد.</p>${c.note ? `<p class="pre">${U.esc(c.note)}</p>` : ''}${M.Files.gallery(c.files)}`;
    else if (c.status === 'accepted') body = `${meta}<div class="row"><button class="btn" data-act="chDone">أنجزته</button><button class="btn ghost" data-act="timerTask" data-id="${U.esc(c.taskId || '')}" ${c.taskId ? '' : 'hidden'}>ابدئي جلسة</button></div>`;
    else body = `${meta}<div class="row"><button class="btn" data-act="chAccept">أقبل التحدي</button>${(c.swaps || 0) < 2 ? '<button class="btn ghost" data-act="chSwap">تحدٍ آخر</button>' : ''}</div>`;
    return `<section class="card challenge"><span class="sticker">تحدي اليوم · ${C.challengeKinds[x.kind]}</span><h2>${U.esc(x.title)}</h2>${x.sections ? `<p class="lead">${U.esc(x.intro)}</p>${(() => { const row = s => `<div><dt>${U.esc(s[0])}</dt><dd>${U.esc(s[1])}</dd></div>`; return `<dl class="brief-list">${row(x.sections[0])}${row(x.sections[2])}</dl><details class="brief-more"><summary>الألوان ومعلومات مهمة لك</summary><dl class="brief-list">${row(x.sections[1])}${row(x.sections[3])}</dl></details>`; })()}` : `<p class="pre brief">${U.esc(x.desc)}</p>`}
      <p class="portfolio-note">${c.status === 'done' ? 'أضيفي هذا العمل إلى البورتفوليو الآن.' : 'نفذي هذه المهمة لنضيفها إلى البورتفوليو.'}</p>${body}</section>`;
  },
};
A.chSwap = async () => { const c = Ch.get(); await S.save('challenge', { ...c, swaps: (c.swaps || 0) + 1 }); M.render(); };
A.chAccept = async () => {
  const c = Ch.get(), x = Ch.of(c);
  const t = await T.save(null, { title: 'تحدي: ' + x.title, notes: x.desc, date: U.today(), priority: 'high', category: x.kind === 'study' ? 'learn' : 'design', isMain: true });
  await S.patch(t.id, { challengeId: c.id });
  await S.save('challenge', { ...c, ...x, status: 'accepted', taskId: t.id });
  UI.toast('بدأ التحدي. صار مهمتك الأساسية اليوم.', 'good'); M.render();
};
A.chDone = () => {
  const c = Ch.get();
  UI.form({ title: 'أنجزتِ التحدي', submit: 'سجلي الإنجاز', fields: [{ k: 'note', label: 'ماذا صنعتِ؟ (اختياري)', type: 'textarea', rows: 3, wide: true }, { k: 'files', label: 'صورة العمل (اختياري)', type: 'files' }], values: c,
    onSave: async (v) => {
      await S.save('challenge', { ...c, ...v, status: 'done', doneDate: U.today() });
      if (c.taskId && S.get(c.taskId) && !S.get(c.taskId).done) await S.patch(c.taskId, { done: true, doneDate: U.today(), isMain: false });
      UI.confetti(); UI.toast('تحدٍ مكتمل. هذا ما يبني المهارة فعلًا.', 'good');
    } });
};

/* ---------- مشهد الصباح ---------- */
const scene = (h) => {
  const night = h >= 18 || h < 5, high = h >= 11 && h < 17;
  const sky = night
    ? '<circle cx="168" cy="40" r="17" style="fill:var(--sun)"/><circle cx="176" cy="35" r="15" style="fill:var(--scene-bg)"/><g style="fill:var(--sun)"><circle cx="120" cy="28" r="2"/><circle cx="140" cy="58" r="1.600"/><circle cx="196" cy="68" r="2"/></g>'
    : `<g class="rays" style="transform-origin:${high ? '170px 30px' : '170px 62px'}"><g stroke="var(--sun)" stroke-width="4" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="170" y1="${high ? 30 : 62}" x2="170" y2="${high ? 8 : 40}" transform="rotate(${a} 170 ${high ? 30 : 62})"/>`).join('')}</g></g><circle cx="170" cy="${high ? 30 : 62}" r="16" style="fill:var(--sun)"/>`;
  return `<svg class="scene-art" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
    ${sky}
    <g style="fill:var(--card)" opacity=".9"><ellipse cx="62" cy="34" rx="22" ry="9"/><ellipse cx="80" cy="28" rx="16" ry="9"/></g>
    <rect x="8" y="122" width="224" height="8" rx="4" style="fill:var(--scene-desk)"/>
    <g class="steam" fill="none" stroke="var(--muted)" stroke-width="2.500" stroke-linecap="round" opacity=".6"><path d="M96 86c-6-8 6-12 0-20"/><path d="M110 88c-6-8 6-12 0-20"/></g>
    <path d="M82 92h46v14a20 20 0 01-20 20h-6a20 20 0 01-20-20z" style="fill:var(--accent)"/><path d="M128 98h6a8 8 0 010 16h-8" fill="none" stroke="var(--accent)" stroke-width="5"/>
    <rect x="86" y="96" width="38" height="6" rx="3" style="fill:var(--pink)"/>
    <g transform="rotate(-18 190 118)"><rect x="168" y="112" width="52" height="9" rx="2" style="fill:var(--sun)"/><path d="M168 112l-12 4.500 12 4.500z" style="fill:var(--peach)"/><rect x="214" y="112" width="8" height="9" rx="2" style="fill:var(--pink)"/></g>
    <g><path d="M30 122c-2-14 2-24 12-30-4 10-4 20-2 30z" style="fill:var(--leaf)"/><path d="M46 122c4-12 12-18 22-18-6 6-10 12-12 18z" style="fill:var(--leaf)"/><rect x="26" y="116" width="26" height="8" rx="3" style="fill:var(--pink)"/></g>
  </svg>`;
};

/* ---------- الصفحة ---------- */
M.pages.today = () => {
  const today = U.today(), now = new Date(), hour = now.getHours(), s = S.settings;
  const main = T.main();
  const others = T.sorted(T.todays()).filter(t => t.id !== main?.id);
  const done = S.list('task', t => t.done && t.doneDate === today);
  const overdue = T.sorted(S.list('task', t => !t.done && t.date && t.date < today));
  const j = J.get();
  const sessions = S.list('session', x => x.date === today);
  const msgs = [...C.messages, ...String(s.messages || '').split('\n').map(x => x.trim()).filter(Boolean)];
  const msg = U.pick(msgs, U.daySeed(today) + (M.state.msg || 0));
  const away = M.R.daysAway();
  const calm = M.state.calm;
  const limit = Math.max(1, +s.maxToday || 5);
  const shown = M.state.allTasks ? others : others.slice(0, limit - 1);
  const [wa] = M.R.week();
  const friday = now.getDay() === 5 && hour >= 17;
  const lastFriday = U.addDays(today, -((now.getDay() + 2) % 7));
  const weeklyDue = (friday || now.getDay() === 6) && !S.list('review', r => r.kind === 'weekly' && r.date >= lastFriday).length;
  const backupDue = +s.backupDays > 0 && (S.list('task').length + S.list('session').length + S.list('project').length > 2) &&
    (!s.lastBackup || s.lastBackup <= U.addDays(today, -s.backupDays));

  const banners = [
    weeklyDue ? `<div class="banner"><span>حان وقت المراجعة الأسبوعية. «أرسلي لي الأعمال والإنجازات التي حققتِها هذا الأسبوع حتى نراجع تقدمك.»</span><button class="btn small" data-act="goWeekly">ابدئي المراجعة</button></div>` : '',
    backupDue ? `<div class="banner soft"><span>${s.lastBackup ? 'آخر نسخة احتياطية: ' + U.fmt(s.lastBackup) : 'لم تحفظي نسخة احتياطية خارج التطبيق بعد.'}</span><button class="btn small ghost" data-act="exportData">صدّري الآن</button></div>` : '',
    away >= 4 ? `<div class="banner soft"><span>عودتك بعد ${away} أيام إنجاز بحد ذاته. لا تعوضي ما فات، ابدئي بخطوة واحدة.</span></div>` : '',
    M.R.struggling() ? `<div class="banner soft"><span>تراكمت بعض الأمور مؤخرًا. اقتراحي خطة أخف: مهمة واحدة وجلسة خمس دقائق.</span><span class="row tight"><button class="btn small ghost" data-act="lighten">خففي اليوم</button>${overdue.length ? '<button class="btn small ghost" data-act="moveOverdue">وزعي المتأخرات</button>' : ''}</span></div>` : '',
  ].join('');

  const hero = `<section class="card hero">
      <p class="q">مهمتك اليوم</p>
      ${main ? `<h2>${U.esc(main.title)}</h2>
        <p class="muted-on ${main.challengeId ? '' : 'clamp'}">${C.categories[main.category] || ''}${main.challengeId ? ' · تفاصيل العميل في بطاقة التحدي' : main.notes ? ' · ' + U.esc(main.notes) : ''}</p>
        <div class="row">
          <button class="btn light" data-act="timerTask" data-id="${main.id}">بدء المهمة</button>
          <button class="btn outline" data-act="fiveMinutes" data-id="${main.id}">ابدئي بخمس دقائق</button>
          <button class="btn outline" data-act="taskToggle" data-id="${main.id}">تمت</button>
          <button class="link-on" data-act="pickMain">تغيير</button>
        </div>`
      : `<h2>${done.length ? 'أنجزتِ ما خططتِ له. يمكنك التوقف هنا.' : 'لم تحددي مهمة بعد.'}</h2>
        <div class="row"><button class="btn light" data-act="pickMain">حددي مهمة</button><button class="btn outline" data-act="fiveMinutes">ابدئي بخمس دقائق</button></div>`}
    </section>`;

  const name = s.name ? ' يا ' + U.esc(s.name) : '';
  const hello = hour >= 5 && hour < 12 ? 'صباح الخير' : 'مساء الخير';
  const head = `<section class="scene"><div class="greet"><p>${U.fmt(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <h1>${hello}${name}</h1>
      <button class="motto" data-act="nextMsg" title="رسالة أخرى">${U.esc(msg)}</button></div>${scene(hour)}</section>`;
  const calmBtn = `<button class="btn ghost calm-btn" data-act="distracted">${calm ? 'عرض كل اللوحة' : 'أنا مشتتة، أعطيني خطوة واحدة'}</button>`;

  if (calm) return `${head}${calmBtn}<div class="calm">${hero}${Timer.card()}</div>`;

  return `${head}${banners}
  <div class="duo">${hero}${Ch.card()}</div>
  <div class="cols">
    <div class="col">
      <section class="card">
        <header><h2>بقية مهام اليوم</h2></header>
        <form id="quick-add" class="quick"><label class="sr" for="qa">مهمة جديدة لليوم</label><input id="qa" name="q" placeholder="اكتبي مهمة ثم اضغطي إضافة" autocomplete="off" enterkeyhint="done"><select name="cat" aria-label="المجال">${UI.options(C.categories, M.state.qcat || 'learn')}</select><button class="btn" type="submit">أضيفي</button></form>
        ${shown.length ? `<ul class="tasks">${shown.map((t, i) => T.row(t, { order: true, first: i === 0, last: i === shown.length - 1 })).join('')}</ul>` : UI.empty(main ? 'لا مهام أخرى. هذا جيد للتركيز.' : 'أضيفي أول مهمة لليوم.')}
        ${others.length > shown.length ? `<button class="link" data-act="showAll">عرض ${others.length - shown.length} إضافية</button>` : ''}
        <div class="row tight">${others.length ? '<button class="link" data-act="lighten">قللي مهام اليوم</button>' : ''}<button class="link" data-act="taskAdd">مهمة مفصلة بموعد</button><button class="link" data-act="allTasks">كل المهام والمواعيد القادمة</button></div>
      </section>
      ${overdue.length ? `<details class="card" ${M.state.overdueOpen ? 'open' : ''}><summary data-act="overdueToggle">بانتظار موعد جديد (${overdue.length})</summary><p class="muted">التأخير لا يعني الفشل. اختاري موعدًا يناسبك أو احذفي ما لم يعد مهمًا.</p><ul class="tasks">${overdue.map(t => T.row(t, { date: true, reschedule: true })).join('')}</ul></details>` : ''}
      <section class="card">
        <header><h2>أنجزتِ اليوم</h2>${done.length ? UI.chip(done.length + '', 'good') : ''}</header>
        ${done.length ? `<ul class="tasks">${done.map(t => T.row(t)).join('')}</ul>` : UI.empty('ما تكملينه اليوم يظهر هنا.')}
      </section>
    </div>
    <div class="col">
      ${Timer.card()}
      <section class="card">
        <header><h2>وقت اليوم</h2><button class="btn small ghost" data-act="logTime">+ تسجيل يدوي</button></header>
        <div class="stats three">${Object.entries(C.timeKinds).map(([k, l]) => UI.stat(l, U.mins(U.sum(sessions.filter(x => x.kind === k), x => x.minutes)))).join('')}</div>
        ${sessions.length ? `<details><summary>الجلسات (${sessions.length})</summary><ul class="mini">${sessions.map(x => `<li><span>${C.timeKinds[x.kind]} · ${U.mins(x.minutes)}${x.note ? ' · ' + U.esc(x.note) : S.get(x.taskId) ? ' · ' + U.esc(S.get(x.taskId).title) : ''}</span><button class="icon-btn" data-act="sessionDel" data-id="${x.id}" aria-label="حذف">✕</button></li>`).join('')}</ul></details>` : ''}
      </section>
    </div>
  </div>
  <section class="card">
    <header><h2>سجل اليوم</h2><span class="muted" id="saved-note">يُحفظ تلقائيًا</span></header>
    <div class="grid-form three">
      <div class="field"><label for="j-learned">ما الذي تعلمتِه؟</label><textarea id="j-learned" data-journal="learned" rows="4">${U.esc(j.learned)}</textarea></div>
      <div class="field"><label for="j-applied">ما الذي طبقتِه عمليًا؟</label><textarea id="j-applied" data-journal="applied" rows="4">${U.esc(j.applied)}</textarea></div>
      <div class="field"><label for="j-notes">ملاحظات وأفكار</label><textarea id="j-notes" data-journal="notes" rows="4">${U.esc(j.notes)}</textarea></div>
    </div>
    <div class="row between">
      <div class="rating"><span>كيف كان يومك؟</span>${['صعب', 'أقل من المعتاد', 'مقبول', 'جيد', 'ممتاز'].map((l, i) => `<button class="pill ${j.rating === i + 1 ? 'on' : ''}" aria-pressed="${j.rating === i + 1}" data-act="rate" data-val="${i + 1}">${l}</button>`).join('')}</div>
      <button class="btn" data-act="goDaily">مراجعة نهاية اليوم</button>
    </div>
  </section>
  ${calmBtn}`;
};
A.nextMsg = () => { M.state.msg = (M.state.msg || 0) + 1; M.render(); };
A.showAll = () => { M.state.allTasks = true; M.render(); };
A.overdueToggle = (el) => { M.state.overdueOpen = !el.parentElement.open; };
A.goDaily = () => { M.state.adv = 'chat'; M.state.startFlow = 'daily'; M.go('advisor'); };
A.goWeekly = () => { M.state.adv = 'chat'; M.state.startFlow = 'weekly'; M.go('advisor'); };
A.allTasks = () => {
  const open = T.sorted(S.list('task', t => !t.done)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  UI.modal('كل المهام المفتوحة', `<div class="row"><button class="btn small" data-act="taskAdd">+ مهمة</button></div>${open.length ? `<ul class="tasks">${open.map(t => T.row(t, { date: true })).join('')}</ul>` : UI.empty('لا توجد مهام مفتوحة.')}`);
};
})();
