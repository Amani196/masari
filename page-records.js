/* مساري — الإنجازات والتقارير، والدخل والإدارة المالية */
'use strict';
(() => {
const C = M.C, A = M.actions;

/* ---------- الإنجازات ---------- */
function dayItems(d) {
  const m = M.R.metrics(d, d), out = [];
  m.done.forEach(t => out.push(['مهمة', t.title]));
  m.lessons.forEach(l => out.push(['درس', l.title]));
  m.projectsDone.forEach(p => out.push(['مشروع مكتمل', p.name]));
  m.challenges.forEach(c => out.push(['تحدي', c.title + (c.note ? ' — ' + c.note : '')]));
  m.posts.forEach(p => out.push(['محتوى', p.title]));
  m.applied.forEach(j => out.push(['تقديم', `${j.title} في ${j.company}`]));
  M.R.payments().filter(p => p.date === d).forEach(p => out.push(['دخل', `${U.num(p.amount)} ${S.settings.currency} من ${p.deal.title}`]));
  m.journals.forEach(j => { if (j.learned) out.push(['تعلمت', j.learned]); if (j.applied) out.push(['طبقت', j.applied]); });
  if (m.totalMin) out.push(['وقت', `${U.mins(m.totalMin)} (تعلم ${U.mins(m.learnMin)}، تطبيق ${U.mins(m.practiceMin)})`]);
  return out;
}
const dayList = (items) => items.length ? `<ul class="log">${items.map(([k, v]) => `<li>${UI.chip(k)}<span>${U.esc(v)}</span></li>`).join('')}</ul>` : '<p class="muted">لا شيء مسجل.</p>';
A.dayShow = (el) => { M.state.day = el.dataset.date; M.render(); document.getElementById('day-detail')?.scrollIntoView({ block: 'nearest' }); };
A.period = (el) => { M.state[el.dataset.key] = Math.min(0, (M.state[el.dataset.key] || 0) + +el.dataset.d); M.render(); };

const METRICS = [
  ['إجمالي الإنجازات', m => m.achievements], ['مهام مكتملة', m => m.done.length], ['معدل الالتزام', m => m.commitment, '%'],
  ['ساعات التعلم', m => m.learnMin, 'm'], ['ساعات التطبيق', m => m.practiceMin, 'm'], ['ساعات العمل', m => m.workMin, 'm'], ['جلسات التركيز', m => m.focusCount],
  ['دروس مكتملة', m => m.lessons.length], ['مشاريع تقدمت', m => m.advanced.length], ['مشاريع مكتملة', m => m.projectsDone.length],
  ['محتوى منشور', m => m.posts.length], ['تقديمات وظيفية', m => m.applied.length], ['دخل مستلم', m => m.received], ['صافي الدخل', m => m.net],
];
const show = (v, unit) => v === null ? '—' : unit === 'm' ? U.mins(v) : unit === '%' ? v + '%' : U.num(v);
function delta(a, b, unit) {
  if (a === null || b === null) return '—';
  const d = a - b; if (!d) return 'ثابت';
  return `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? 'زيادة' : 'نقص'} ${show(Math.abs(d), unit)}</span>`;
}
function report(kind) {
  const key = kind + 'Offset', off = M.state[key] || 0;
  const base = kind === 'week' ? U.addDays(U.today(), off * 7) : U.addMonths(U.today(), off);
  const prevBase = kind === 'week' ? U.addDays(base, -7) : U.addMonths(base, -1);
  const cur = M.R.metrics(...M.R[kind](base)), prev = M.R.metrics(...M.R[kind](prevBase)), i = M.R.insights(cur);
  const label = kind === 'week' ? `${U.fmt(cur.a)} – ${U.fmt(cur.b)}` : U.fmt(cur.a, { month: 'long', year: 'numeric' });
  return `<div class="row between"><button class="btn small ghost" data-act="period" data-key="${key}" data-d="-1">السابق</button><b>${label}</b><button class="btn small ghost" data-act="period" data-key="${key}" data-d="1" ${off >= 0 ? 'disabled' : ''}>التالي</button></div>
    <section class="card"><h2>مقارنة ${kind === 'week' ? 'أسبوع بأسبوع' : 'شهر بشهر'}</h2><div class="scroll"><table>
      <thead><tr><th>المؤشر</th><th>${kind === 'week' ? 'الأسبوع' : 'الشهر'} المعروض</th><th>السابق</th><th>التغير</th></tr></thead>
      <tbody>${METRICS.map(([n, f, u]) => `<tr><th>${n}</th><td>${show(f(cur), u)}</td><td>${show(f(prev), u)}</td><td>${delta(f(cur), f(prev), u)}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted">معدل الالتزام: أيام العمل التي سُجل فيها إنجاز أو وقت، من أيام العمل المنقضية منذ بدأتِ استخدام التطبيق.</p></section>
    <section class="card"><h2>المهارات والمشاريع</h2>
      <h3>تطور المهارات</h3>${cur.skills.length ? `<p>${cur.skills.map(x => UI.chip(x)).join(' ')}</p>` : '<p class="muted">لم تُسجل مهارة جديدة.</p>'}
      <h3>المشاريع</h3>${[...cur.advanced, ...cur.projectsDone].length ? `<p>${[...new Set([...cur.advanced, ...cur.projectsDone])].map(p => UI.chip(p.name)).join(' ')}</p>` : '<p class="muted">لا تقدم مسجل.</p>'}
      <h3>التحديات</h3>${i.bad.length ? `<ul>${i.bad.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>` : '<p class="muted">لا شيء بارز.</p>'}
      <h3>التوصيات</h3><ul>${i.next.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>
      <div class="row"><button class="btn ghost" data-act="copyReport" data-kind="${kind}">نسخ التقرير</button>${kind === 'week' ? '<button class="btn" data-act="goWeekly">المراجعة الأسبوعية</button>' : ''}</div></section>`;
}
A.copyReport = (el) => {
  const k = el.dataset.kind, off = M.state[k + 'Offset'] || 0;
  const base = k === 'week' ? U.addDays(U.today(), off * 7) : U.addMonths(U.today(), off);
  UI.copy(M.R.text(M.R.metrics(...M.R[k](base)), k === 'week' ? 'التقرير الأسبوعي' : 'التقرير الشهري'));
};

M.pages.achievements = () => {
  const tab = M.state.ach || 'log';
  const head = `${UI.head('الإنجازات والتقارير', 'يُحتسب ما أكملتِه فعلًا فقط.')}${UI.tabs('ach', { log: 'السجل اليومي', cal: 'التقويم', total: 'الإجماليات', week: 'التقرير الأسبوعي', month: 'التقرير الشهري' }, tab)}`;
  if (tab === 'log') {
    const days = [];
    for (let i = 0, d = U.today(); i < 120 && days.length < (M.state.logDays || 14); i++, d = U.addDays(d, -1)) { const it = dayItems(d); if (it.length) days.push([d, it]); }
    return head + (days.length ? days.map(([d, it]) => `<section class="card"><h2>${U.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${dayList(it)}</section>`).join('') + (days.length >= (M.state.logDays || 14) ? '<button class="link" data-act="moreDays">عرض أيام أقدم</button>' : '') : UI.empty('أكملي مهمة أو سجلي وقتًا، وسيظهر هنا.'));
  }
  if (tab === 'cal') {
    const sel = M.state.day || U.today();
    return `${head}<section class="card">${M.calendar('achMonth', (d, n) => { const c = d <= U.today() ? M.R.metrics(d, d) : null; const score = c ? c.achievements + (c.totalMin ? 1 : 0) : 0;
      return `<button class="day heat h${Math.min(3, score)} ${d === sel ? 'sel' : ''}" data-act="dayShow" data-date="${d}" aria-label="${U.fmt(d)}: ${score} إنجازات"><span class="num">${n}</span>${score ? `<small>${score}</small>` : ''}</button>`; })}</section>
      <section class="card" id="day-detail"><h2>${U.fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${dayList(dayItems(sel))}</section>`;
  }
  if (tab === 'total') {
    const m = M.R.metrics('2000-01-01', U.today());
    const block = (title, arr, f) => `<section class="card"><header><h2>${title}</h2>${UI.chip(String(arr.length))}</header>${arr.length ? `<ul class="log">${arr.slice(-30).reverse().map(x => `<li><span>${U.esc(f(x))}</span></li>`).join('')}</ul>` : '<p class="muted">لا شيء بعد.</p>'}</section>`;
    return `${head}<div class="stats">${UI.stat('ساعات التركيز', U.mins(U.sum(m.sessions.filter(s => s.source === 'timer'), s => s.minutes)), m.focusCount + ' جلسة')}${UI.stat('ساعات التعلم', U.mins(m.learnMin))}${UI.stat('ساعات التطبيق', U.mins(m.practiceMin))}${UI.stat('الدخل المستلم', U.num(m.received), S.settings.currency)}</div>
      <div class="grid two">${block('المهام المكتملة', m.done.sort((a, b) => a.doneDate.localeCompare(b.doneDate)), x => `${x.title} — ${U.fmt(x.doneDate)}`)}${block('المشاريع المكتملة', m.projectsDone, x => x.name)}${block('المهارات المكتسبة', m.skills, x => x)}${block('المحتوى المنشور', m.posts, x => x.title)}${block('التقديمات الوظيفية', m.applied, x => `${x.title} في ${x.company}`)}${block('الإنجازات المالية', M.R.payments().sort((a, b) => a.date.localeCompare(b.date)), p => `${U.num(p.amount)} ${S.settings.currency} — ${p.deal.title}`)}</div>`;
  }
  return head + report(tab);
};
A.moreDays = () => { M.state.logDays = (M.state.logDays || 14) + 14; M.render(); };

/* ---------- المال ---------- */
const Money = M.Money = {
  paid: (d) => U.sum(d.payments || [], p => p.amount),
  due: (d) => ['quote', 'cancelled'].includes(d.stage) ? 0 : Math.max(0, Math.round((d.value - Money.paid(d)) * 100) / 100),
  status(d) {
    if (d.stage === 'quote') return ['عرض سعر', ''];
    if (d.stage === 'cancelled') return ['ملغى', ''];
    if (!Money.due(d)) return ['مدفوع بالكامل', 'good'];
    if (d.dueDate && d.dueDate < U.today()) return ['متأخر السداد', 'bad'];
    return Money.paid(d) ? ['مدفوع جزئيًا', 'warn'] : ['غير مدفوع', 'warn'];
  },
  summary(day) {
    const [a, b] = M.R.month(day);
    const received = U.sum(M.R.payments().filter(p => U.inRange(p.date, a, b)), p => p.amount);
    const expenses = U.sum(S.list('expense', e => U.inRange(e.date, a, b)), e => e.amount);
    const goal = +S.settings.incomeGoal || 0;
    return { a, b, goal, received, expenses, net: received - expenses, remaining: Math.max(0, goal - received), outstanding: U.sum(S.list('deal'), Money.due) };
  },
};
function editClient(id, after) {
  const old = id ? S.get(id) : null;
  UI.form({ title: old ? 'تعديل العميل' : 'عميل جديد', values: old || {}, fields: [{ k: 'name', label: 'اسم العميل', required: true }, { k: 'contact', label: 'وسيلة التواصل' }, { k: 'notes', label: 'ملاحظات', type: 'textarea', rows: 2 }],
    onSave: async (v) => { const c = await S.save('client', { ...old, ...v }); after?.(c); },
    onDelete: old ? async () => { if (S.list('deal', d => d.clientId === id).length) return UI.toast('لهذا العميل مشاريع مسجلة. احذفيها أو غيري عميلها أولًا.'); S.removeWithUndo(id, 'العميل'); } : null });
}
function editDeal(id) {
  const old = id ? S.get(id) : null;
  const clients = { '': 'دون عميل محدد', ...Object.fromEntries(S.list('client').map(c => [c.id, c.name])) };
  UI.form({ title: old ? 'تعديل المشروع المالي' : 'مشروع مدفوع أو عرض سعر', values: old || { stage: 'quote' }, fields: [
    { k: 'title', label: 'اسم المشروع', required: true, wide: true }, { k: 'clientId', label: 'العميل', type: 'select', options: clients },
    { k: 'stage', label: 'المرحلة', type: 'select', options: C.dealStage }, { k: 'value', label: 'قيمة المشروع', type: 'number', required: true },
    { k: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date' }, { k: 'notes', label: 'ملاحظات', type: 'textarea', rows: 2 }],
    onSave: (v) => S.save('deal', { ...old, ...v, payments: old?.payments || [] }), onDelete: old ? () => S.removeWithUndo(id, 'المشروع المالي') : null });
}
A.clientAdd = () => editClient();
A.clientEdit = (el) => editClient(el.dataset.id);
A.dealAdd = () => editDeal();
A.dealEdit = (el) => editDeal(el.dataset.id);
A.payAdd = (el) => {
  const d = S.get(el.dataset.id);
  UI.form({ title: 'تسجيل مبلغ مستلم: ' + d.title, values: { amount: Money.due(d) || '', date: U.today() }, fields: [{ k: 'amount', label: 'المبلغ', type: 'number', required: true }, { k: 'date', label: 'تاريخ الاستلام', type: 'date', required: true }],
    onSave: async (v) => { await S.patch(d.id, { payments: [...(d.payments || []), { id: U.uid(), ...v }], stage: d.stage === 'quote' ? 'active' : d.stage }); UI.toast('سُجل الدخل', 'good'); } });
};
A.payDel = async (el) => { if (!(await UI.confirm('حذف هذه الدفعة؟', 'احذفيها'))) return; const d = S.get(el.dataset.id); await S.patch(d.id, { payments: d.payments.filter(p => p.id !== el.dataset.pay) }); M.render(); };
const expenseFields = [{ k: 'title', label: 'البند', required: true }, { k: 'amount', label: 'المبلغ', type: 'number', required: true }, { k: 'date', label: 'التاريخ', type: 'date', required: true }];
function editExpense(id) { const old = id ? S.get(id) : null; UI.form({ title: old ? 'تعديل المصروف' : 'مصروف جديد', values: old || { date: U.today() }, fields: expenseFields, onSave: (v) => S.save('expense', { ...old, ...v }), onDelete: old ? () => S.removeWithUndo(id, 'المصروف') : null }); }
A.expenseAdd = () => editExpense();
A.expenseEdit = (el) => editExpense(el.dataset.id);
A.goalEdit = () => UI.form({ title: 'هدف الدخل الشهري', values: { g: S.settings.incomeGoal || '' }, fields: [{ k: 'g', label: `المبلغ (${S.settings.currency})`, type: 'number', required: true, wide: true }], onSave: (v) => S.saveSettings({ incomeGoal: v.g }) });

M.pages.money = () => {
  const day = U.addMonths(U.today(), M.state.moneyOffset || 0), f = Money.summary(day), cur = U.esc(S.settings.currency);
  const tab = M.state.money || 'deals';
  const clients = S.list('client'), deals = S.list('deal').reverse(), expenses = S.list('expense', e => U.inRange(e.date, f.a, f.b)).reverse();
  let body;
  if (tab === 'deals') body = deals.length ? `<div class="grid">${deals.map(d => { const [st, kind] = Money.status(d); return `<article class="card"><header><h3>${U.esc(d.title)}</h3>${UI.chip(st, kind)}</header>
      <p class="muted">${U.esc(S.get(d.clientId)?.name || 'دون عميل')} · ${C.dealStage[d.stage]}${d.dueDate ? ' · الاستحقاق ' + U.fmt(d.dueDate) : ''}</p>
      <p>القيمة <b>${U.num(d.value)}</b> · المستلم <b>${U.num(Money.paid(d))}</b> · المستحق <b>${U.num(Money.due(d))}</b> ${cur}</p>
      ${(d.payments || []).length ? `<ul class="mini">${d.payments.map(p => `<li><span>${U.num(p.amount)} ${cur} · ${U.fmt(p.date)}</span><button class="icon-btn" data-act="payDel" data-id="${d.id}" data-pay="${U.esc(p.id)}" aria-label="حذف الدفعة">✕</button></li>`).join('')}</ul>` : ''}
      <div class="row">${d.stage !== 'cancelled' ? `<button class="btn small" data-act="payAdd" data-id="${d.id}">استلمت مبلغًا</button>` : ''}<button class="btn small ghost" data-act="dealEdit" data-id="${d.id}">تعديل</button></div></article>`; }).join('')}</div>` : UI.empty('سجلي أول عرض سعر أو مشروع مدفوع.', '<button class="btn" data-act="dealAdd">+ مشروع أو عرض</button>');
  else if (tab === 'clients') body = `<section class="card"><header><h2>العملاء</h2><button class="btn small" data-act="clientAdd">+ عميل</button></header>${clients.length ? `<ul class="mini">${clients.map(c => `<li><button class="row-btn" data-act="clientEdit" data-id="${c.id}"><b>${U.esc(c.name)}</b><span>${U.esc(c.contact)} · ${deals.filter(d => d.clientId === c.id).length} مشاريع</span></button></li>`).join('')}</ul>` : UI.empty('لا عملاء بعد.')}</section>`;
  else body = `<section class="card"><header><h2>مصروفات الشهر</h2><button class="btn small" data-act="expenseAdd">+ مصروف</button></header>${expenses.length ? `<ul class="mini">${expenses.map(e => `<li><button class="row-btn" data-act="expenseEdit" data-id="${e.id}"><b>${U.esc(e.title)}</b><span>${U.num(e.amount)} ${cur} · ${U.fmt(e.date)}</span></button></li>`).join('')}</ul>` : UI.empty('لا مصروفات هذا الشهر.')}</section>`;
  return `${UI.head('الدخل والإدارة المالية', 'أرقامك كما أدخلتِها، دون ربط بأي بنك.', '<button class="btn ghost" data-act="clientAdd">+ عميل</button><button class="btn" data-act="dealAdd">+ مشروع أو عرض</button>')}
    <section class="card money">
      <div class="row between"><button class="btn small ghost" data-act="period" data-key="moneyOffset" data-d="-1">الشهر السابق</button><b>${U.fmt(f.a, { month: 'long', year: 'numeric' })}</b><button class="btn small ghost" data-act="period" data-key="moneyOffset" data-d="1" ${(M.state.moneyOffset || 0) >= 0 ? 'disabled' : ''}>التالي</button></div>
      <div class="stats">${UI.stat('الدخل المستهدف', U.num(f.goal), cur)}${UI.stat('الدخل المحقق', U.num(f.received), cur)}${UI.stat('المتبقي للهدف', U.num(f.remaining), cur)}${UI.stat('المستحقات', U.num(f.outstanding), cur + ' (كل المشاريع)')}${UI.stat('المصروفات', U.num(f.expenses), cur)}${UI.stat('صافي الدخل', U.num(f.net), cur)}</div>
      ${f.goal ? `<div class="mastery"><span>${U.pct(f.received, f.goal)}% من الهدف</span>${UI.bar(U.pct(f.received, f.goal))}</div>` : ''}
      <button class="link" data-act="goalEdit">${f.goal ? 'تعديل الهدف الشهري' : '+ حددي هدفًا شهريًا'}</button>
    </section>
    ${UI.tabs('money', { deals: 'المشاريع والعروض', clients: 'العملاء', expenses: 'المصروفات' }, tab)}${body}`;
};
})();
