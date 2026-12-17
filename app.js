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
      else if (!(l.track in M.C.tracks)) { const up = { ...l, track: 'basics' }; await M.DB.put('items', up); S.items.set(up.id, up); }
    }
  }
  await S.saveMeta({ lessonsV: 3, seeded: [...new Set([...seeded, ...M.C.seedLessons().map(l => l.id)])], firstDay: S.meta.firstDay || U.today() });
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
M.actions.themeToggle = async () => { await S.saveSettings({ theme: isDark() ? 'light' : 'dark' }); M.applyTheme(); M.paintThemeBtn(); M.splash.look(); if (M.splash.el && !M.splash.el.classList.contains('closing')) M.splash.arm(); };

const MSG = {
  day: ['يوم جديد وصفحة بيضاء. ابدئي بخطوة صغيرة.', 'قهوتك جاهزة وأولى مهامك تنتظر. هيا بنا!', 'كل تصميم عظيم بدأ بخطوط بسيطة.', 'اليوم تحدٍّ جديد يناديكِ، وأنتِ قادرة عليه.', 'نشاطك أجمل ما في هذا الصباح. أنجزي واستمتعي.'],
  night: ['مساء هادئ لإنهاء ما بدأتِ. خطوة واحدة تكفي.', 'ما أنجزتِه اليوم يستحق الفخر. أكملي بهدوء.', 'القمر معك وقلمك جاهز. لنختم اليوم بإنجاز.', 'مراجعة قصيرة الليلة تصنع غدًا أفضل.', 'التعب يمر والإنجاز يبقى. أنتِ تتقدمين.'],
};
const SPLASH_MS = 4800;
M.splash = {
  el: null, timer: null, msg: '',
  timeMode() { const h = new Date().getHours(); return h >= 17 || h < 5 ? 'night' : 'day'; },
  greeting() { const h = new Date().getHours(), n = (S.settings.name || '').trim(); const g = h < 5 || h >= 17 ? 'مساء الخير' : h < 12 ? 'صباح الخير' : 'يومك سعيد'; return n ? `${g} يا ${n}` : g; },
  html() {
    return `<button class="splash-theme" data-act="themeToggle" aria-label="تبديل الوضع الليلي والنهاري"></button>
    <div class="splash-inner">
      <svg class="splash-art" viewBox="0 0 320 220" aria-hidden="true" focusable="false">
        <g class="s-sky"></g>
        <rect x="14" y="186" width="292" height="10" rx="5" class="s-desk"/>
        <g class="s-book"><rect x="70" y="92" width="112" height="96" rx="8" class="s-cover"/><rect x="76" y="98" width="100" height="84" rx="5" class="s-paper"/>
          <text x="126" y="115" text-anchor="middle" class="s-title">مهامي</text>
          <g class="s-todo">
            <rect x="86" y="126" width="12" height="12" rx="3" class="s-box"/><path class="s-tick t1" d="M88 132l3 3.500 6-7.500"/><rect x="106" y="130" width="58" height="4" rx="2" class="s-line"/>
            <rect x="86" y="146" width="12" height="12" rx="3" class="s-box"/><path class="s-tick t2" d="M88 152l3 3.500 6-7.500"/><rect x="106" y="150" width="48" height="4" rx="2" class="s-line"/>
            <rect x="86" y="166" width="12" height="12" rx="3" class="s-box"/><rect x="106" y="170" width="38" height="4" rx="2" class="s-line"/>
          </g></g>
        <g class="s-steam"><path d="M222 108c-7-9 7-14 0-24"/><path d="M238 110c-7-9 7-14 0-24"/></g>
        <path d="M206 118h50v16a22 22 0 01-22 22h-6a22 22 0 01-22-22z" class="s-cup"/><path d="M256 124h7a9 9 0 010 18h-9" class="s-handle"/><rect x="211" y="123" width="40" height="7" rx="3.500" class="s-band"/>
        <g class="s-pen" transform="rotate(-24 190 176)"><rect x="150" y="170" width="78" height="10" rx="3" class="s-pen-body"/><path d="M150 170l-16 5 16 5z" class="s-pen-tip"/><rect x="220" y="170" width="9" height="10" rx="3" class="s-pen-cap"/></g>
      </svg>
      <h1 class="splash-hello">${U.esc(this.greeting())}</h1>
      <p class="splash-msg">${U.esc(this.msg)}</p>
      <button class="splash-go" data-act="splashGo">ابدئي يومك</button>
      <div class="splash-bar" aria-hidden="true"><i></i></div>
    </div>`;
  },
  look() {
    if (!this.el) return;
    const mode = isDark() ? 'night' : 'day';
    this.el.classList.toggle('night', mode === 'night'); this.el.classList.toggle('day', mode === 'day');
    this.el.querySelector('.splash-theme').innerHTML = mode === 'night' ? ICON.sun : ICON.moon;
    this.lookSky(mode, this.el.querySelector('.s-sky'));
  },
  show() {
    if (window.MASARI_NOSPLASH) return;
    const pool = MSG[this.timeMode()];
    this.msg = pool[Math.floor(Math.random() * pool.length)];
    const el = this.el = document.createElement('div');
    el.id = 'splash'; el.className = 'splash ' + this.timeMode(); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'شاشة الترحيب');
    el.innerHTML = this.html();
    document.body.append(el); document.body.classList.add('splashing');
    /* الشاشة تتبع الوقت عند الفتح، ثم يغيّرها زر الوضع */
    el.querySelector('.splash-theme').innerHTML = this.timeMode() === 'night' ? ICON.sun : ICON.moon;
    this.lookSky(this.timeMode(), el.querySelector('.s-sky'));
    this.arm();
    el.querySelector('.splash-go').focus({ preventScroll: true });
  },
  lookSky(mode, sky) { sky.innerHTML = mode === 'night'
    ? '<path d="M270 24a24 24 0 1 0 16 41 20 20 0 0 1-16-41z" class="s-sun"/><g class="s-star"><circle cx="40" cy="40" r="2.500"/><circle cx="96" cy="26" r="2"/><circle cx="170" cy="48" r="3"/><circle cx="220" cy="22" r="2"/><circle cx="300" cy="96" r="2"/></g>'
    : '<g class="s-rays"><g stroke="currentColor" stroke-width="5" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="262" y1="22" x2="262" y2="8" transform="rotate(${a} 262 50)"/>`).join('') + '</g></g><circle cx="262" cy="50" r="20" class="s-sun"/>'; },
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
  M.splash.show();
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
