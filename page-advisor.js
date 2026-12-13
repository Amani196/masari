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

/* ---------- المحادثة ---------- */
const ATT = 'أرفقت عملًا للمراجعة';
const ACTS = ['addNext', 'addWeekTasks', 'fiveMinutes', 'lighten', 'advTab', 'openDesign', 'copyMsg', 'timerTask', 'pickMain'];
const Chat = M.Chat = {
  id: () => 'chat-' + U.today(),
  get() { return S.get(Chat.id()) || { id: Chat.id(), date: U.today(), messages: [], flow: '', step: 0, answers: {} }; },
  put: (c) => S.save('chat', c),
  async say(msgs) {
    for (const m of [].concat(msgs)) {
      M.state.typing = true; M.state.toBottom = true; M.render();
      await new Promise(r => setTimeout(r, M.state.noDelay ? 0 : Math.min(900, 350 + (m.text || '').length * 6)));
      const c = Chat.get(); c.messages.push({ from: 'bot', ts: Date.now() + Math.random(), ...m }); await Chat.put(c);
      M.state.typing = false; M.state.toBottom = true; M.render();
    }
  },
};
const openToday = () => S.list('task', x => !x.done && x.date && x.date <= U.today());
const ask = (st) => typeof st.ask === 'function' ? st.ask() : st.ask;

async function finishDaily(ans) {
  const t = U.today(), j = M.Journal.get();
  const reasons = [...new Set([...(j.reasons || []), ...(ans.reasons || [])])];
  const v = { actual: ans.actual || '', learned: ans.learned || j.learned || '', applied: ans.applied && ans.applied !== ATT ? ans.applied : (j.applied || ans.applied || ''), improve: ans.improve || '' };
  await M.Journal.save({ ...v, reasons });
  const m = M.R.metrics(t, t);
  const evidence = (m.done.length > 0) + (m.totalMin >= 25) + !!(v.applied || m.practiceMin) + !!(v.learned || m.lessons.length);
  const verdict = evidence >= 3 ? 'يوم منتج: لديك إنجاز فعلي واضح.'
    : evidence === 2 ? 'يوم جيد جزئيًا: تقدمتِ، وهناك حلقة ناقصة.'
    : evidence === 1 ? 'بداية صغيرة. تُحسب، لكنها لا تكفي وحدها إن تكررت.'
    : v.actual ? 'ذكرتِ عملًا خارج المهام. سجليه كمهمة أو وقت حتى يُحتسب.' : 'لم يُسجل إنجاز اليوم. هذا وارد، والمهم أن يكون الغد أخف وأوضح.';
  const points = [`الإنجاز الفعلي المسجل: ${m.done.length} مهام، ${U.mins(m.totalMin)}، ${m.lessons.length} دروس.`];
  if (v.learned) points.push('ما تعلمتِه: ' + v.learned);
  if (!v.applied && !m.practiceMin && (v.learned || m.learnMin)) points.push('للتحسين: تعلمتِ دون تطبيق. التطبيق هو ما يثبت المهارة.');
  else if (!m.totalMin) points.push('للتحسين: لم يُسجل وقت. استخدمي المؤقت ولو لخمس دقائق.');
  else if (v.improve) points.push('للتحسين: ' + v.improve);
  (ans.reasons || []).forEach(r => points.push(`${r}: ${C.reasonAdvice[r] || ''}`));
  const target = M.Tasks.sorted(S.list('task', x => !x.done))[0], rs = ans.reasons || [];
  const next = rs.includes('المهمة كبيرة أو غير واضحة') && target ? `عشر دقائق: اكتبي أول إجراء في «${target.title}» ونفذيه`
    : rs.includes('تعب أو ضغط') ? 'خمس دقائق فقط على أسهل خطوة'
    : !v.applied && v.learned ? 'طبقي ما تعلمتِه اليوم في تمرين مدته 25 دقيقة'
    : target ? `25 دقيقة على «${target.title}»` : 'اختاري درسًا واحدًا ونفذي تمرينه';
  await S.save('review', { id: 'review-daily-' + t, kind: 'daily', date: t, verdict, points, next });
  await Chat.say({ text: 'شكرًا لصراحتك. هذا تقييمي ليومك:', report: { title: 'تقييم اليوم', lead: verdict, blocks: [{ h: 'ما رصدته', lines: points }], step: { label: 'خطوة واحدة للغد', text: next } }, actions: [{ label: 'أضيفيها لمهام الغد', act: 'addNext' }] });
}
async function finishWeekly(ans) {
  const [a, b] = M.R.week(), id = 'review-weekly-' + a, old = S.get(id) || {};
  await S.save('review', { ...old, id, kind: 'weekly', date: U.today(), week: a, works: ans.works || '', improve: ans.improve || '', priorities: ans.priorities || '', tasksAdded: old.tasksAdded || false });
  const m = M.R.metrics(a, b), i = M.R.insights(m);
  const extra = `\n\n## إجاباتي\nالأعمال والإنجازات: ${ans.works || '-'}\nما يحتاج إلى تحسين: ${ans.improve || '-'}\nأولويات الأسبوع القادم:\n${ans.priorities || '-'}`;
  const rep = { title: 'تقرير هذا الأسبوع', lead: `${m.done.length} مهام مكتملة و${m.missed.length} غير مكتملة`, blocks: [
    { h: 'الوقت', lines: [`التعلم: ${U.mins(m.learnMin)}`, `التطبيق: ${U.mins(m.practiceMin)}`, `العمل: ${U.mins(m.workMin)}`] },
    { h: 'التقدم', lines: [`مشاريع تقدمت: ${m.advanced.length}`, `محتوى منشور: ${m.posts.length}`, `تقديمات وظيفية: ${m.applied.length}`, `دخل مستلم: ${U.num(m.received)} ${S.settings.currency}`] },
    { h: 'المهارات التي تطورت', lines: m.skills.length ? m.skills : ['لم تُسجل مهارة جديدة'] },
    { h: 'نقاط القوة', lines: i.good.length ? i.good : ['تحتاج إلى بيانات أكثر'] }, { h: 'التحديات', lines: i.bad.length ? i.bad : ['لا شيء بارز'] },
    { h: 'توصيات الأسبوع القادم', lines: i.next }], copy: wrap('راجع أسبوعي وحدد أهم ضعف وأولويات الأسبوع القادم.', goals() + M.R.text(m, 'تقريري الأسبوعي') + extra) };
  const actions = [];
  if (ans.priorities && !old.tasksAdded) actions.push({ label: 'أضيفي أولوياتي كمهام', act: 'addWeekTasks', id });
  actions.push({ label: 'انسخي التقرير لـ Claude', act: 'copyMsg', ghost: true });
  await Chat.say({ text: 'شكرًا. هذا تقرير أسبوعك، وأنا صريحة فيه:', report: rep, actions });
}
const FLOWS = {
  daily: { steps: [
    { k: 'actual', ask: () => { const m = M.R.metrics(U.today(), U.today()); return `أرسلي لي ما أنجزتِ اليوم.\nالمسجل عندي: ${m.done.length} مهام مكتملة، ${U.mins(m.totalMin)} وقت، ${m.lessons.length} دروس.`; }, chips: ['لم أنجز شيئًا اليوم'] },
    { k: 'learned', ask: 'ما الشيء الذي تعلمتِه اليوم؟', chips: ['تخطّي'] },
    { k: 'applied', ask: 'أرسلي لي العمل الذي نفذتِه اليوم حتى نراجعه. صفيه بكلماتك، أو اضغطي «أرفقي» لإرفاق صورته.', chips: ['تخطّي'] },
    { k: 'reasons', ask: 'ما الذي منعك من إكمال المهمة؟ اختاري ما ينطبق ثم اضغطي «تم».', multi: C.reasons, when: () => openToday().length > 0 },
    { k: 'improve', ask: 'ما الذي تودين تحسينه؟', chips: ['تخطّي'] }], finish: finishDaily },
  weekly: { steps: [
    { k: 'works', ask: 'أرسلي لي الأعمال والإنجازات التي حققتِها هذا الأسبوع حتى نراجع تقدمك.', chips: ['لم أنجز شيئًا هذا الأسبوع'] },
    { k: 'improve', ask: 'ما الذي يحتاج إلى تحسين؟', chips: ['تخطّي'] },
    { k: 'priorities', ask: 'ما أولوياتك للأسبوع القادم؟ اكتبي حتى ثلاث، كل واحدة في سطر.', chips: ['تخطّي'] }], finish: finishWeekly },
};
async function startFlow(name) {
  const c = Chat.get(), fl = FLOWS[name];
  c.flow = name; c.step = 0; c.answers = {};
  while (fl.steps[c.step].when && !fl.steps[c.step].when()) c.step++;
  await Chat.put(c); M.state.multi = [];
  await Chat.say([{ text: name === 'daily' ? 'لنراجع يومك سريعًا. بضعة أسئلة، وأجيبي بصدق فهذا ما يفيدك.' : 'حان وقت مراجعة الأسبوع. بضعة أسئلة ثم أجهز لك تقريرًا.' }, { text: ask(fl.steps[c.step]) }]);
}
async function next(c) {
  const fl = FLOWS[c.flow]; c.step++; M.state.multi = [];
  while (fl.steps[c.step] && fl.steps[c.step].when && !fl.steps[c.step].when()) c.step++;
  if (c.step >= fl.steps.length) { const ans = c.answers; c.flow = ''; c.step = 0; c.answers = {}; await Chat.put(c); await fl.finish(ans); }
  else { await Chat.put(c); await Chat.say({ text: ask(fl.steps[c.step]) }); }
}
async function reply(t) {
  const main = M.Tasks.main();
  if (/مشتت|تشتت|ضايع|ما أقدر أركز/.test(t)) return Chat.say({ text: 'لا بأس، التشتت يحدث للجميع. سنقلل الخيارات الآن.' + (main ? `\nخطوة واحدة فقط: «${main.title}». ابدئي بخمس دقائق ثم قرري.` : '\nابدئي بخمس دقائق على أي شيء صغير.'), actions: [{ label: 'ابدئي بخمس دقائق', act: 'fiveMinutes', id: main?.id || '' }, { label: 'خففي مهام اليوم', act: 'lighten', ghost: true }] });
  if (/تعب|مرهق|مضغوط|ضغط|زهق/.test(t)) return Chat.say({ text: 'التعب معلومة وليس فشلًا. اليوم يكفي مهمة واحدة صغيرة، والباقي يتأجل دون عتاب.', actions: [{ label: 'خففي مهام اليوم', act: 'lighten' }, { label: 'ابدئي بخمس دقائق', act: 'fiveMinutes', id: main?.id || '', ghost: true }] });
  if (/مركز|جاهز/.test(t)) return Chat.say({ text: main ? `ممتاز. استغلي هذا بجلسة تركيز على «${main.title}».` : 'ممتاز. حددي مهمة أساسية واحدة أولًا.', actions: main ? [{ label: 'ابدئي الجلسة', act: 'timerTask', id: main.id }] : [{ label: 'حددي مهمة', act: 'pickMain' }] });
  if (/خطوة|ماذا أفعل|وش أسوي|ابدأ|التالية/.test(t)) { const i = M.R.insights(M.R.metrics(U.addDays(U.today(), -27), U.today())); return Chat.say({ text: `خطوتك التالية: ${i.next[0]}` + (main ? `\nومهمتك الأساسية الآن: «${main.title}».` : ''), actions: [{ label: 'ابدئي بخمس دقائق', act: 'fiveMinutes', id: main?.id || '' }] }); }
  if (/تشخيص|تحليل|نقاط/.test(t)) return Chat.say({ text: 'هذا تشخيص آخر 28 يومًا من بياناتك:', analysis: true });
  if (/أسبوع|اسبوع/.test(t)) return startFlow('weekly');
  if (/تصميم|عمل|مراجع/.test(t) && !/قيم/.test(t)) return Chat.say({ text: 'سأفتح لك صفحة المراجعة بالمعايير العشرة.', actions: [{ label: 'افتحي مراجعة التصميم', act: 'openDesign' }] });
  if (/يوم|قيم/.test(t)) return startFlow('daily');
  if (/تقرير|claude|كلود/i.test(t)) return Chat.say({ text: 'أجهز لك تقريرًا منظمًا تنسخينه إلى Claude لمراجعة أعمق. أنتِ من ترسلينه.', actions: [{ label: 'افتحي صفحة التقرير', act: 'advTab', val: 'claude' }] });
  return Chat.say({ text: 'أفهم الآن أوامر محددة فقط لأنني لا أستخدم ذكاءً اصطناعيًا. اختاري من الأزرار أسفل الشاشة، أو اكتبي: خطوتي التالية، مشتتة، متعبة، تقييم يومي، مراجعة أسبوعية، تشخيص.' });
}
async function send(text, files) {
  text = (text || '').trim();
  if ((!text && !files) || M.state.typing) return;
  M.state.draft = '';
  const c = Chat.get(); c.messages.push({ from: 'me', ts: Date.now(), text, files });
  const fl = FLOWS[c.flow];
  if (!fl) { await Chat.put(c); M.state.toBottom = true; M.render(); return reply(text); }
  const st = fl.steps[c.step];
  if (st.multi) c.answers[st.k] = [...(M.state.multi || []), text];
  else c.answers[st.k] = /^(تخطّي|لا شيء)$/.test(text) || /^لم أنجز/.test(text) ? '' : text;
  await Chat.put(c); M.state.toBottom = true; M.render();
  await next(Chat.get());
}
A.qr = (el) => send(el.dataset.t);
A.multiToggle = (el) => { const m = new Set(M.state.multi || []); m.has(el.dataset.t) ? m.delete(el.dataset.t) : m.add(el.dataset.t); M.state.multi = [...m]; M.render(); };
A.multiDone = async () => {
  const c = Chat.get(), st = FLOWS[c.flow]?.steps[c.step]; if (!st?.multi || M.state.typing) return;
  const sel = M.state.multi || []; c.messages.push({ from: 'me', ts: Date.now(), text: sel.length ? sel.join('، ') : 'لا شيء' }); c.answers[st.k] = sel;
  await Chat.put(c); M.state.toBottom = true; M.render(); await next(Chat.get());
};
M.changes.chatFile = async (el) => {
  const ids = []; for (const f of el.files) { const id = await M.Files.add(f); if (id) ids.push(id); } el.value = '';
  if (!ids.length || M.state.typing) return;
  M.state.dr = { title: '', context: '', files: ids.slice(), scores: {}, report: '' };
  const c = Chat.get(); c.messages.push({ from: 'me', ts: Date.now(), text: ATT, files: ids });
  const fl = FLOWS[c.flow], note = { text: 'استلمت العمل. أنا لا أرى التصميم بنفسي، لكن نقيّمه معًا بالمعايير العشرة، ثم أجهز لك طلب مراجعة تنسخينه مع الملف إلى Claude.', actions: [{ label: 'قيّمي العمل بالمعايير', act: 'openDesign' }] };
  if (fl && fl.steps[c.step].k === 'applied') { c.answers.applied = ATT; await Chat.put(c); await Chat.say(note); return next(Chat.get()); }
  await Chat.put(c); await Chat.say(note);
};
A.openDesign = () => { M.state.dr = M.state.dr || { title: '', context: '', files: [], scores: {} }; M.state.adv = 'design'; M.render(); };
A.copyMsg = (el) => { const m = Chat.get().messages.slice().reverse().find(x => x.report && x.report.copy); if (m) UI.copy(m.report.copy); };
A.addNext = async () => {
  const r = S.get('review-daily-' + U.today()); if (!r) return;
  await M.Tasks.save(null, { title: r.next, date: U.addDays(U.today(), 1), priority: 'high', category: 'learn', isMain: true });
  UI.toast('أضيفت لمهام الغد', 'good');
};
A.addWeekTasks = async (el) => {
  const old = S.get(el.dataset.id); if (!old || old.tasksAdded) return UI.toast('أُضيفت من قبل.');
  let d = U.addDays(old.week, 7); if (d <= U.today()) d = U.addDays(U.today(), 1);
  while (!S.settings.workDays.includes(U.parse(d).getDay()) && S.settings.workDays.length) d = U.addDays(d, 1);
  for (const title of String(old.priorities).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3)) await M.Tasks.save(null, { title, date: d, priority: 'high', category: 'learn' });
  await S.patch(old.id, { tasksAdded: true }); UI.toast('أضيفت الأولويات كمهام', 'good');
};
async function greet(flowName) {
  const h = new Date().getHours(), name = S.settings.name ? ' ' + S.settings.name : '', main = M.Tasks.main();
  const out = [{ text: `أهلًا${name}. أنا مستشارك داخل «مساري». أعمل بقواعد على بياناتك المسجلة ولا أستخدم ذكاءً اصطناعيًا، وأسألك مباشرة لأن الصدق مع النفس هو ما يطور مسارك.` }];
  if (flowName) { await Chat.say(out); return startFlow(flowName); }
  if (h < 17) { out.push({ text: `${h < 12 ? 'صباح الخير' : 'طاب نهارك'}. ${main ? `مهمتك الأساسية الآن: «${main.title}».` : 'لم تحددي مهمة أساسية بعد.'}\nكيف حال تركيزك الآن؟` }); return Chat.say(out); }
  await Chat.say(out); return startFlow('daily');
}
const reportHtml = (r) => `<div class="rep"><h3>${U.esc(r.title)}</h3>${r.lead ? `<p><b>${U.esc(r.lead)}</b></p>` : ''}${(r.blocks || []).map(b => `<h4>${U.esc(b.h)}</h4><ul>${(b.lines || []).map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`).join('')}${r.step ? `<div class="step"><span>${U.esc(r.step.label)}</span><b>${U.esc(r.step.text)}</b></div>` : ''}</div>`;
const msgHtml = (m) => {
  if (m.from === 'me') return `<div class="msg me">${m.text ? `<div class="b">${U.esc(m.text)}</div>` : ''}${M.Files.gallery(m.files)}</div>`;
  const acts = (m.actions || []).filter(a => ACTS.includes(a.act));
  return `<div class="msg bot"><span class="who">المستشار</span>${m.text ? `<div class="b">${U.esc(m.text)}</div>` : ''}${m.report ? reportHtml(m.report) : ''}${m.analysis ? analysis() : ''}${acts.length ? `<div class="row">${acts.map(a => `<button class="btn small ${a.ghost ? 'ghost' : ''}" data-act="${a.act}" ${a.id ? `data-id="${U.esc(a.id)}"` : ''} ${a.val ? `data-val="${U.esc(a.val)}"` : ''}>${U.esc(a.label)}</button>`).join('')}</div>` : ''}</div>`;
};
function quick(c) {
  const fl = FLOWS[c.flow], pill = (t, on, act = 'qr') => `<button class="pill ${on ? 'on' : ''}" data-act="${act}" data-t="${U.esc(t)}" ${act === 'multiToggle' ? `aria-pressed="${!!on}"` : ''}>${U.esc(t)}</button>`;
  if (fl) {
    const st = fl.steps[c.step];
    if (st.multi) return st.multi.map(r => pill(r, (M.state.multi || []).includes(r), 'multiToggle')).join('') + '<button class="pill on" data-act="multiDone">تم</button>';
    return (st.chips || []).map(t => pill(t)).join('');
  }
  return ['مركزة وجاهزة', 'مشتتة', 'متعبة', 'قيّمي يومي', 'مراجعة الأسبوع', 'خطوتي التالية', 'تشخيص شامل', 'تقرير لـ Claude'].map(t => pill(t)).join('');
}
function chatView() {
  const c = Chat.get();
  return `<section class="card"><p class="who-note">مستشار محلي يعتمد على قواعد وبياناتك المسجلة، وليس ذكاءً اصطناعيًا. لا يرى تصاميمك.</p>
    <div class="chat-log" role="log" aria-live="polite">${c.messages.map(msgHtml).join('')}${M.state.typing ? '<div class="typing" aria-label="يكتب"><i></i><i></i><i></i></div>' : ''}</div></section>
    <div class="composer"><div class="qr">${quick(c)}</div>
      <form id="chat-form"><label class="attach">أرفقي<input type="file" accept="image/*,application/pdf" multiple data-change="chatFile" aria-label="إرفاق عمل"></label>
        <textarea id="chat-in" data-draft rows="1" placeholder="اكتبي ردك هنا" enterkeyhint="send" aria-label="رسالتك">${U.esc(M.state.draft || '')}</textarea><button class="btn" type="submit">إرسال</button></form></div>`;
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
  const tab = ['design', 'claude'].includes(M.state.adv) ? M.state.adv : 'chat';
  const body = { chat: chatView, design, claude: claudeTab }[tab]();
  return `${UI.head('المستشار', 'محادثة تسألك مباشرة وتعطيك تقريرًا بما سجلتِه.')}
    ${UI.tabs('adv', { chat: 'محادثة', design: 'مراجعة تصميم', claude: 'تقرير لـ Claude' }, tab)}${body}`;
};
M.after = M.after || {};
M.after.advisor = () => {
  document.getElementById('chat-form')?.addEventListener('submit', (e) => { e.preventDefault(); send(M.state.draft || ''); });
  if (document.querySelector('.chat-log') && !M.state.greeting && !M.state.typing) {
    const c = Chat.get(), f = M.state.startFlow;
    M.state.startFlow = '';
    if (f || !c.messages.length) { M.state.greeting = true; (c.messages.length ? startFlow(f) : greet(f)).finally(() => { M.state.greeting = false; }); }
  }
  if (M.state.toBottom && document.querySelector('.chat-log')) { M.state.toBottom = false; window.scrollTo(0, document.documentElement.scrollHeight); }
  techCheck();
};
})();
