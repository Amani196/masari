/* مساري — التنقل والتشغيل */
'use strict';
(() => {
const NAV = [
  ['today', 'لوحة اليوم', '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>'],
  ['learn', 'مسارات التعلم', '<path d="M2 8l10-4 10 4-10 4zM6 10v6c3 3 9 3 12 0v-6"/>'],
  ['identity', 'الهوية البصرية والتصميم', '<path d="M12 3a9 9 0 100 18c2 0 2-1.5 1-2.500s0-2.500 2-2.500h2a4 4 0 004-4c0-5-4-9-9-9zM7.500 12h.01M10 7.500h.01M15 7.500h.01"/>'],
  ['projects', 'التطبيق العملي والمشاريع', '<path d="M3 7h6l2 2h10v10H3zM3 7V5h6l2 2"/>'],
  ['marketing', 'التسويق الشخصي', '<path d="M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6"/>'],
  ['career', 'المسار الوظيفي', '<path d="M3 8h18v12H3zM9 8V5h6v3M3 13h18"/>'],
  ['advisor', 'المستشار الذكي', '<path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5"/>'],
  ['achievements', 'الإنجازات والتقارير', '<path d="M8 4h8v6a4 4 0 01-8 0zM8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 14v4M8 21h8"/>'],
  ['money', 'الدخل والإدارة المالية', '<path d="M3 6h18v12H3zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM6 9v.01M18 15v.01"/>'],
  ['prefs', 'الإعدادات والنسخ الاحتياطي', '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5"/>'],
];

M.seed = async () => {
  /* يضيف الدروس الجديدة فقط، ولا يمس تقدمك ولا يعيد ما حذفتِه */
  const seeded = new Set(S.meta.seeded || []);
  const fresh = M.C.seedLessons().filter(l => !S.items.has(l.id) && !seeded.has(l.id));
  if (fresh.length) { await M.DB.put('items', ...fresh); fresh.forEach(l => S.items.set(l.id, l)); }
  if ((S.meta.lessonsV || 0) < 2) {
    for (const l of M.C.seedLessons()) {
      const cur = S.items.get(l.id); if (!cur) continue;
      const up = { ...cur, title: l.title, desc: l.desc, goal: l.goal, exercise: l.exercise, url: cur.url && cur.url !== l.url && !/^https:\/\/(www\.)?(affinity\.studio|canva\.com|help\.figma\.com)/.test(cur.url) ? cur.url : l.url };
      await M.DB.put('items', up); S.items.set(up.id, up);
    }
  }
  if ((S.meta.lessonsV || 0) < 3) {
    /* المنهج الجديد: تُحذف الدروس القديمة التي لم تلمسيها، وتبقى التي عملتِ عليها */
    const keep = new Set(M.C.seedIds());
    for (const l of S.list('lesson')) {
      if (!l.id.startsWith('seed-') || keep.has(l.id)) continue;
      const touched = l.status !== 'todo' || l.notes || +l.mastery;
      if (!touched) { await M.DB.del('items', l.id); S.items.delete(l.id); }
      else if (!(l.track in M.C.tracks)) { const up = { ...l, track: 'path' }; await M.DB.put('items', up); S.items.set(up.id, up); }
    }
  }
  if ((S.meta.lessonsV || 0) < 4) {
    /* دروس مختصرة: فيديو واحد وواجب. تُحدَّث نصوص الدروس دون المساس بتقدمك وملاحظاتك */
    const now = new Map(M.C.seedLessons().map(l => [l.id, l]));
    for (const l of S.list('lesson')) {
      if (!l.id.startsWith('seed-')) continue;
      const n = now.get(l.id);
      const touched = l.status !== 'todo' || l.notes || +l.mastery;
      if (n) { const up = { ...l, track: n.track, level: n.level, title: n.title, desc: n.desc, goal: n.goal, exercise: n.exercise, res: n.res, tasks: n.tasks, guide: n.guide, order: n.order }; await M.DB.put('items', up); S.items.set(up.id, up); }
      else if (!touched) { await M.DB.del('items', l.id); S.items.delete(l.id); }
      else if (!(l.track in M.C.tracks)) { const up = { ...l, track: 'path' }; await M.DB.put('items', up); S.items.set(up.id, up); }
    }
  }
  await S.saveMeta({ lessonsV: 4, seeded: [...new Set([...seeded, ...M.C.seedLessons().map(l => l.id)])], firstDay: S.meta.firstDay || U.today() });
};

M.route = () => { const h = location.hash.slice(1); return M.pages[h] ? h : 'today'; };
M.go = (r) => { UI.close(); if (location.hash === '#' + r) M.render(); else location.hash = r; document.body.classList.remove('nav-open'); };

let themed = false;
M.applyTheme = () => {
  const t = S.settings.theme, root = document.documentElement;
  if (t === 'light' || t === 'dark') { root.dataset.theme = t; themed = true; } else if (themed) { delete root.dataset.theme; themed = false; }
};

let lastRoute = '';
M.render = () => {
  flush();
  const route = M.route(), main = document.getElementById('main');
  const y = window.scrollY, active = document.activeElement, focus = active?.id, caret = active?.selectionStart;
  main.innerHTML = M.pages[route]();
  document.querySelectorAll('#nav a').forEach(a => { const on = a.dataset.r === route; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.getElementById('bar-title').textContent = NAV.find(n => n[0] === route)[1];
  M.Files.hydrate(main);
  /* تحديث النافذة المفتوحة (قائمة كل المهام) بعد أي تغيير */
  if (document.querySelector('#modal [aria-label="كل المهام المفتوحة"]')) M.actions.allTasks();
  window.scrollTo(0, route === lastRoute ? y : 0);
  if (focus && route === lastRoute) {
    const el = document.getElementById(focus);
    el?.focus({ preventScroll: true });
    if (caret != null) try { el.setSelectionRange(caret, caret); } catch (e) {}
  }
  M.after?.[route]?.();
  lastRoute = route;
  M.Timer.paint();
};

/* ---------- الحفظ التلقائي للحقول ---------- */
const pending = new Map();
const later = (key, fn) => { clearTimeout(pending.get(key)?.t); pending.set(key, { fn, t: setTimeout(() => { pending.delete(key); fn(); }, 400) }); };
const flush = () => { for (const [k, p] of pending) { clearTimeout(p.t); pending.delete(k); p.fn(); } };

function bind() {
  document.addEventListener('click', (e) => {
    if (e.target.classList?.contains('overlay')) return;
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = M.actions[el.dataset.act];
    if (!fn) return;
    if (el.tagName !== 'SUMMARY') e.preventDefault();
    flush();
    Promise.resolve(fn(el, e)).catch(err => { console.error(err); UI.toast('حدث خطأ غير متوقع. بياناتك المحفوظة لم تتأثر.', 'bad'); });
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.type === 'range') el.nextElementSibling.textContent = el.value + '%';
    if (el.dataset.journal) {
      const day = U.today(), field = el.dataset.journal, val = el.value;
      later('j-' + field, () => M.Journal.save({ [field]: val }, day));
    } else if (el.dataset.stage !== undefined) {
      const id = M.state.brand, i = el.dataset.stage, val = el.value;
      later('st-' + i, () => { const b = S.get(id); if (b) S.patch(id, { answers: { ...b.answers, [i]: val }, activity: [...new Set([...(b.activity || []), U.today()])] }); });
    } else if (el.dataset.draft !== undefined) { M.state.draft = el.value; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; }
    else if (el.dataset.dr) { M.state.dr[el.dataset.dr] = el.value; M.state.dr.report = ''; }
    else if (el.dataset.set && !['checkbox', 'select-one'].includes(el.type)) {
      const k = el.dataset.set, val = el.value;
      later('set-' + k, () => saveSetting(k, val));
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.change) return M.changes[el.dataset.change](el);
    if (el.dataset.set) {
      flush();
      saveSetting(el.dataset.set, el.type === 'checkbox' ? el.checked : el.value).then(() => { if (el.dataset.set === 'theme') M.applyTheme(); });
    }
  });
  const NUM = { focusMin: [1, 180], breakMin: [1, 60], maxToday: [1, 15], incomeGoal: [0, 1e12], backupDays: [0, 365], weekStart: [0, 6] };
  async function saveSetting(k, v) {
    if (NUM[k]) { if (v === '' && k !== 'incomeGoal') return; v = Math.min(NUM[k][1], Math.max(NUM[k][0], +v || 0)); }
    await S.saveSettings({ [k]: v });
    if ((k === 'focusMin') && !M.Timer.running()) M.Timer.set(v);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.id === 'chat-in') { e.preventDefault(); e.target.form.requestSubmit(); }
    if (e.key === 'Escape') { if (document.getElementById('viewer')) return M.actions.closeViewer(); UI.close(); document.body.classList.remove('nav-open'); } });
  window.addEventListener('hashchange', () => { flush(); UI.close(); document.body.classList.remove('nav-open'); M.render(); });
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
    else if (U.today() !== day) { day = U.today(); M.state.calm = false; M.render(); }
    else M.Timer.tick();
  });
  let day = U.today();
}
M.actions.menu = () => {
  if (window.matchMedia('(min-width: 1000px)').matches) document.body.classList.toggle('nav-hidden');
  else document.body.classList.toggle('nav-open');
};
M.actions.nav = (el) => M.go(el.dataset.r);
M.actions.reload = () => location.reload();

async function serviceWorker() {
  if (!('serviceWorker' in navigator) || window.MASARI_PREVIEW || !/^https?:$/.test(location.protocol)) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    M.status.offline = true;
  } catch (e) { console.warn('SW', e); }
}

/* ---------- الوضع الليلي والنهاري وشاشة الترحيب ---------- */
const ICON = {
  sun: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z"/></svg>',
};
const isDark = () => S.settings.theme === 'dark' || (S.settings.theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
M.paintThemeBtn = () => { const b = document.getElementById('theme-btn'); if (b) { b.innerHTML = isDark() ? ICON.sun : ICON.moon; b.setAttribute('aria-pressed', isDark()); b.title = isDark() ? 'التحويل إلى الوضع النهاري' : 'التحويل إلى الوضع الليلي'; } };
M.actions.themeToggle = async () => { await S.saveSettings({ theme: isDark() ? 'light' : 'dark' }); M.applyTheme(); M.paintThemeBtn(); if (M.splash.el) M.splash.setMode(isDark() ? 'night' : 'day'); if (M.splash.el && !M.splash.el.classList.contains('closing')) M.splash.arm(); };

const SPLASH_MS = 3600;
/* تُرسم الشاشة من index.html فورًا، ويضبط core.js وقتها ورسالتها قبل أي شيء آخر */
M.splash = {
  el: null, timer: null,
  adopt() {
    const el = this.el = document.getElementById('splash');
    if (!el) return;
    if (window.MASARI_NOSPLASH) { el.remove(); document.body.classList.remove('splashing'); this.el = null; return; }
    const n = (S.settings.name || '').trim(), sp = window.__sp || {};
    if (n && sp.greet) el.querySelector('.splash-hello').textContent = `${sp.greet} يا ${n}`;
    this.look();
    this.arm();
    el.querySelector('.splash-go').focus({ preventScroll: true });
  },
  look() {
    if (!this.el) return;
    const mode = this.mode || (window.__sp && window.__sp.mode) || 'day';
    this.setMode(mode);
  },
  setMode(mode) {
    this.mode = mode;
    this.el.classList.toggle('night', mode === 'night'); this.el.classList.toggle('day', mode === 'day');
    this.el.querySelector('.splash-theme').innerHTML = mode === 'night' ? ICON.sun : ICON.moon;
    this.el.querySelector('.s-sky').innerHTML = window.__spSky(mode);
  },
  arm() {
    clearTimeout(this.timer);
    const bar = this.el.querySelector('.splash-bar i');
    bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `splashbar ${SPLASH_MS}ms linear forwards`;
    this.timer = setTimeout(() => this.hide(), SPLASH_MS);
  },
  hide() {
    clearTimeout(this.timer);
    const el = this.el; if (!el || el.classList.contains('closing')) return;
    el.classList.add('closing');
    const done = () => { el.remove(); document.body.classList.remove('splashing'); if (this.el === el) this.el = null; };
    el.addEventListener('animationend', (e) => { if (e.animationName === 'iris' || e.animationName === 'irisfade') done(); });
    setTimeout(done, 1500);
  },
};
M.actions.splashGo = () => M.splash.hide();
async function boot() {
  document.getElementById('nav').innerHTML = NAV.map(([r, label, icon]) => `<a href="#${r}" data-act="nav" data-r="${r}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span></a>`).join('');
  try {
    await M.DB.open();
    await S.load();
    await M.seed();
  } catch (e) {
    console.error(e);
    M.DB.idb = null; M.DB.mode = 'memory';
    await M.seed();
  }
  M.applyTheme(); M.paintThemeBtn();
  M.Timer.load();
  bind();
  M.render();
  M.splash.adopt();
  if (M.DB.mode === 'memory') UI.toast('تعذر فتح التخزين: لن تُحفظ البيانات. أغلقي التصفح الخاص وأعيدي الفتح.', 'bad');
  setInterval(() => M.Timer.tick(), 500);
  M.Timer.tick();
  await serviceWorker();
  try { M.status.persisted = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch (e) {}
  if (M.route() === 'prefs') M.render();
  M.ready = true;
}
boot();
})();
