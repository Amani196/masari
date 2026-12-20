/* مساري — شاشة الترحيب تُضبط هنا قبل أي شيء آخر ليبدأ الفتح فورًا */
(function () {
  var h = new Date().getHours(), night = h >= 17 || h < 5, el = document.getElementById('splash');
  var greet = h >= 5 && h < 12 ? 'صباح الخير' : 'مساء الخير';
  var MSG = { day: ['يوم جديد وصفحة بيضاء. ابدئي بخطوة صغيرة.', 'قهوتك جاهزة وأولى مهامك تنتظر. هيا بنا!', 'كل تصميم عظيم بدأ بخطوط بسيطة.', 'اليوم تحدٍّ جديد يناديكِ، وأنتِ قادرة عليه.', 'نشاطك أجمل ما في هذا الصباح. أنجزي واستمتعي.'],
    night: ['مساء هادئ لإنهاء ما بدأتِ. خطوة واحدة تكفي.', 'ما أنجزتِه اليوم يستحق الفخر. أكملي بهدوء.', 'القمر معك وقلمك جاهز. لنختم اليوم بإنجاز.', 'مراجعة قصيرة الليلة تصنع غدًا أفضل.', 'التعب يمر والإنجاز يبقى. أنتِ تتقدمين.'] };
  var pool = MSG[night ? 'night' : 'day'], msg = pool[Math.floor(Math.random() * pool.length)];
  var rays = [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { return '<line x1="262" y1="22" x2="262" y2="8" transform="rotate(' + a + ' 262 50)"/>'; }).join('');
  window.__spSky = function (mode) {
    return mode === 'night'
      ? '<path d="M270 24a24 24 0 1 0 16 41 20 20 0 0 1-16-41z" class="s-sun"/><g class="s-star"><circle cx="40" cy="40" r="2.500"/><circle cx="96" cy="26" r="2"/><circle cx="170" cy="48" r="3"/><circle cx="220" cy="22" r="2"/><circle cx="300" cy="96" r="2"/></g>'
      : '<g class="s-rays"><g stroke="currentColor" stroke-width="5" stroke-linecap="round">' + rays + '</g></g><circle cx="262" cy="50" r="20" class="s-sun"/>';
  };
  window.__sp = { mode: night ? 'night' : 'day', greet: greet, msg: msg };
  if (el) {
    el.className = 'splash ' + (night ? 'night' : 'day');
    el.querySelector('.splash-hello').textContent = greet;
    el.querySelector('.splash-msg').textContent = msg;
    el.querySelector('.s-sky').innerHTML = window.__spSky(night ? 'night' : 'day');
    el.querySelector('.splash-theme').innerHTML = night
      ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"/></svg>'
      : '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z"/></svg>';
  }
})();
/* مساري — النواة: الأدوات والتخزين وعناصر الواجهة */
'use strict';
const M = window.M = { pages: {}, actions: {}, VERSION: '1.3.0' };

/* ---------- أدوات ---------- */
const U = M.U = {
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  esc: (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  ymd: (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  parse: (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); },
  today: () => U.ymd(),
  addDays: (s, n) => { const d = U.parse(s); d.setDate(d.getDate() + n); return U.ymd(d); },
  weekStart: (s, ws) => U.addDays(s, -((U.parse(s).getDay() - ws + 7) % 7)),
  monthStart: (s) => s.slice(0, 8) + '01',
  monthEnd: (s) => { const d = U.parse(s); return U.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); },
  addMonths: (s, n) => { const d = U.parse(U.monthStart(s)); d.setMonth(d.getMonth() + n); return U.ymd(d); },
  fmt: (s, o) => /^\d{4}-\d\d-\d\d$/.test(s) ? new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', o || { day: 'numeric', month: 'long' }).format(U.parse(s)) : '',
  inRange: (d, a, b) => !!d && d >= a && d <= b,
  num: (n) => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US'),
  mins: (m) => { m = Math.round(m || 0); if (m < 60) return m + ' د'; const h = Math.floor(m / 60), r = m % 60; return h + ' س' + (r ? ' ' + r + ' د' : ''); },
  pct: (a, b) => b ? Math.round(a / b * 100) : 0,
  safeUrl: (u) => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '',
  pick: (arr, seed) => arr[Math.abs(seed) % arr.length],
  daySeed: (s) => Math.floor(U.parse(s).getTime() / 864e5),
  sum: (arr, f) => arr.reduce((t, x) => t + (+f(x) || 0), 0),
};

/* ---------- قاعدة البيانات (IndexedDB) ---------- */
const DB = M.DB = {
  idb: null, mode: 'idb', mem: { items: new Map(), kv: new Map(), files: new Map(), snapshots: new Map() },
  open() {
    return new Promise((resolve) => {
      const fail = () => { DB.mode = 'memory'; resolve(); };
      try {
        const req = indexedDB.open('masari', 1);
        /* الترقيات تضيف فقط ولا تحذف أي مخزن، حتى لا تضيع البيانات عند التحديث */
        req.onupgradeneeded = () => {
          const d = req.result;
          for (const [name, key] of [['items', 'id'], ['kv', 'k'], ['files', 'id'], ['snapshots', 'id']])
            if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath: key });
        };
        req.onsuccess = () => { DB.idb = req.result; DB.idb.onversionchange = () => DB.idb.close(); resolve(); };
        req.onerror = fail;
      } catch (e) { fail(); }
    });
  },
  tx(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = DB.idb.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = t.onabort = () => reject(t.error || new Error('تعذر الحفظ'));
    });
  },
  key: (store, v) => store === 'kv' ? v.k : v.id,
  async all(store) { return DB.idb ? DB.tx(store, 'readonly', s => s.getAll()) : [...DB.mem[store].values()]; },
  async get(store, k) { return DB.idb ? DB.tx(store, 'readonly', s => s.get(k)) : DB.mem[store].get(k); },
  async put(store, ...vals) {
    if (!DB.idb) return vals.forEach(v => DB.mem[store].set(DB.key(store, v), v));
    return DB.tx(store, 'readwrite', s => { vals.forEach(v => s.put(v)); });
  },
  async del(store, k) { return DB.idb ? DB.tx(store, 'readwrite', s => { s.delete(k); }) : DB.mem[store].delete(k); },
  async clear(store) { return DB.idb ? DB.tx(store, 'readwrite', s => { s.clear(); }) : DB.mem[store].clear(); },
};

/* ---------- المخزن ---------- */
const DEFAULTS = {
  name: '', theme: 'auto', focusMin: 25, breakMin: 5, weekStart: 6, workStart: '09:00', workEnd: '17:00',
  workDays: [0, 1, 2, 3, 4], goals: '', maxToday: 5, incomeGoal: 0, currency: 'ر.س', messages: '',
  backupDays: 7, lastBackup: '', sound: true,
};
const S = M.S = {
  items: new Map(), settings: { ...DEFAULTS }, meta: {},
  async load() {
    (await DB.all('items')).forEach(i => S.items.set(i.id, i));
    for (const row of await DB.all('kv')) {
      if (row.k === 'settings') S.settings = { ...DEFAULTS, ...row.v };
      if (row.k === 'meta') S.meta = row.v;
    }
  },
  list(type, filter) {
    const out = [];
    for (const i of S.items.values()) if (i.type === type && (!filter || filter(i))) out.push(i);
    return out.sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
  },
  get: (id) => S.items.get(id),
  async save(type, obj) {
    const now = Date.now();
    const item = { ...obj, type, id: obj.id || U.uid(), createdAt: obj.createdAt || now, updatedAt: now };
    /* الذاكرة أولًا حتى لا تقرأ الشاشة نسخة قديمة، ونتراجع إن فشل الحفظ */
    const prev = S.items.get(item.id);
    S.items.set(item.id, item);
    try { await DB.put('items', item); }
    catch (e) { prev ? S.items.set(item.id, prev) : S.items.delete(item.id); UI.toast('تعذر الحفظ. قد تكون مساحة الجهاز ممتلئة.', 'bad'); throw e; }
    return item;
  },
  patch(id, p) { const it = S.items.get(id); return it ? S.save(it.type, { ...it, ...p }) : null; },
  async remove(id) { await DB.del('items', id); S.items.delete(id); },
  async removeWithUndo(id, label) {
    const it = S.items.get(id); if (!it) return;
    await S.remove(id); M.render();
    UI.toast(`حُذف ${label || 'العنصر'}`, '', { label: 'تراجع', fn: async () => { await S.save(it.type, it); M.render(); } });
  },
  async saveSettings(p) { S.settings = { ...S.settings, ...p }; await DB.put('kv', { k: 'settings', v: S.settings }); },
  async saveMeta(p) { S.meta = { ...S.meta, ...p }; await DB.put('kv', { k: 'meta', v: S.meta }); },
};

/* ---------- الملفات المرفقة ---------- */
const Files = M.Files = {
  MAX: 12 * 1024 * 1024,
  async add(file) {
    let blob = file, type = file.type || 'application/octet-stream';
    if (/^image\/(jpeg|png|webp|heic|heif)$/i.test(type)) blob = await Files.shrink(file).catch(() => file);
    if (blob.size > Files.MAX) { UI.toast(`الملف «${file.name}» أكبر من 12 ميغابايت. أضيفي رابطه بدلًا من رفعه.`, 'bad'); return null; }
    const rec = { id: U.uid(), name: file.name || 'ملف', type: blob.type || type, size: blob.size, blob, createdAt: Date.now() };
    await DB.put('files', rec);
    return rec.id;
  },
  async shrink(file, max = 2000) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, max / Math.max(img.width, img.height));
      if (k === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      return await new Promise(res => c.toBlob(b => res(b && b.size < file.size ? b : file), type, .88));
    } finally { URL.revokeObjectURL(url); }
  },
  /* معرض المرفقات: يُملأ بعد الرسم */
  gallery: (ids) => ids && ids.length ? `<div class="thumbs">${ids.map(id => `<button type="button" class="thumb" data-file="${U.esc(id)}" data-act="openFile" data-id="${U.esc(id)}">…</button>`).join('')}</div>` : '',
  urls: new Map(),
  async url(id) {
    if (Files.urls.has(id)) return Files.urls.get(id);
    const r = await DB.get('files', id); if (!r) return null;
    const u = { url: URL.createObjectURL(r.blob), rec: r };
    Files.urls.set(id, u);
    return u;
  },
  async hydrate(root) {
    for (const el of root.querySelectorAll('[data-file]')) {
      const f = await Files.url(el.dataset.file);
      if (!f) { el.textContent = 'مفقود'; continue; }
      if (f.rec.type.startsWith('image/')) el.innerHTML = `<img src="${f.url}" alt="${U.esc(f.rec.name)}">`;
      else el.innerHTML = `<span>${f.rec.type.includes('pdf') ? 'PDF' : 'ملف'}</span><small>${U.esc(f.rec.name)}</small>`;
    }
  },
};
M.actions.openFile = async (el) => {
  const f = await Files.url(el.dataset.id); if (!f) return;
  const v = document.createElement('div'); v.className = 'overlay'; v.id = 'viewer';
  v.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><header><h2>${U.esc(f.rec.name)}</h2><button class="icon-btn" data-act="closeViewer" aria-label="إغلاق">✕</button></header><div class="sheet-body">
    ${f.rec.type.startsWith('image/') ? `<img class="full" src="${f.url}" alt="">` : '<p class="muted">لفتح الملف احفظيه أو شاركيه.</p>'}
    <div class="row"><button class="btn" data-act="saveFile" data-id="${U.esc(el.dataset.id)}">حفظ أو مشاركة</button></div></div></div>`;
  document.body.append(v);
};
M.actions.closeViewer = () => document.getElementById('viewer')?.remove();
M.actions.saveFile = async (el) => { const f = await Files.url(el.dataset.id); if (f) UI.saveBlob(f.rec.blob, f.rec.name); };

/* ---------- عناصر الواجهة ---------- */
const UI = M.UI = {
  toast(msg, kind = '', action) {
    const box = document.getElementById('toasts'), t = document.createElement('div');
    t.className = 'toast ' + kind; t.setAttribute('role', 'status');
    t.innerHTML = `<span>${U.esc(msg)}</span>`;
    if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { t.remove(); action.fn(); }; t.append(b); }
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), action ? 7000 : 3500);
  },
  modal(title, html) {
    UI.close();
    const m = document.createElement('div'); m.className = 'overlay'; m.id = 'modal';
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${U.esc(title)}"><header><h2>${U.esc(title)}</h2><button class="icon-btn" data-act="closeModal" aria-label="إغلاق">✕</button></header><div class="sheet-body">${html}</div></div>`;
    document.body.append(m);
    Files.hydrate(m);
    return m;
  },
  onClose: null,
  close() { document.getElementById('modal')?.remove(); const f = UI.onClose; UI.onClose = null; f?.(); },
  confirm(text, yes = 'نعم، تابعي') {
    return new Promise(res => {
      const m = UI.modal('تأكيد', `<p>${U.esc(text)}</p><div class="row end"><button class="btn ghost" id="c-no">إلغاء</button><button class="btn danger" id="c-yes">${U.esc(yes)}</button></div>`);
      /* أي إغلاق للنافذة يُعد رفضًا */
      UI.onClose = () => res(false);
      m.querySelector('#c-no').onclick = () => UI.close();
      m.querySelector('#c-yes').onclick = () => { UI.onClose = null; UI.close(); res(true); };
    });
  },
  options: (opts, val) => (Array.isArray(opts) ? opts.map(o => Array.isArray(o) ? o : [o, o]) : Object.entries(opts))
    .map(([v, l]) => `<option value="${U.esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${U.esc(l)}</option>`).join(''),
  field(f, v) {
    const id = 'f-' + f.k, req = f.required ? 'required' : '', ph = f.ph ? `placeholder="${U.esc(f.ph)}"` : '';
    let c;
    if (f.type === 'textarea') c = `<textarea id="${id}" name="${f.k}" rows="${f.rows || 3}" ${req} ${ph}>${U.esc(v)}</textarea>`;
    else if (f.type === 'select') c = `<select id="${id}" name="${f.k}">${UI.options(f.options, v)}</select>`;
    else if (f.type === 'checkbox') return `<label class="check wide"><input type="checkbox" id="${id}" name="${f.k}" ${v ? 'checked' : ''}><span>${U.esc(f.label)}</span></label>`;
    else if (f.type === 'range') c = `<div class="range"><input type="range" id="${id}" name="${f.k}" min="0" max="100" step="5" value="${+v || 0}"><output>${+v || 0}%</output></div>`;
    else if (f.type === 'files') c = `<input type="file" id="${id}" name="${f.k}" multiple accept="${f.accept || 'image/*,application/pdf'}">
      <div class="thumbs">${(v || []).map(x => `<div class="thumb-wrap"><button type="button" class="thumb" data-file="${U.esc(x)}" data-act="openFile" data-id="${U.esc(x)}">…</button><label class="check"><input type="checkbox" data-drop="${f.k}" value="${U.esc(x)}"><span>حذف</span></label></div>`).join('')}</div>`;
    else c = `<input type="${f.type || 'text'}" id="${id}" name="${f.k}" value="${U.esc(v)}" ${req} ${ph} ${f.type === 'number' ? 'step="any" min="0" inputmode="decimal"' : ''} ${f.type === 'url' ? 'dir="ltr"' : ''}>`;
    return `<div class="field ${f.wide || ['textarea', 'files'].includes(f.type) ? 'wide' : ''}"><label for="${id}">${U.esc(f.label)}</label>${c}</div>`;
  },
  /* نموذج موحد للإضافة والتعديل */
  form({ title, fields, values = {}, submit = 'حفظ', onSave, onDelete, extra = '' }) {
    /* النموذج يُفتح كنافذة منفصلة حتى لا يغلقه فتح مرفق */
    const m = UI.modal(title, `${extra}<form class="grid-form" novalidate>${fields.map(f => UI.field(f, values[f.k] ?? f.def ?? '')).join('')}
      <p class="form-error wide" hidden></p>
      <div class="row end wide">${onDelete ? '<button type="button" class="btn ghost danger-text" data-del>حذف</button><span class="grow"></span>' : ''}<button type="button" class="btn ghost" data-act="closeModal">إلغاء</button><button class="btn" type="submit">${U.esc(submit)}</button></div></form>`);
    const form = m.querySelector('form');
    if (onDelete) form.querySelector('[data-del]').onclick = () => { UI.close(); onDelete(); };
    let busy = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); if (busy) return;
      const out = {}, err = form.querySelector('.form-error');
      const show = (t) => { err.textContent = t; err.hidden = false; };
      for (const f of fields) {
        const el = form.elements[f.k];
        if (f.type === 'files') continue;
        if (f.type === 'checkbox') out[f.k] = el.checked;
        else if (f.type === 'number' || f.type === 'range') {
          if (el.validity.badInput || (el.value && (!isFinite(+el.value) || +el.value < 0))) return show(`أدخلي رقمًا صحيحًا في «${f.label}».`);
          out[f.k] = el.value === '' ? 0 : +el.value;
        } else out[f.k] = el.value.trim();
        if (f.required && !out[f.k]) { el.focus(); return show(`حقل «${f.label}» مطلوب.`); }
        if (f.type === 'url' && out[f.k] && !U.safeUrl(out[f.k])) return show(`الرابط في «${f.label}» يجب أن يبدأ بـ https://`);
      }
      busy = true;
      try {
        for (const f of fields.filter(f => f.type === 'files')) {
          const drop = [...form.querySelectorAll(`[data-drop="${f.k}"]:checked`)].map(x => x.value);
          const keep = (values[f.k] || []).filter(x => !drop.includes(x));
          for (const file of form.elements[f.k].files) { const id = await Files.add(file); if (id) keep.push(id); }
          for (const id of drop) await DB.del('files', id);
          out[f.k] = keep;
        }
        UI.close();
        await onSave(out);
        M.render();
      } catch (e2) { console.error(e2); UI.toast('حدث خطأ أثناء الحفظ.', 'bad'); }
      finally { busy = false; }
    });
    return m;
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); UI.toast('نُسخ النص', 'good'); }
    catch (e) {
      const m = UI.modal('انسخي النص', `<textarea class="mono" rows="12" readonly></textarea><p class="muted">حددي النص ثم اختاري «نسخ».</p>`);
      const t = m.querySelector('textarea'); t.value = text; t.focus(); t.select();
    }
  },
  /* حفظ ملف: قدرة التنزيل في المعاينة، أو ورقة المشاركة في iPad، أو رابط تنزيل */
  async saveBlob(blob, filename) {
    if (window.claude && window.claude.use) {
      try {
        const d = await window.claude.use('downloads');
        if (!d) { UI.toast('التنزيل غير متاح في المعاينة.', 'bad'); return false; }
        await d.save({ filename, data: blob }); return true;
      } catch (e) { UI.toast('لم يكتمل التنزيل.', 'bad'); return false; }
    }
    const touch = navigator.maxTouchPoints > 1;
    if (touch && navigator.canShare) {
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return true; }
        catch (e) {
          if (e.name === 'AbortError') return false;
          /* إن طال التجهيز يطلب Safari ضغطة جديدة قبل المشاركة */
          if (e.name === 'NotAllowedError') return new Promise(res => {
            const m = UI.modal('الملف جاهز', '<button class="btn" id="share-now">حفظ الملف</button>');
            UI.onClose = () => res(false);
            m.querySelector('#share-now').onclick = async () => {
              try { await navigator.share({ files: [file] }); UI.onClose = null; UI.close(); res(true); } catch (e2) { UI.close(); }
            };
          });
        }
      }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return true;
  },
  confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['--pink', '--sun', '--accent', '--leaf', '--peach'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i'), a = (Math.random() - .5) * Math.PI * 1.1, v = 140 + Math.random() * 220;
      s.style.cssText = `background:var(${cols[i % 5]});--x:${Math.round(Math.sin(a) * v)}px;--y:${Math.round(-Math.cos(a) * v * .8)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;animation-delay:${Math.round(Math.random() * 90)}ms`;
      box.append(s);
    }
    document.body.append(box); setTimeout(() => box.remove(), 1400);
  },
  link: (url, label = 'فتح الرابط') => U.safeUrl(url) ? `<a class="link" href="${U.esc(U.safeUrl(url))}" target="_blank" rel="noopener noreferrer">${U.esc(label)} ↗</a>` : '',
  empty: (text, btn = '') => `<div class="empty"><p>${U.esc(text)}</p>${btn}</div>`,
  tabs: (key, tabs, cur) => `<div class="tabs" role="tablist">${Object.entries(tabs).map(([k, l]) => `<button role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" data-act="tab" data-key="${key}" data-val="${k}">${U.esc(l)}</button>`).join('')}</div>`,
  bar: (pct, label) => `<div class="bar" role="img" aria-label="${U.esc(label || pct + '%')}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`,
  chip: (text, kind = '') => `<span class="chip ${kind}">${U.esc(text)}</span>`,
  stat: (label, value, sub = '') => `<div class="stat"><span>${U.esc(label)}</span><b>${U.esc(value)}</b>${sub ? `<small>${U.esc(sub)}</small>` : ''}</div>`,
  head: (title, sub, btn = '') => `<div class="page-head"><div><h1>${U.esc(title)}</h1>${sub ? `<p>${U.esc(sub)}</p>` : ''}</div>${btn ? `<div class="row">${btn}</div>` : ''}</div>`,
};
M.state = {};
M.actions.closeModal = () => UI.close();
M.actions.tab = (el) => { M.state[el.dataset.key] = el.dataset.val; M.render(); };
