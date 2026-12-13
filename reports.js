/* مساري — الحسابات والتقارير. تُحسب الإنجازات مما اكتمل فعلًا فقط */
'use strict';
(() => {
const R = M.R = {};
const ws = () => +S.settings.weekStart;

R.week = (d = U.today()) => { const a = U.weekStart(d, ws()); return [a, U.addDays(a, 6)]; };
R.month = (d = U.today()) => [U.monthStart(d), U.monthEnd(d)];

R.payments = () => S.list('deal').flatMap(d => (d.payments || []).map(p => ({ ...p, deal: d })));

R.metrics = (a, b) => {
  const inR = (d) => U.inRange(d, a, b);
  const tasks = S.list('task');
  const done = tasks.filter(t => t.done && inR(t.doneDate));
  /* غير المكتملة: ما كان مخططًا خلال الفترة ولم يُنجز حتى نهايتها */
  const missed = tasks.filter(t => (t.planned || []).some(d => inR(d) && d <= U.today()) && !(t.done && t.doneDate <= b));
  const sessions = S.list('session', s => inR(s.date));
  const min = (k) => U.sum(sessions.filter(s => s.kind === k), s => s.minutes);
  const lessons = S.list('lesson', l => l.status === 'done' && inR(l.doneDate));
  const touched = S.list('lesson', l => (l.activity || []).some(inR));
  const projects = S.list('project');
  const advanced = [...projects, ...S.list('brand')].filter(p => (p.activity || []).some(inR));
  const projectsDone = [...projects.filter(p => p.status === 'done' && inR(p.doneDate)), ...S.list('brand', x => inR(x.doneDate))];
  const challenges = S.list('challenge', c => c.status === 'done' && inR(c.doneDate));
  const posts = S.list('post', p => p.stage === 'published' && inR(p.date));
  const applied = S.list('job', j => inR(j.appliedDate));
  const jobMoves = S.list('job').flatMap(j => (j.history || []).filter(h => inR(h.date)).map(h => ({ ...h, job: j })));
  const received = U.sum(R.payments().filter(p => inR(p.date)), p => p.amount);
  const expenses = U.sum(S.list('expense', e => inR(e.date)), e => e.amount);
  const skills = [...new Set([...lessons.map(l => l.title), ...projectsDone.flatMap(p => String(p.skills || '').split(/[،,\n]/).map(x => x.trim()).filter(Boolean))])];
  const journals = S.list('journal', j => inR(j.date));

  const active = new Set([...done.map(t => t.doneDate), ...sessions.map(s => s.date), ...lessons.map(l => l.doneDate),
    ...journals.filter(j => j.learned || j.applied).map(j => j.date), ...challenges.map(c => c.doneDate)]);
  const end = b < U.today() ? b : U.today();
  const first = S.meta.firstDay || U.today();
  let workdays = 0, activeWork = 0;
  for (let d = a > first ? a : first; d <= end; d = U.addDays(d, 1)) {
    if (S.settings.workDays.includes(U.parse(d).getDay())) { workdays++; if (active.has(d)) activeWork++; }
  }
  const ratings = journals.map(j => +j.rating).filter(Boolean);
  return {
    a, b, done, missed, sessions, learnMin: min('learn'), practiceMin: min('practice'), workMin: min('work'),
    totalMin: U.sum(sessions, s => s.minutes), focusCount: sessions.filter(s => s.source === 'timer').length,
    lessons, touched, advanced, projectsDone, posts, applied, jobMoves, received, expenses, net: received - expenses,
    skills, journals, challenges, activeDays: active.size, workdays, activeWork,
    commitment: workdays ? U.pct(activeWork, workdays) : null,
    rating: ratings.length ? (U.sum(ratings, x => x) / ratings.length).toFixed(1) : null,
    achievements: done.length + lessons.length + projectsDone.length + posts.length + applied.length + challenges.length,
  };
};

R.insights = (m) => {
  const good = [], bad = [], next = [];
  if (m.done.length) good.push(`أكملتِ ${m.done.length} من المهام.`);
  if (m.totalMin >= 120) good.push(`خصصتِ ${U.mins(m.totalMin)} للتعلم والعمل.`);
  if (m.lessons.length) good.push(`أتقنتِ ${m.lessons.length} من الدروس.`);
  if (m.projectsDone.length) good.push(`أنهيتِ ${m.projectsDone.length} من المشاريع.`);
  if (m.posts.length) good.push(`نشرتِ ${m.posts.length} من المحتوى.`);
  if (m.applied.length) good.push(`قدمتِ على ${m.applied.length} من الفرص.`);
  if (m.received) good.push(`استلمتِ ${U.num(m.received)} ${S.settings.currency}.`);
  if (m.commitment !== null && m.commitment >= 70) good.push(`التزام جيد: ${m.activeWork} من ${m.workdays} أيام عمل.`);

  if (!m.totalMin) { bad.push('لم يُسجل أي وقت تعلم أو تطبيق في هذه الفترة.'); next.push('احجزي جلسة 25 دقيقة في أول يوم عمل وحددي موضوعها الآن.'); }
  if (m.learnMin > 60 && m.practiceMin < m.learnMin / 2) { bad.push(`التعلم (${U.mins(m.learnMin)}) أكبر بكثير من التطبيق (${U.mins(m.practiceMin)}).`); next.push('بعد كل درس نفذي تمرينه قبل فتح درس جديد.'); }
  if (m.missed.length > m.done.length && m.missed.length >= 3) { bad.push(`المهام غير المكتملة (${m.missed.length}) أكثر من المكتملة.`); next.push(`خططي لعدد أقل: ${Math.max(1, Math.min(3, Math.ceil(m.done.length / 5) || 1))} مهام يوميًا.`); }
  const stuck = S.list('task', t => !t.done && (t.reschedules || 0) >= 3);
  if (stuck.length) { bad.push(`«${stuck[0].title}» أُعيدت جدولتها ${stuck[0].reschedules} مرات.`); next.push(`قسمي «${stuck[0].title}» إلى خطوة تستغرق عشر دقائق، أو احذفيها إن لم تعد مهمة.`); }
  if (!m.projectsDone.length && !m.advanced.length) { bad.push('لا يوجد تقدم مسجل في المشاريع.'); next.push('اختاري مشروعًا واحدًا وحددي له تسليمًا صغيرًا هذا الأسبوع.'); }
  if (!m.posts.length) { bad.push('لم يُنشر محتوى.'); next.push('انشري شيئًا واحدًا بسيطًا من عملك الفعلي، مثل قبل وبعد.'); }
  if (!m.applied.length && S.list('job', j => j.status === 'toapply').length) next.push('لديك فرص بحالة «سيتم التقديم». قدمي على واحدة.');
  const reasons = {};
  m.journals.forEach(j => (j.reasons || []).forEach(r => reasons[r] = (reasons[r] || 0) + 1));
  const top = Object.entries(reasons).sort((x, y) => y[1] - x[1])[0];
  if (top) { bad.push(`أكثر عائق تكرر: ${top[0]} (${top[1]}).`); next.unshift(M.C.reasonAdvice[top[0]]); }
  if (!next.length) next.push('حافظي على الإيقاع نفسه وارفعي صعوبة تمرين واحد.');
  return { good, bad, next: next.slice(0, 4) };
};

/* أيام العمل المتتالية التي سُجل فيها شيء فعلي */
R.activeSet = () => {
  const s = new Set();
  S.list('task', t => t.done && t.doneDate).forEach(t => s.add(t.doneDate));
  S.list('session').forEach(x => s.add(x.date));
  S.list('lesson', l => l.status === 'done' && l.doneDate).forEach(l => s.add(l.doneDate));
  S.list('journal', j => j.learned || j.applied).forEach(j => s.add(j.date));
  return s;
};
R.streak = () => {
  const s = R.activeSet(); let d = U.today(), n = 0;
  if (!s.has(d)) d = U.addDays(d, -1);
  while (s.has(d)) { n++; d = U.addDays(d, -1); }
  return n;
};

/* كشف التعثر المتكرر لاقتراح خطة أخف */
R.struggling = () => {
  const t = U.today();
  const overdue = S.list('task', x => !x.done && x.date && x.date < t).length;
  const recent = S.list('journal', j => U.inRange(j.date, U.addDays(t, -6), t) && (j.reasons || []).length).length;
  const moved = S.list('task', x => !x.done && (x.reschedules || 0) >= 3).length;
  return overdue >= 4 || recent >= 3 || moved >= 2;
};
R.daysAway = () => {
  const dates = [...S.list('session').map(s => s.date), ...S.list('task', t => t.done).map(t => t.doneDate), ...S.list('journal').map(j => j.date)].filter(Boolean).sort();
  if (!dates.length) return 0;
  return Math.round((U.parse(U.today()) - U.parse(dates[dates.length - 1])) / 864e5);
};

/* ---------- نصوص التقارير ---------- */
const li = (arr, f) => arr.length ? arr.map(x => '- ' + f(x)).join('\n') : '- لا يوجد';
R.text = (m, title) => {
  const i = R.insights(m);
  return `# ${title}
الفترة: ${U.fmt(m.a)} إلى ${U.fmt(m.b)}

## المهام المنجزة (${m.done.length})
${li(m.done, t => t.title)}

## المهام غير المكتملة (${m.missed.length})
${li(m.missed, t => t.title + (t.reschedules ? ` (أعيدت جدولتها ${t.reschedules})` : ''))}

## الوقت
- التعلم: ${U.mins(m.learnMin)}
- التطبيق: ${U.mins(m.practiceMin)}
- العمل: ${U.mins(m.workMin)}
- جلسات التركيز المكتملة: ${m.focusCount}
- الالتزام: ${m.commitment === null ? 'لا توجد أيام عمل بعد' : `${m.commitment}% (${m.activeWork} من ${m.workdays} أيام عمل)`}

## الدروس المكتملة
${li(m.lessons, l => `${l.title} — إتقان ${l.mastery}%`)}

## المشاريع المتقدمة
${li(m.advanced, p => p.name + (p.status ? ` (${M.C.projectStatus[p.status]})` : ''))}

## التحديات اليومية المنجزة (${m.challenges.length})
${li(m.challenges, c => c.title)}

## المحتوى المنشور
${li(m.posts, p => `${p.platform === 'tiktok' ? 'TikTok' : 'X'}: ${p.title}${p.views ? ` — مشاهدات ${p.views}` : ''}`)}

## التقدم الوظيفي
${li(m.jobMoves, h => `${h.job.title} في ${h.job.company}: ${M.C.jobStatus[h.status]}`)}

## المال
- المستلم: ${U.num(m.received)} ${S.settings.currency}
- المصروفات: ${U.num(m.expenses)} ${S.settings.currency}
- الصافي: ${U.num(m.net)} ${S.settings.currency}

## المهارات التي تطورت
${li(m.skills, x => x)}

## ما تعلمته وطبقته (من سجلي)
${li(m.journals.filter(j => j.learned || j.applied), j => `${U.fmt(j.date)}: ${[j.learned && 'تعلمت: ' + j.learned, j.applied && 'طبقت: ' + j.applied].filter(Boolean).join(' | ')}`)}

## نقاط القوة
${li(i.good, x => x)}

## التحديات
${li(i.bad, x => x)}

## توصيات الفترة القادمة
${li(i.next, x => x)}`;
};
})();
