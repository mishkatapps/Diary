// دفتر الأيام — العمل بدون إنترنت
// نسخة من بيانات الدفتر على الجهاز (IndexedDB) + قائمة انتظار للتغييرات.
// كل طلبات قاعدة البيانات تمر من هنا: بالنت تذهب للخادم، وبدونه تُقرأ من نسخة الجهاز وتُحفظ التغييرات حتى يعود الاتصال.
import { createClient } from './vendor/supabase.mjs';

const TABLES = {
  diary_entries: { key: ['id'], uuid: true, def: { category: 'note', ord: 0, at_time: null, amount: null, note: null, people: [], event_id: null, source: null } },
  diary_events: { key: ['id'], uuid: true, def: { done: false, note: null, place: null, people: [] } },
  diary_items: { key: ['id'], uuid: true, def: { kind: 'buy', qty: null, purpose: null, before_kind: null, before_date: null, place: null, at_name: null, note: null, done: false, done_at: null } },
  diary_photos: { key: ['id'], uuid: true, def: { entry_id: null, item_id: null } },
  diary_occ: { key: ['event_id', 'occurrence_at'], def: { done: false, known: false, known_eve: false, last_nag: null } },
  diary_lists: { key: ['kind', 'name'], def: {} },
  diary_categories: { key: ['id'], def: {} },
  diary_settings: { key: ['user_id'], def: { default_place: null, data: {} } },
};
const CHILDREN = { diary_entries: [['diary_photos', 'entry_id']], diary_items: [['diary_photos', 'item_id']], diary_events: [['diary_occ', 'event_id']] };
const isTime = (c) => /_at$/.test(c);
const norm = (c, v) => v == null ? null : isTime(c) ? Date.parse(v) : v;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createOffline(URL_, KEY) {
  const authc = createClient(URL_, KEY);
  let uid = null, idb = null, T = {}, meta = {}, qn = 0, failed = 0, seq = 0, downUntil = 0, syncing = null, flushing = null;
  const blobs = new Map(); // صور لم تُرفع بعد: المسار ← رابط محلي
  const subs = new Set(); const emit = (ev) => subs.forEach((f) => { try { f(ev); } catch (e) { console.warn(e); } });

  /* ---- التخزين على الجهاز ---- */
  const rq = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fin = (tx) => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
  const dbName = (id) => 'daftar-' + id;
  async function open(id) {
    uid = id; T = {}; meta = {}; qn = 0; blobs.clear();
    for (const t in TABLES) T[t] = new Map();
    try {
      const r = indexedDB.open(dbName(id), 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('t'); r.result.createObjectStore('q', { autoIncrement: true }); r.result.createObjectStore('bad', { autoIncrement: true }); };
      idb = await rq(r);
      const tx = idb.transaction(['t', 'q', 'bad']); const st = tx.objectStore('t');
      const jobs = Object.keys(TABLES).map((t) => rq(st.get(t)));
      const [m, ops, bad, ...rows] = await Promise.all([rq(st.get('meta')), rq(tx.objectStore('q').getAll()), rq(tx.objectStore('bad').count()), ...jobs]);
      meta = m || {}; qn = ops.length; failed = bad;
      Object.keys(TABLES).forEach((t, i) => (rows[i] || []).forEach((r2) => T[t].set(keyOf(t, r2), r2)));
      for (const o of ops) if (o.blob) blobs.set(o.path, URL.createObjectURL(o.blob));
    } catch (e) { console.warn('تخزين الجهاز غير متاح', e); idb = null; }
  }
  const keyOf = (t, r) => TABLES[t].key.map((c) => norm(c, r[c])).join('|');
  let dirty = new Set(), tm = null;
  function save(t) { dirty.add(t); clearTimeout(tm); tm = setTimeout(() => persist().catch((e) => console.warn(e)), 300); }
  async function persist(op) {
    if (!idb) { if (op) throw new Error('لا يمكن الحفظ بدون إنترنت على هذا المتصفح'); return; }
    clearTimeout(tm); const ts = [...dirty]; dirty = new Set();
    const tx = idb.transaction(['t', 'q'], 'readwrite'); const st = tx.objectStore('t');
    for (const t of ts) st.put([...T[t].values()], t);
    st.put(meta, 'meta'); if (op) tx.objectStore('q').add(op);
    await fin(tx);
  }

  /* ---- الشبكة ---- */
  const online = () => navigator.onLine !== false && Date.now() > downUntil;
  const markDown = () => { downUntil = Date.now() + 15000; emit('net'); };
  async function token() {
    if (navigator.onLine === false) return null;
    const r = await Promise.race([authc.auth.getSession().catch(() => null), wait(8000)]);
    return r?.data?.session?.access_token || null;
  }
  async function net(url, init = {}, ms = 0) {
    const tk = await token(); if (!tk) throw new TypeError('لا يوجد اتصال بالإنترنت');
    const h = new Headers(init.headers); h.set('apikey', KEY); h.set('Authorization', 'Bearer ' + tk);
    const ac = ms ? new AbortController() : null; const id = ac && setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { ...init, headers: h, ...(ac ? { signal: ac.signal } : {}) }); } finally { clearTimeout(id); }
  }
  const json = (body, status = 200, headers = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  const noNet = () => json({ message: 'لا يوجد اتصال بالإنترنت', code: 'OFFLINE' }, 503);

  /* ---- تنفيذ شروط الاستعلام على نسخة الجهاز ---- */
  const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
  const inList = (s) => { const out = []; s.slice(1, -1).replace(/"((?:[^"\\]|\\.)*)"|([^,]+)/g, (_, q, p) => { out.push(q != null ? q.replace(/\\(.)/g, '$1') : p); return ''; }); return out; };
  function tester(u) {
    const fs = [];
    for (const [c, raw] of u.searchParams) {
      if (RESERVED.has(c)) continue;
      const i = raw.indexOf('.'); const op = raw.slice(0, i), v = raw.slice(i + 1);
      const num = (a) => norm(c, a);
      if (op === 'eq') fs.push((r) => r[c] != null && String(num(r[c])) === String(num(v)));
      else if (op === 'neq') fs.push((r) => r[c] != null && String(num(r[c])) !== String(num(v)));
      else if (op === 'gte') fs.push((r) => r[c] != null && num(r[c]) >= num(v));
      else if (op === 'lte') fs.push((r) => r[c] != null && num(r[c]) <= num(v));
      else if (op === 'in') { const set = new Set(inList(v)); fs.push((r) => set.has(String(r[c]))); }
      else if (op === 'is') fs.push((r) => String(r[c] ?? null) === v);
      else throw new Error('شرط غير مدعوم بدون إنترنت: ' + op);
    }
    return (r) => fs.every((f) => f(r));
  }
  function query(t, u) {
    let rows = [...T[t].values()].filter(tester(u));
    const ord = (u.searchParams.get('order') || '').split(',').filter(Boolean).map((s) => { const p = s.split('.'); const desc = p.includes('desc'); return { c: p[0], desc, nf: p.includes('nullsfirst') || (desc && !p.includes('nullslast')) }; });
    if (ord.length) rows.sort((a, b) => {
      for (const { c, desc, nf } of ord) {
        const x = norm(c, a[c]), y = norm(c, b[c]); if (x === y) continue;
        if (x == null) return nf ? -1 : 1; if (y == null) return nf ? 1 : -1;
        return (x < y ? -1 : 1) * (desc ? -1 : 1);
      } return 0;
    });
    const total = rows.length; const off = +(u.searchParams.get('offset') || 0), lim = u.searchParams.get('limit');
    return { total, rows: rows.slice(off, lim == null ? undefined : off + +lim).map((r) => ({ ...r })) };
  }

  /* ---- القراءة ---- */
  async function read(t, u, init, head) {
    if (qn) flush(); // التغييرات المنتظرة تُرسل في الخلفية، والعرض من نسخة الجهاز حتى تصل
    if (!qn && online()) {
      const s0 = seq;
      try {
        const r = await net(u.href, init, 12000);
        if (r.status < 500) { if (r.ok && !head) absorb(t, u, r.clone(), s0).catch(() => {}); return r; }
        if (!meta.full) return r;
      } catch (e) { markDown(); }
    }
    if (!meta.full) return noNet();
    try { const q = query(t, u); return head ? new Response(null, { status: 200, headers: { 'Content-Range': `0-0/${q.total}` } }) : json(q.rows); } catch (e) { console.warn(e); return noNet(); }
  }
  async function absorb(t, u, r, s0) {
    if (u.searchParams.get('select') !== '*') return;
    const rows = await r.json(); if (!Array.isArray(rows) || seq !== s0 || qn) return;
    if (rows.length < 1000 && !u.searchParams.has('limit') && !u.searchParams.has('offset')) { const f = tester(u); for (const [k, x] of T[t]) if (f(x)) T[t].delete(k); }
    for (const x of rows) T[t].set(keyOf(t, x), x);
    save(t);
  }

  /* ---- الكتابة ---- */
  function apply(t, method, u, body, server) {
    const M = T[t]; const now = new Date().toISOString();
    if (method === 'POST') {
      const rows = (Array.isArray(body) ? body : [body]).map((b) => {
        const x = { user_id: uid, ...b }; const k = keyOf(t, x); const old = M.get(k);
        const row = { created_at: now, updated_at: now, ...TABLES[t].def, ...old, ...x }; M.set(k, row); return row;
      });
      for (const s of server || []) if (TABLES[t].key.every((c) => s[c] != null)) { const k = keyOf(t, s); M.set(k, { ...M.get(k), ...s }); }
      save(t); return rows;
    }
    const hit = [...M].filter(([, r]) => tester(u)(r));
    for (const [k, r] of hit) {
      if (method === 'DELETE') { M.delete(k); for (const [ct, fk] of CHILDREN[t] || []) { for (const [ck, cr] of T[ct]) if (cr[fk] === r.id) T[ct].delete(ck); save(ct); } }
      else M.set(k, { ...r, ...body });
    }
    save(t); return hit.map(([k, r]) => M.get(k) || r);
  }
  async function write(t, u, init) {
    const method = init.method; let body = init.body ? JSON.parse(init.body) : null;
    if (method === 'POST' && TABLES[t].uuid) { // رقم ثابت من الجهاز: إعادة الإرسال لا تكرر الحدث
      for (const b of Array.isArray(body) ? body : [body]) b.id ||= crypto.randomUUID();
      const cols = u.searchParams.get('columns'); if (cols && !cols.includes('"id"')) u.searchParams.set('columns', cols + ',"id"');
    }
    const h = new Headers(init.headers); const prefer = h.get('Prefer') || ''; const text = body == null ? undefined : JSON.stringify(body);
    seq++;
    if (!qn && online()) {
      try {
        const r = await net(u.href, { ...init, body: text });
        if (r.ok) { const s = prefer.includes('return=representation') ? await r.clone().json().catch(() => null) : null; apply(t, method, u, body, Array.isArray(s) && method === 'POST' ? s : null); seq++; }
        return r;
      } catch (e) { markDown(); }
    }
    if (!meta.full) return noNet();
    const rows = apply(t, method, u, body);
    await enqueue({ url: u.href, method, headers: { Prefer: prefer, 'Content-Type': 'application/json' }, body: text });
    return prefer.includes('return=representation') ? json(rows, method === 'POST' ? 201 : 200) : json(null, 204);
  }
  async function enqueue(op) { await persist({ ...op, at: Date.now() }); qn++; emit('queue'); if (online()) flush(); }

  /* ---- الدوال المحفوظة في الخادم، ونظيرها على الجهاز ---- */
  const LOCAL_RPC = {
    diary_is_member: () => meta.member === true,
    diary_on_this_day: ({ md }) => [...T.diary_entries.values()].filter((r) => r.day.slice(5) === md && r.category !== 'place').sort((a, b) => a.day < b.day ? 1 : -1),
    diary_stats: () => { const m = {}; for (const r of T.diary_entries.values()) m[r.category] = (m[r.category] || 0) + 1; return Object.entries(m).map(([category, entries]) => ({ category, entries })); },
    diary_word_days: ({ word }) => { const m = {}; for (const r of T.diary_entries.values()) if (r.text.includes(word)) (m[r.day.slice(0, 4)] ||= new Set()).add(r.day); return Object.keys(m).sort().map((yr) => ({ yr, days: m[yr].size })); },
  };
  async function rpc(name, u, init) {
    const loc = LOCAL_RPC[name];
    if (online() && !(qn && loc && name !== 'diary_is_member')) {
      try {
        const r = await net(u.href, init, loc ? 12000 : 0);
        if (r.ok && name === 'diary_is_member') { meta.member = await r.clone().json(); save('diary_settings'); }
        if (r.status < 500 || !loc) return r;
      } catch (e) { markDown(); }
    }
    return loc && meta.full ? json(loc(init.body ? JSON.parse(init.body) : {})) : noNet();
  }
  async function dataFetch(input, init = {}) {
    const u = new URL(typeof input === 'string' ? input : input.url || input.href); const method = (init.method || 'GET').toUpperCase();
    const m = u.pathname.match(/^\/rest\/v1\/(rpc\/)?(\w+)$/);
    if (m?.[1]) return rpc(m[2], u, init);
    if (m && TABLES[m[2]]) return method === 'GET' || method === 'HEAD' ? read(m[2], u, init, method === 'HEAD') : write(m[2], u, { ...init, method });
    return net(u.href, init);
  }
  const datac = createClient(URL_, KEY, { accessToken: async () => null, global: { fetch: dataFetch } });

  /* ---- إرسال التغييرات المنتظرة بالترتيب ---- */
  function flush() {
    if (!qn || !online() || !idb) return Promise.resolve();
    return flushing ||= (async () => {
      const run = async () => {
        let sent = 0;
        for (;;) {
          const cur = await rq(idb.transaction('q').objectStore('q').openCursor()); if (!cur) break;
          const key = cur.key, op = cur.value; let r;
          try {
            if (op.blob) {
              r = await net(`${URL_}/storage/v1/object/${op.bucket}/${op.path}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: op.blob });
              const dup = !r.ok && /exist|duplicate/i.test(await r.clone().text());
              if (r.ok || dup) r = await net(`${URL_}/rest/v1/diary_photos`, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(op.row) });
            } else r = await net(op.url, { method: op.method, headers: op.headers, body: op.body });
          } catch (e) { markDown(); break; }
          if (r.status === 401 || r.status === 408 || r.status === 429 || r.status >= 500) { downUntil = Date.now() + 15000; break; }
          const bad = !r.ok && r.status !== 409; const why = bad ? await r.text() : '';
          if (bad && op.blob) await net(`${URL_}/storage/v1/object/${op.bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [op.path] }) }).catch(() => {});
          const tx = idb.transaction(['q', 'bad'], 'readwrite'); tx.objectStore('q').delete(key); if (bad) { tx.objectStore('bad').add({ ...op, why }); failed++; console.error('تغيير مرفوض', why); } await fin(tx);
          sent++;
        }
        qn = await rq(idb.transaction('q').objectStore('q').count()); seq++;
        return sent;
      };
      const sent = navigator.locks ? await navigator.locks.request('daftar-flush', run) : await run();
      if (sent && !qn) { await sync(true).catch(() => {}); emit('synced'); } else emit('queue');
    })().catch((e) => console.warn('flush', e)).finally(() => { flushing = null; });
  }

  /* ---- نسخة كاملة على الجهاز ---- */
  function sync(force) {
    if (qn || !online()) return Promise.resolve(false);
    if (!force && meta.full && Date.now() - meta.full < 30 * 60000) return Promise.resolve(true);
    return syncing ||= (async () => {
      const s0 = seq; const got = {};
      for (const t in TABLES) {
        const rows = [];
        for (let o = 0; ; o += 1000) {
          const r = await net(`${URL_}/rest/v1/${t}?select=*&order=${TABLES[t].key.join(',')}&offset=${o}&limit=1000`, {}, 30000);
          if (r.status === 404 && t === 'diary_items') break; // الجدول لم يُنشأ بعد
          if (!r.ok) throw new Error(await r.text());
          const p = await r.json(); rows.push(...p); if (p.length < 1000) break;
        }
        got[t] = rows;
      }
      if (seq !== s0 || qn) return false; // حصل تعديل أثناء النسخ: نعيدها في المرة القادمة
      for (const t in got) { T[t] = new Map(got[t].map((r) => [keyOf(t, r), r])); dirty.add(t); }
      meta.full = Date.now(); await persist(); emit('net'); return true;
    })().finally(() => { syncing = null; });
  }
  const revive = () => { downUntil = 0; emit('net'); qn ? flush() : sync().catch(() => {}); };
  addEventListener('online', revive); addEventListener('offline', () => emit('net'));
  setInterval(() => { if (qn) flush(); }, 20000);

  return {
    sb: { auth: authc.auth, from: datac.from.bind(datac), rpc: datac.rpc.bind(datac), storage: datac.storage, functions: datac.functions },
    open, sync, flush, onChange: (f) => subs.add(f),
    /* المستخدم الحالي؛ وبدون إنترنت: آخر مستخدم دخل على هذا الجهاز */
    async currentUser() {
      const last = () => { try { return JSON.parse(localStorage.getItem('diary_user')); } catch (e) { return null; } };
      if (navigator.onLine === false) return last();
      const r = await Promise.race([authc.auth.getSession().catch((e) => ({ error: e })), wait(8000)]);
      const s = r?.data?.session;
      if (s) { const me = { id: s.user.id, email: s.user.email }; try { localStorage.setItem('diary_user', JSON.stringify(me)); } catch (e) {} return s.user; }
      if (!r || (r.error && /retry|fetch|network/i.test(r.error.name + r.error.message))) { markDown(); return last(); }
      return null;
    },
    /* كل صفوف الجدول من نسخة الجهاز، بعد التأكد من اكتمالها */
    async rows(t) { if (!meta.full) for (let i = 0; i < 3 && !meta.full; i++) await sync(true); if (!meta.full) throw new Error('لا يوجد اتصال بالإنترنت'); return [...T[t].values()]; },
    async savePhoto(bucket, path, blob, row) {
      row = { id: crypto.randomUUID(), ...row, path, bytes: blob.size };
      if (!qn && online()) {
        let up = null; try { up = await net(`${URL_}/storage/v1/object/${bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob }); } catch (e) { markDown(); }
        if (up && !up.ok) throw new Error((await up.json().catch(() => ({}))).message || 'تعذّر رفع الصورة');
        if (up) { const ins = await datac.from('diary_photos').insert(row); if (ins.error) { await datac.storage.from(bucket).remove([path]); throw ins.error; } return; }
      }
      if (!meta.full) throw new Error('لا يوجد اتصال بالإنترنت');
      seq++; apply('diary_photos', 'POST', null, row); blobs.set(path, URL.createObjectURL(blob));
      await enqueue({ blob, bucket, path, row });
    },
    async removeFiles(bucket, paths) {
      if (!paths.length) return;
      const op = { url: `${URL_}/storage/v1/object/${bucket}`, method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) };
      if (!qn && online()) { try { const r = await net(op.url, op); if (!r.ok) throw new Error('تعذّر حذف الصور'); return; } catch (e) { if (!(e instanceof TypeError)) throw e; markDown(); } }
      await enqueue(op);
    },
    localUrl: (path) => blobs.get(path) || null,
    status: () => ({ online: online(), pending: qn, failed, ready: !!meta.full, last: meta.full || 0 }),
    async rejected() { return idb ? rq(idb.transaction('bad').objectStore('bad').getAll()) : []; },
    async clearRejected() { const tx = idb.transaction('bad', 'readwrite'); tx.objectStore('bad').clear(); await fin(tx); failed = 0; emit('queue'); },
    async wipe() { const n = uid; uid = null; try { localStorage.removeItem('diary_user'); idb?.close(); idb = null; if (n) await rq(indexedDB.deleteDatabase(dbName(n))); } catch (e) { console.warn(e); } },
  };
}
