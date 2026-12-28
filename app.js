// دفتر الأيام — مشكاة
import { createOffline } from './offline.js';

const VERSION = 41; // رقم الإصدار الظاهر في الإعدادات: يُزاد مع كل نشر، ومعه رقم CACHE في sw.js

const SUPABASE_URL = 'https://uakmtakkctlkjvuityug.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qHWTZdtAJgTlYMmYuGq2mA_6nE8nX-J';
const OFF = createOffline(SUPABASE_URL, SUPABASE_KEY);
const sb = OFF.sb; // نفس واجهة Supabase، لكنها تعمل بدون إنترنت أيضًا (offline.js)

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayIso = () => iso(new Date());
const L = 'ar-EG-u-nu-latn';
const fmtWeekday = new Intl.DateTimeFormat(L, { weekday: 'long' });
const fmtDayMonth = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'long' });
const fmtMonthYear = new Intl.DateTimeFormat(L, { month: 'long', year: 'numeric' });
const fmtFull = new Intl.DateTimeFormat(L, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = new Intl.DateTimeFormat(L, { hour: 'numeric', minute: '2-digit' });
const HIJ = 'ar-SA-u-ca-islamic-umalqura-nu-latn';
const fmtHijri = new Intl.DateTimeFormat(HIJ, { day: 'numeric', month: 'long', year: 'numeric' });
const fmtHijriDM = new Intl.DateTimeFormat(HIJ, { day: 'numeric', month: 'long' });
/* التقويم الهجري: أم القرى، مع ضبط بداية الشهر يدويًا (يسري على الشهر وما بعده حتى ضبطٍ آخر) */
const HMONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const fmtHraw = new Intl.DateTimeFormat(HIJ, { day: 'numeric', month: 'numeric', year: 'numeric' });
const rawH = (d) => { const p = {}; for (const x of fmtHraw.formatToParts(d)) if (x.type !== 'literal') p[x.type] = +x.value; return p; };
let HADJ = []; // [[idx, shift]] مرتبة
function setHijriAdj(map) { HADJ = Object.entries(map || {}).map(([k, v]) => { const [y, m] = k.split('-').map(Number); return [y * 12 + m, +v]; }).sort((a, b) => a[0] - b[0]); HCACHE.clear(); }
const adjOf = (p) => { const i = p.year * 12 + p.month; let v = 0; for (const [k, s] of HADJ) { if (k <= i) v = s; else break; } return v; };
const HCACHE = new Map();
function hParts(d) {
  const key = iso(d); if (HCACHE.has(key)) return HCACHE.get(key);
  let res;
  if (!HADJ.length) res = rawH(d);
  else {
    const cands = new Set([0]); for (const k of [-3, 0, 3]) cands.add(adjOf(rawH(addDays(d, k))));
    let best = null;
    for (const sh of cands) { const p = rawH(addDays(d, -sh)); if (adjOf(p) === sh) { const v = (p.year * 12 + p.month) * 40 + p.day; if (!best || v > best.v) best = { ...p, v }; } }
    if (best) { delete best.v; res = best; } else { const p = { ...hParts(addDays(d, -1)) }; p.day += 1; res = p; }
  }
  HCACHE.set(key, res); return res;
}
const hijri = (d) => { const p = hParts(d); return `${p.day} ${HMONTHS[p.month - 1]} ${p.year} هـ`; };
function rawStart(y, m, near) { for (let k = -70; k <= 70; k++) { const x = addDays(near, k); const p = rawH(x); if (p.year === y && p.month === m && p.day === 1) return new Date(x.getFullYear(), x.getMonth(), x.getDate()); } return near; }
const timeLabel = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return fmtTime.format(d); };
const WD = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

// الألف في أول الكلمة بدون همزة (اختيار كل مستخدم من الإعدادات)
const nh = (t) => t == null || S.settings?.data?.no_hamza === false ? t : String(t).replace(/(^|[\s(«"/،,\-])(و?)[أإ]/g, '$1$2ا');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }
function must(res) { if (res.error) { console.error(res.error); throw new Error(res.error.message); } return res.data; }
const ICON = {
  search: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  pin: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  plus: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  bell: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>',
  menu: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  next: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>',
  prev: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
  google: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
};

const MISHKAT = `<a class="mishkat" href="https://mishkatapps.github.io/" target="_blank" rel="noopener"><img src="icons/mishkat-logo.png" alt="شعار مشكاة"><span class="mt"><span class="m1">من تطبيقات</span><span class="m2">مشكاة</span><span class="m3">برمجيات نافعة للهاتف والحاسب</span></span></a>`;


/* المجموعات اللونية */
const THEMES = [['olive', 'زيتوني', ['#0F5C5A', '#B8761F', '#F6F1E7']], ['mishkat', 'مشكاة', ['#13235A', '#A8821F', '#F4F1E8']], ['sky', 'أزرق', ['#17497F', '#B85F10', '#F1F5F9']], ['rose', 'عنّابي', ['#74283A', '#9C6E1C', '#F8F2EF']], ['dark', 'ليلي داكن', ['#111719', '#4CC3B8', '#F2B54E']], ['contrast', 'تباين عالٍ', ['#000000', '#FFFFFF', '#9A4A00']], ['paper', 'ورقي', ['#6A4A2B', '#A0621A', '#F5EBD7']], ['violet', 'بنفسجي', ['#4B3379', '#9A6A14', '#F5F2FA']]];
const curTheme = () => { try { return localStorage.getItem('diary_theme') || S.settings?.data?.theme || 'olive'; } catch (e) { return S.settings?.data?.theme || 'olive'; } };
function setTheme(t, save) {
  document.documentElement.setAttribute('data-theme', t);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--hero').trim() || '#0F5C5A';
  try { localStorage.setItem('diary_theme', t); } catch (e) {}
  if (save && S.user) { S.settings.data = { ...(S.settings.data || {}), theme: t }; sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data: S.settings.data }).then(() => {}); }
}
try { setTheme(localStorage.getItem('diary_theme') || 'olive'); } catch (e) {}
/* الشكل: الخط، وحجمه، وطريقة عرض السجلات (list: متقارب، rows: صف لكل يوم) */
const FONTS = [['almarai', 'المراعي', 'Almarai'], ['cairo', 'القاهرة', 'Cairo'], ['tajawal', 'تجوال', 'Tajawal'], ['plex', 'بلكس', 'IBM Plex Sans Arabic'], ['naskh', 'نسخ', 'Noto Naskh Arabic'], ['amiri', 'أميري', 'Amiri'], ['kufi', 'كوفي', 'Noto Kufi Arabic'], ['readex', 'ريدكس', 'Readex Pro']];
const SIZES = [['0.9', 'صغير'], ['1', 'عادي'], ['1.12', 'كبير'], ['1.25', 'كبير جدًا']];
const RECV = [['list', 'متقارب'], ['rows', 'صف لكل يوم']];
/* ثيمات جاهزة: [الاسم، الألوان، الخط، الحجم، عرض السجلات] */
const PRESETS = [['زيتوني عصري', 'olive', 'almarai', '1', 'list'], ['مشكاة', 'mishkat', 'cairo', '1', 'list'], ['سماوي مختصر', 'sky', 'almarai', '1', 'rows'], ['دفتر ورقي', 'paper', 'naskh', '1', 'list'], ['عنّابي كلاسيكي', 'rose', 'amiri', '1.12', 'list'], ['ليلي هادئ', 'dark', 'readex', '1', 'list'], ['بنفسجي كوفي', 'violet', 'kufi', '0.9', 'list'], ['تجوال خفيف', 'olive', 'tajawal', '1', 'rows'], ['واضح وكبير', 'contrast', 'plex', '1.25', 'list']];
const fontOf = (k) => (FONTS.find((f) => f[0] === k) || FONTS[0])[2];
let LOOK = { font: 'almarai', size: '1', rec: 'list' };
function setLook(l) {
  LOOK = { ...LOOK, ...l }; const r = document.documentElement.style;
  r.setProperty('--font', `'${fontOf(LOOK.font)}'`); r.setProperty('--fs', SIZES.some((x) => x[0] === LOOK.size) ? LOOK.size : '1');
  try { localStorage.setItem('diary_look', JSON.stringify(LOOK)); } catch (e) {}
}
try { setLook(JSON.parse(localStorage.getItem('diary_look') || '{}')); } catch (e) { setLook({}); }
async function saveLook(l, theme) {
  if (theme) setTheme(theme); setLook(l); render();
  S.settings.data = { ...(S.settings.data || {}), theme: curTheme(), look: LOOK };
  try { must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data: S.settings.data })); } catch (e) { toast('تعذر حفظ الشكل: ' + e.message); }
}

/* ---------------- state ---------------- */
const S = {
  user: null, view: 'today', day: todayIso(), month: null,
  cats: [], catMap: {}, people: [], places: [], settings: { default_place: null, data: {} },
  events: [], items: [], sugs: null, listKind: 'buy', listView: 'all', listVal: '',
};
const cat = (id) => S.catMap[id] || { id, name: id, color: '#5E6B70' };
const tint = (hex) => hex + '22';

/* ---------------- data ---------------- */
async function loadBase() {
  const [c, l, st, ev] = await Promise.all([
    sb.from('diary_categories').select('*').order('sort'),
    sb.from('diary_lists').select('*').order('sort'),
    sb.from('diary_settings').select('*').maybeSingle(),
    sb.from('diary_events').select('*').order('starts_at'),
  ]);
  const it = await sb.from('diary_items').select('*').order('created_at');
  S.itemsOff = !!it.error; if (!it.error) S.items = it.data || [];
  S.cats = must(c) || [];
  if (!S.cats.length) await seedDefaults();
  S.catMap = Object.fromEntries(S.cats.map((x) => [x.id, x]));
  const lists = must(l) || [];
  S.people = lists.filter((x) => x.kind === 'person').map((x) => x.name);
  S.places = lists.filter((x) => x.kind === 'place').map((x) => x.name);
  const stv = must(st); S.isNew = !stv; S.settings = stv || { default_place: null, data: { no_hamza: false } }; setHijriAdj(S.settings.data?.hijri_adj);
  S.events = must(ev) || [];
  const { data: dn } = await sb.from('diary_occ').select('event_id,occurrence_at').eq('done', true).gte('occurrence_at', new Date(Date.now() - 9 * 864e5).toISOString());
  S.doneOcc = new Set((dn || []).map((o) => o.event_id + '|' + new Date(o.occurrence_at).toISOString()));
}
async function seedDefaults() {
  const d = [['place', 'المكان والتنقل', '#0F5C5A'], ['family', 'العائلة والزيارات', '#6B4FA0'], ['work', 'العمل والجامعة', '#2F6FB0'], ['health', 'الصحة', '#B5483B'], ['worship', 'العبادات والمناسبات', '#3E7C3A'], ['money', 'المصروفات', '#B07A1F'], ['errands', 'المشاوير والأوراق', '#5E6B70'], ['note', 'ملاحظات أخرى', '#3B4649']];
  S.cats = must(await sb.from('diary_categories').insert(d.map(([id, name, color], i) => ({ id, name, color, sort: i + 1 }))).select());
}
async function dayEntries(day) {
  return must(await sb.from('diary_entries').select('*').eq('day', day).order('ord').order('at_time', { nullsFirst: true }).order('created_at')) || [];
}
async function loadSugs() {
  if (S.sugs) return S.sugs;
  const rows = must(await sb.from('diary_entries').select('text,category').order('day', { ascending: false }).limit(3000)) || [];
  const m = {};
  for (const r of rows) { (m[r.category] ||= {}); m[r.category][r.text] = (m[r.category][r.text] || 0) + 1; }
  S.sugs = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Object.entries(v).sort((a, b) => b[1] - a[1]).map((x) => x[0])]));
  return S.sugs;
}

/* ---------------- events & reminders ---------------- */
function sameHijriDay(d, base, yearly) { const a = hParts(d), b = hParts(base); return a.day === b.day && (!yearly || a.month === b.month); }
function occurrences(ev, from, to) {
  const base = new Date(ev.starts_at); const out = [];
  const withTime = (d) => { const x = new Date(d); x.setHours(base.getHours(), base.getMinutes(), 0, 0); return x; };
  if (ev.repeat === 'none') { if (base >= from && base <= to) out.push(base); return out; }
  if (ev.repeat === 'hijri_monthly' || ev.repeat === 'hijri_yearly') {
    for (let d = new Date(Math.max(from, base)); d <= to; d = addDays(d, 1)) {
      const x = withTime(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
      if (x >= base && x >= from && sameHijriDay(x, base, ev.repeat === 'hijri_yearly')) out.push(x);
    }
    return out;
  }
  let d = new Date(base); let guard = 0;
  const step = () => {
    if (ev.repeat === 'weekly') d = addDays(d, 7);
    else if (ev.repeat === 'every_n_days') d = addDays(d, Math.max(1, ev.repeat_every || 1));
    else if (ev.repeat === 'monthly') { d = new Date(base); guard2++; d.setMonth(base.getMonth() + guard2 * Math.max(1, ev.repeat_every || 1)); }
    else if (ev.repeat === 'yearly') { d = new Date(base); guard2++; d.setFullYear(base.getFullYear() + guard2); }
    else d = new Date(8.64e15);
  };
  let guard2 = 0;
  while (d <= to && guard++ < 2000) { if (d >= from) out.push(new Date(d)); step(); }
  return out;
}
function upcoming(days = 120, back = 3) {
  const now = new Date(); const from = addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), -back); const to = addDays(now, days);
  const list = [];
  for (const ev of S.events) {
    if (ev.done && ev.repeat === 'none') continue;
    for (const at of occurrences(ev, from, to)) {
      const past = at < now;
      if (past && ev.repeat !== 'none') continue; // تكرار: لا نعرض الماضي
      if (S.doneOcc?.has(ev.id + '|' + at.toISOString())) continue;
      list.push({ ev, at, past });
    }
  }
  return list.sort((a, b) => a.at - b.at);
}
function relLabel(at) {
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const d0 = new Date(at); d0.setHours(0, 0, 0, 0);
  const n = Math.round((d0 - t0) / 864e5);
  if (n === 0) return 'اليوم'; if (n === 1) return 'غدًا'; if (n === -1) return 'أمس';
  if (n < 0) return `منذ ${-n} أيام`; if (n === 2) return 'بعد يومين'; if (n <= 10) return `بعد ${n} أيام`; return `بعد ${n} يومًا`;
}
const REMIND = [[0, 'وقت الموعد'], [15, '15 دقيقة'], [60, 'ساعة'], [120, 'ساعتين'], [1440, 'يوم'], [4320, '3 أيام'], [10080, 'أسبوع']];
const REPEAT = [['none', 'مرة واحدة'], ['weekly', 'أسبوعيًا'], ['monthly', 'شهريًا'], ['yearly', 'سنويًا'], ['hijri_monthly', 'كل شهر هجري'], ['hijri_yearly', 'كل سنة هجرية'], ['every_n_days', 'كل عدد أيام']];
const KNOW = 'عُلِم';
const SCHEDULE_TXT = `قبلها بيوم: تنبيهان (10 ص و8 م) حتى «${KNOW}» · يوم الموعد: كل ساعتين حتى «${KNOW}» · بعد الموعد: كل ساعة حتى «تم»`;
const remindText = (ev) => { const rep = ev.repeat !== 'none' ? ' · ' + (ev.repeat === 'every_n_days' ? `كل ${ev.repeat_every} يوم` : ev.repeat === 'monthly' && ev.repeat_every > 1 ? `كل ${ev.repeat_every} أشهر` : REPEAT.find((x) => x[0] === ev.repeat)[1]) : ''; const am = (ev.alert_modes || ALERTS.map((a) => a[0])).map((m) => (ALERTS.find((a) => a[0] === m) || [m, m])[1]).join('، '); return `تذكير قبلها بيوم ويوم الموعد${am ? ` (${am})` : ''}` + rep; };
function durText(m) {
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60; const parts = [];
  if (d) parts.push(d === 1 ? 'يوم' : d === 2 ? 'يومين' : d > 10 ? `${d} يومًا` : `${d} أيام`);
  if (h) parts.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h > 10 ? `${h} ساعة` : `${h} ساعات`);
  if (mi) parts.push(mi === 30 && h ? 'نصف' : `${mi} دقيقة`);
  return parts.join(' و') || 'وقت الموعد';
}
const ALERTS = [['sound', 'جرس'], ['vibrate', 'اهتزاز'], ['text', 'تنبيه مكتوب']];

function dueReminders() {
  const now = new Date(); const out = [];
  for (const o of upcoming(8, 0)) {
    if (o.past) continue;
    for (const m of o.ev.remind_minutes || []) {
      const fire = new Date(o.at - m * 60000);
      if (fire <= now) { out.push({ ...o, key: `${o.ev.id}|${o.at.toISOString()}|${m}`, m }); }
    }
  }
  return out;
}
let seen = new Set(JSON.parse(localStorage.getItem('diary_seen') || '[]'));
async function checkReminders() {
  if (!S.user) return;
  const due = dueReminders().filter((x) => !seen.has(x.key));
  for (const d of due) {
    seen.add(d.key);
    const body = `${fmtFull.format(d.at)}${d.ev.all_day ? '' : ' — ' + fmtTime.format(d.at)}`;
    try {
      if ((await pushStatus().catch(() => 'off')) === 'on') { toast('تذكير: ' + d.ev.title + ' — ' + relLabel(d.at)); } // الخادم يرسل الإشعار
      else if ('Notification' in window && Notification.permission === 'granted') {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) reg.showNotification('تذكير: ' + d.ev.title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.key, dir: 'rtl', lang: 'ar' });
        else new Notification('تذكير: ' + d.ev.title, { body });
      } else toast('تذكير: ' + d.ev.title + ' — ' + relLabel(d.at));
      localAlert(d.ev.alert_modes);
    } catch (e) { toast('تذكير: ' + d.ev.title); }
  }
  try { localStorage.setItem('diary_seen', JSON.stringify([...seen].slice(-500))); } catch (e) {}
}
function gcalLink(ev, at) {
  const s = at || new Date(ev.starts_at);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dates = ev.all_day ? `${iso(s).replace(/-/g, '')}/${iso(addDays(s, 1)).replace(/-/g, '')}` : `${f(s)}/${f(new Date(+s + 3600000))}`;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates, details: (ev.note || '') + '\nمن دفتر الأيام', location: ev.place || '' });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}


/* تنبيه داخل التطبيق: جرس (صوت) واهتزاز */
function chime() {
  try {
    const C = new (window.AudioContext || window.webkitAudioContext)(); const t = C.currentTime;
    [[880, 0], [1318.5, 0.18], [1760, 0.36]].forEach(([f, dt]) => { const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.35, t + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.2); o.connect(g).connect(C.destination); o.start(t + dt); o.stop(t + dt + 1.3); });
  } catch (e) {}
}
function localAlert(modes) {
  modes = modes?.length ? modes : ['sound', 'vibrate', 'text'];
  if (modes.includes('sound')) chime();
  if (modes.includes('vibrate') && navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 600]);
}
const VAPID_PUBLIC = 'BNWo_uxKqEqlYewL3lNt-YccoqFX7U8LXdGgOufKAfrWULd6YhJkX6wXtOc7iPa4j251loR5HGkGdrFcI-nxteA';
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
/* التنبيهات والتطبيق مغلق تصل من الخادم، فلازم يكون اشتراك هذا الجهاز محفوظًا عنده.
   «مفعّلة» = الجهاز مشترك والخادم عنده الاشتراك؛ غير كده التطبيق ينبّه بنفسه وهو مفتوح. */
let pushCache = { st: null, t: 0 };
async function pushStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  if (pushCache.st && Date.now() - pushCache.t < 5 * 60000) return pushCache.st;
  const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
  let st = 'off';
  if (sub) { const { data, error } = await sb.from('diary_push_subs').select('id').eq('endpoint', sub.endpoint).maybeSingle(); st = error ? 'on' : data ? 'on' : 'off'; }
  pushCache = { st, t: Date.now() }; return st;
}
async function savePushSub(sub) {
  const j = sub.toJSON();
  must(await sb.from('diary_push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' }));
  pushCache = { st: 'on', t: Date.now() };
}
/* عند كل فتح: لو الإشعارات مسموحة، نتأكد إن الجهاز مشترك وإن الخادم عنده الاشتراك (يرجّعه لو اتمسح أو اتغيّر) */
async function syncPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  pushCache = { st: null, t: 0 };
  if ((await pushStatus()) !== 'on') await savePushSub(sub);
}
async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast('هذا المتصفح لا يدعم التنبيهات. جرّب Chrome على الهاتف.'); return false; }
  const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('لم يُسمح بالإشعارات'); return false; }
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  await savePushSub(sub);
  return true;
}
async function testPush() {
  localAlert();
  const { data, error } = await sb.functions.invoke('diary-push', { body: { test: true } });
  if (error) toast('تعذّر إرسال التجربة: ' + error.message); else toast(data?.sent ? 'أُرسل تنبيه تجريبي — سيظهر خلال ثوانٍ' : 'فعّل التنبيهات على هذا الجهاز أولًا');
}

/* ---------------- rendering ---------------- */
const app = () => $('#app');
const NAVI = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><circle cx="12" cy="15" r="1.8" fill="currentColor"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M8 14h2M12 14h2M16 14h0M8 18h2M12 18h2"/></svg>',
  upcoming: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/></svg>',
  lists: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6l1.8 1.8L8.5 4.6M3.5 13l1.8 1.8 3.2-3.2M12 6.5h9M12 13.5h9M12 20h9M4 20h3"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.5"/><circle cx="10" cy="17" r="2.5"/></svg>',
};
/* كل الأوامر أسفل الشاشة: شريط أوامر خاص بكل شاشة، وتحته شريط التنقل */
const navOf = (v) => v === 'photos' ? 'settings' : v;
function shell(inner, { actions = [] } = {}) {
  const tabs = [['today', 'اليوم'], ['calendar', 'التقويم'], ['upcoming', 'مواعيدي'], ['lists', 'احتياجاتي'], ['search', 'السجلات'], ['settings', 'الإعدادات']];
  app().classList.toggle('nobar', !actions.length);
  app().innerHTML = `<div class="netbar" id="netbar" role="status" hidden></div>${inner}
    ${actions.length ? `<div class="actionbar">${actions.map(([id, label, cls]) => `<button id="${id}" class="${cls || ''}">${label}</button>`).join('')}</div>` : ''}
    <nav class="nav" aria-label="التنقل">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${navOf(S.view) === k ? 'on' : ''}" ${navOf(S.view) === k ? 'aria-current="page"' : ''}>${NAVI[k]}${n}</button>`).join('')}</nav>`;
  app().querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => go(b.dataset.tab, b.dataset.tab === 'today' ? { day: todayIso() } : {}));
  paintNet();
  const f = $('#fab'); if (f) f.onclick = () => (S.view === 'upcoming' || S.view === 'calendar' ? openEvent() : openAdd());
}
function go(view, opts = {}) { S.view = view; Object.assign(S, opts); render(); window.scrollTo(0, 0); if (!isHome()) ensureEntry(); }
/* زر الرجوع في الهاتف: يغلق النافذة المفتوحة، أو يرجع من الشاشة الفرعية، أو إلى «اليوم» */
const isHome = () => S.view === 'today' && S.day === todayIso();
const overlayOpen = () => document.querySelector('.phview, .phlimit') || $('#sheet-root')?.firstElementChild;
let skipPop = false;
function ensureEntry() { if (!history.state?.daftar) history.pushState({ daftar: 1 }, ''); }
function dropEntry() { if (history.state?.daftar && isHome() && !overlayOpen()) { skipPop = true; history.back(); } }
window.addEventListener('popstate', () => {
  if (skipPop) { skipPop = false; if (overlayOpen() || !isHome()) ensureEntry(); return; }
  const ph = document.querySelector('.phlimit') || document.querySelector('.phview');
  if (ph) { ph.remove(); if (!isHome() || overlayOpen()) ensureEntry(); return; }
  const sr = $('#sheet-root'); if (sr?.firstElementChild) { sr.innerHTML = ''; if (!isHome()) ensureEntry(); return; }
  if (S.view === 'photos') return go('settings');
  if (!isHome()) go('today', { day: todayIso() });
});
async function render() {
  try {
    if (S.view === 'today') await renderToday();
    else if (S.view === 'calendar') await renderCalendar();
    else if (S.view === 'upcoming') renderUpcoming();
    else if (S.view === 'lists') await renderLists();
    else if (S.view === 'search') await renderSearch();
    else if (S.view === 'settings') renderSettings();
    else if (S.view === 'photos') await renderPhotos();
  } catch (e) { toast('تعذر التحميل: ' + e.message); }
}

/* ---- Today ---- */
async function renderToday() {
  const d = fromIso(S.day); const isToday = S.day === todayIso();
  let entries = await dayEntries(S.day);
  if (isToday && S.settings.default_place && !entries.some((e) => e.category === 'place')) {
    const auto = must(await sb.from('diary_entries').insert({ day: S.day, category: 'place', text: S.settings.default_place, ord: 0, source: 'auto' }).select());
    entries = [...auto, ...entries];
  }
  await loadPhotoCounts(entries.map((e) => e.id));
  const places = entries.filter((e) => e.category === 'place'); const place = places[0]; S._place = place; S._places = places;
  const soon = isToday ? upcoming(7, 1).slice(0, 3) : [];
  if (isToday) S.herePlaces = places.map((p) => p.text);
  const here = isToday ? openItems().filter(isHere) : []; const near = isToday ? openItems().filter((x) => !isHere(x) && isNear(x)) : [];
  ROWS = []; const d0 = fromIso(S.day), d1 = addDays(d0, 1); const dayEv = [];
  for (const ev of S.events) { if (ev.done && ev.repeat === 'none') continue; for (const at of occurrences(ev, d0, new Date(+d1 - 1))) if (!S.doneOcc?.has(ev.id + '|' + at.toISOString())) dayEv.push({ ev, at, past: at < new Date() }); }
  dayEv.sort((a, b) => a.at - b.at);
  shell(`
    <header class="hero">
      <span class="hero-brand">دفتر الأيام${isToday ? '' : ' — ' + (S.day > todayIso() ? 'يوم قادم' : 'يوم سابق')}</span>
      <h1>${fmtWeekday.format(d)} ${fmtDayMonth.format(d)}</h1>
      <div class="hero-sub">${hijri(d)} · ${d.getFullYear()} م</div>
      <button class="place-chip" id="place">${ICON.pin}<span>${isToday ? 'أنا اليوم في' : 'المكان'}: <b>${esc([...new Set(places.map((p) => p.text))].join('، ') || 'لم يُسجَّل')}</b></span><span class="pill">تغيير</span></button>
    </header>
    <main class="main">
      <h2 class="section-title">أحداث ${isToday ? 'اليوم' : 'هذا اليوم'}</h2>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${entries.filter((e) => e.category !== 'place').length ? entries.filter((e) => e.category !== 'place').map((e) => entryRow(e)).join('') : '<div class="empty">لا شيء مسجّل بعد. اضغط «+ إضافة».</div>'}
      </div>
      ${dayEv.length ? `<h2 class="section-title">مواعيد ${isToday ? 'اليوم' : 'هذا اليوم'}</h2><div class="evls">${dayEv.map((o, i) => evRow(o, i)).join('')}</div>` : ''}
      ${soon.length ? `<div class="banner">${ICON.bell}<div class="lines">${soon.map((o) => `<span><b>${relLabel(o.at)}:</b> ${esc(o.ev.title)} (${whenText(o)})</span>`).join('')}</div></div>` : ''}
      ${here.length ? hereCard('وأنت هنا الآن', here, 'here') : ''}${near.length ? hereCard('اقترب وقتها', near, 'near') : ''}
    </main>`, { actions: [['dprev', 'السابق'], ...(isToday ? [] : [['gotoday', 'اليوم']]), ['dnext', 'التالي'], ['fab', S.day > todayIso() ? '+ موعد' : '+ إضافة', 'primary']] });
  $('#dprev').onclick = () => go('today', { day: iso(addDays(d, -1)) });
  $('#dnext').onclick = () => go('today', { day: iso(addDays(d, 1)) });
  const gt = $('#gotoday'); if (gt) gt.onclick = () => go('today', { day: todayIso() });
  $('#place').onclick = () => openPlace();
  app().querySelectorAll('[data-q]').forEach((b) => b.onclick = () => b.dataset.q === 'place' ? openPlace(place) : openEntry({ day: S.day, category: b.dataset.q }));
  app().querySelectorAll('[data-entry]').forEach((b) => b.onclick = () => openEntry(entries.find((e) => e.id === b.dataset.entry)));
  bindItems();
  app().querySelectorAll('[data-golist]').forEach((b) => b.onclick = () => go('lists', { listKind: 'all', listView: b.dataset.golist === 'here' ? 'in' : 'before', listVal: '*' }));
  bindRows();
}
function entryRow(e, tokens) {
  const extra = [e.at_time ? timeLabel(e.at_time) : '', e.amount != null ? `${+e.amount} جنيه` : ''].filter(Boolean).join('، ');
  const ph = S.photoCount?.[e.id] ? ` <span class="x2" aria-label="${S.photoCount[e.id]} صور">📷${S.photoCount[e.id] > 1 ? S.photoCount[e.id] : ''}</span>` : '';
  return `<button class="entry one" data-entry="${e.id}" aria-label="${esc(e.text)}"><span class="bar"></span><span class="t">${tokens ? hl(e.text, tokens) : esc(e.text)}${extra ? ` <span class="x2">(${esc(extra)})</span>` : ''}${ph}${tokens && e.note && matches(sn(e.note), tokens, true) ? `<span class="s">${hl(e.note, tokens)}</span>` : ''}</span></button>`;
}

/* ---- Calendar ---- */
async function renderCalendar() {
  const now = new Date(); const m = S.month || iso(new Date(now.getFullYear(), now.getMonth(), 1));
  const first = fromIso(m); const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const rows = must(await sb.from('diary_entries').select('day,category').gte('day', iso(first)).lte('day', iso(last)).limit(5000)) || [];
  const byDay = {}; for (const r of rows) (byDay[r.day] ||= new Set()).add(r.category);
  const evDays = new Set(); for (const ev of S.events) for (const at of occurrences(ev, first, addDays(last, 1))) if (!(ev.done && ev.repeat === 'none')) evDays.add(iso(at));
  const cells = []; for (let i = 0; i < first.getDay(); i++) cells.push('<span class="cell blank"></span>');
  for (let n = 1; n <= last.getDate(); n++) {
    const d = new Date(first.getFullYear(), first.getMonth(), n); const k = iso(d); const hp = hParts(d);
    const hl = hp.day === 1 ? HMONTHS[hp.month - 1] : hp.day;
    const dots = [...(byDay[k] || [])].some((c) => c !== 'place') ? `<span style="background:${k === todayIso() ? 'var(--on-primary)' : 'var(--primary)'}"></span>` : '';
    cells.push(`<button class="cell ${k === todayIso() ? 'today' : ''} ${evDays.has(k) ? 'event' : ''}" data-day="${k}" aria-label="${fmtFull.format(d)}"><span class="g">${n}</span><span class="h">${hl}</span><span class="dots">${dots}</span></button>`);
  }
  const h1 = hParts(first), h2 = hParts(last);
  const hm = { format: (x) => HMONTHS[hParts(x).month - 1] };
  shell(`
    <main class="main">
      <div class="cal-title"><h1>${fmtMonthYear.format(first)}</h1><span class="hint hj">${hm.format(first)}${h1.month !== h2.month ? ' – ' + hm.format(last) : ''} ${h2.year} هـ</span><button class="linkbtn" id="hadj" style="font-size:calc(15px*var(--fs));margin-top:4px">ضبط بداية الشهر الهجري</button></div>
      <div class="wk">${WD.map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal">${cells.join('')}</div>
      <p class="hint">النقطة = أحداث مسجّلة في اليوم، والإطار المنقّط = موعد. اضغط على أي يوم لفتحه.</p>
    </main>`, { actions: [['mprev', 'السابق'], ['thism', 'هذا الشهر'], ['mnext', 'التالي'], ['fab', '+ موعد', 'primary']] });
  $('#mprev').onclick = () => go('calendar', { month: iso(new Date(first.getFullYear(), first.getMonth() - 1, 1)) });
  $('#mnext').onclick = () => go('calendar', { month: iso(new Date(first.getFullYear(), first.getMonth() + 1, 1)) });
  $('#thism').onclick = () => go('calendar', { month: null });
  $('#hadj').onclick = () => openHijriAdj(h2.month === h1.month ? h1 : h2, last);
  app().querySelectorAll('[data-day]').forEach((b) => b.onclick = () => go('today', { day: b.dataset.day }));
}

/* ---- Upcoming ---- */
function renderUpcoming() {
  ROWS = [];
  const list = upcoming(400, 7);
  const groups = [];
  for (const o of list) { const g = o.past ? 'فات موعدها — اضغط الجرس لتسجيل «تم»' : dayHead(o.at); let grp = groups.find((x) => x.g === g); if (!grp) groups.push(grp = { g, items: [] }); grp.items.push(o); }
  shell(`
    <div class="page-head"><h1>مواعيدي</h1></div>
    <main class="main">
      ${groups.length ? groups.slice(0, 60).map((g) => `<div class="group-title">${esc(g.g)}</div><div class="evls">${g.items.map((o, i) => evRow(o, i)).join('')}</div>`).join('') : '<div class="empty">لا مواعيد قادمة. أضف موعدًا وسيذكّرك التطبيق قبله.</div>'}
    </main>`, { actions: [['addev', '+ موعد جديد', 'primary']] });
  $('#addev').onclick = () => openEvent();
  bindRows();
}
/* سطر واحد لكل تذكير: العنوان (الوقت) + جرس يفتح التفاصيل. ألوان مختلفة للتذكيرات في نفس اليوم */
const ROWC = ['#0F7A6E', '#7A4FB5', '#B5611A', '#2F6FB0', '#A8355A', '#3E7C3A', '#6B5A12'];
const ampm = (d) => { const h = d.getHours(), m = d.getMinutes(); return `${(h % 12) || 12}:${pad(m)} ${h < 12 ? 'صباحًا' : 'مساءً'}`; };
const whenText = (o) => o.ev.all_day ? 'طوال اليوم' : ampm(o.at);
const BELL = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>';
let ROWS = [];
function evRow(o, idx = 0) {
  const k = ROWS.push(o) - 1; const col = ROWC[idx % ROWC.length];
  return `<div class="evl${o.past ? ' late' : ''}" style="--c:${col}"><span class="stripe"></span>
    <button class="evl-t" data-od="${k}"><b>${esc(o.ev.title)}</b> <span>(${whenText(o)})</span></button>
    <button class="bell" data-od="${k}" aria-label="تفاصيل تذكير ${esc(o.ev.title)}">${BELL}</button></div>`;
}
function dayHead(d) { const t = relLabel(d); return `${fmtWeekday.format(d)} ${fmtDayMonth.format(d)}${['اليوم', 'غدًا', 'أمس'].includes(t) ? ' — ' + t : ''}`; }
function bindRows(root = app()) {
  root.querySelectorAll('[data-od]').forEach((b) => b.onclick = () => openOcc(ROWS[+b.dataset.od]));
}
function openOcc(o) {
  const ev = o.ev;
  const rep = ev.repeat === 'none' ? 'مرة واحدة' : ev.repeat === 'every_n_days' ? `كل ${ev.repeat_every} يوم` : ev.repeat === 'monthly' && ev.repeat_every > 1 ? `كل ${ev.repeat_every} أشهر` : (REPEAT.find((x) => x[0] === ev.repeat) || [, ''])[1];
  const row = (k, v) => v ? `<div style="display:flex;gap:10px;font-size:calc(17px*var(--fs))"><span style="min-width:92px;font-weight:700;color:var(--muted)">${k}</span><span style="font-weight:600">${esc(v)}</span></div>` : '';
  sheet(`<h2>${BELL} ${esc(ev.title)}</h2>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      ${row('الموعد', `${fmtFull.format(o.at)} — ${whenText(o)}`)}
      ${row('بالهجري', hijri(o.at))}
      ${row('متى', relLabel(o.at))}
      ${row('المكان', ev.place)}
      ${row('التكرار', rep)}
      ${row('التذكير', remindText(ev).replace(/ · .*$/, ''))}
      ${row('ملاحظة', ev.note)}
    </div>
    <div class="sheet-actions">
      ${o.past ? '' : `<button class="btn" id="oknow" style="width:100%">${KNOW}</button>`}
      <div class="btns"><button class="btn ${o.past ? '' : 'sec'}" id="odone">تم ✓</button><button class="btn sec" id="olog">تم وسجّله في يومياتي</button></div>
      <div class="btns"><button class="btn sec" id="oedit">تعديل الموعد</button><a class="btn sec" style="display:flex;align-items:center;justify-content:center;text-decoration:none" target="_blank" rel="noopener" href="${gcalLink(ev, o.at)}">إلى تقويم Google</a></div>
      <button class="btn sec" id="oclose">إغلاق</button>
    </div>`, (close) => {
    $('#oclose').onclick = close;
    $('#oedit').onclick = () => { close(); openEvent(ev); };
    const done = async (log) => { await markOcc(o, log); close(); };
    $('#odone').onclick = () => done(false);
    const kn = $('#oknow'); if (kn) kn.onclick = async () => { must(await sb.from('diary_occ').upsert({ event_id: ev.id, occurrence_at: o.at.toISOString(), known: true, known_eve: true }, { onConflict: 'event_id,occurrence_at' })); close(); toast(KNOW + ' ✓ — سيعود التنبيه عند حلول الموعد'); };
    $('#olog').onclick = () => done(true);
  });
}
async function markOcc(o, log) {
  const ev = o.ev, atIso = o.at.toISOString();
  must(await sb.from('diary_occ').upsert({ event_id: ev.id, occurrence_at: atIso, done: true, done_at: new Date().toISOString() }, { onConflict: 'event_id,occurrence_at' }));
  if (ev.repeat === 'none') { must(await sb.from('diary_events').update({ done: true }).eq('id', ev.id)); ev.done = true; }
  (S.doneOcc ||= new Set()).add(ev.id + '|' + atIso);
  if (log) must(await sb.from('diary_entries').insert({ day: iso(o.at), at_time: ev.all_day ? null : `${pad(o.at.getHours())}:${pad(o.at.getMinutes())}`, category: ev.category, text: ev.title, people: ev.people || [], note: ev.note, event_id: ev.id }));
  toast(log ? 'تم وسُجِّل في يومياتك' : 'تم ✓'); render();
}
async function markDone(ev, log) {
  if (log) {
    const at = new Date(ev.starts_at);
    must(await sb.from('diary_entries').insert({ day: iso(at), at_time: ev.all_day ? null : `${pad(at.getHours())}:${pad(at.getMinutes())}`, category: ev.category, text: ev.title, people: ev.people || [], note: ev.note, event_id: ev.id }));
  }
  must(await sb.from('diary_events').update({ done: true }).eq('id', ev.id));
  await sb.from('diary_occ').update({ done: true, done_at: new Date().toISOString() }).eq('event_id', ev.id).eq('done', false);
  ev.done = true; toast(log ? 'سُجِّل في يومياتك' : 'تم الإخفاء'); render();
}

/* ---- السجلات: كل الأيام من الأحدث إلى الأقدم، مع البحث و«في مثل هذا اليوم» ---- */
const REC_PAGE = 400;
const MNAMES = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(L, { month: 'long' }).format(new Date(2026, i, 1)));
/* يوم واحد في السجلات: «متقارب» (اليوم ثم أحداثه) أو «صف لكل يوم». full: التاريخ كاملًا في نتائج البحث */
function dayRow(day, list, { full, tokens } = {}) {
  const d = fromIso(day); const pl = [...new Set(list.filter((r) => r.category === 'place').map((r) => r.text))].join('، '); const ev = list.filter((r) => r.category !== 'place');
  if (LOOK.rec === 'rows' && !full) return `<button type="button" class="dr1 ${ev.length ? '' : 'q'}" data-goday="${day}" aria-label="${esc(fmtFull.format(d) + (pl ? '، ' + pl : '') + (ev.length ? '، ' + ev.map((e) => e.text).join('، ') : ''))}"><span class="n">${d.getDate()}</span><span class="w">${fmtWeekday.format(d)}</span><span class="t">${ev.map((e) => esc(e.text) + (S.photoCount?.[e.id] ? ' 📷' : '')).join('<i> • </i>')}</span><span class="plc">${esc(pl)}</span></button>`;
  const line = (e) => { const x = [e.at_time ? timeLabel(e.at_time) : '', e.amount != null ? `${+e.amount} جنيه` : ''].filter(Boolean).join('، '); return `<button type="button" class="ea" data-entry="${e.id}">${tokens ? hl(e.text, tokens) : esc(e.text)}${x ? ` <span class="x2">(${esc(x)})</span>` : ''}${S.photoCount?.[e.id] ? ' <span class="x2">📷</span>' : ''}${tokens && e.note && matches(sn(e.note), tokens, true) ? `<span class="s">${hl(e.note, tokens)}</span>` : ''}</button>`; };
  return `<div class="da"><button type="button" class="dh" data-goday="${day}">${full ? fmtFull.format(d) : `${fmtWeekday.format(d)} ${d.getDate()}`}${pl ? ` <span class="plc">${tokens ? hl(pl, tokens) : esc(pl)}</span>` : ''}</button>${ev.map(line).join('')}</div>`;
}
async function renderSearch() {
  const md = S.day.slice(5); const d = fromIso(S.day);
  const [mem, stats] = await Promise.all([sb.rpc('diary_on_this_day', { md }), sb.rpc('diary_stats')]);
  const memories = (must(mem) || []).filter((e) => e.day !== S.day);
  const st = must(stats) || [];
  const byYear = {}; for (const r of memories) (byYear[r.day.slice(0, 4)] ||= []).push(r.text);
  let entries = 0; for (const r of st) if (r.category !== 'place') entries += +r.entries;
  const fd = must(await sb.from('diary_entries').select('day').order('day').limit(1))?.[0]?.day; const years = fd ? (new Date().getFullYear() - +fd.slice(0, 4) + 1) : 0;
  const word = S.statWord || (S.isOld ? 'القاهرة' : S.settings.default_place || S.places[0] || '');
  const from = S.recFrom || ''; // شهر البداية من قائمتي الشهر والسنة
  const nowY = new Date().getFullYear(), firstY = fd ? +fd.slice(0, 4) : nowY; const selY = from ? +from.slice(0, 4) : nowY, selM = from ? +from.slice(5, 7) : new Date().getMonth() + 1;
  shell(`
    <div class="page-head tight"><h1>السجلات</h1><form class="search" id="sf" role="search"><input class="input" id="q" type="search" placeholder="ابحث في كل الدفتر…" aria-label="ابحث في كل الدفتر" value="${esc(S.q || '')}" enterkeyhint="search">${ICON.search}<button type="submit" class="sbtn">بحث</button></form></div>
    <main class="main">
      <div id="results"></div>
      <div id="recwrap" class="recwrap">
        <div class="duo">
        <details class="memory" id="membox" ${S.memOpen ? 'open' : ''}><summary><h2 class="section-title" style="color:var(--hero-ink);flex:1">في مثل هذا اليوم${S.day === todayIso() ? '' : ' · ' + fmtDayMonth.format(d)}${Object.keys(byYear).length ? ` <span class="memn">(${Object.keys(byYear).length} ${Object.keys(byYear).length === 1 ? 'سنة' : Object.keys(byYear).length === 2 ? 'سنتين' : Object.keys(byYear).length <= 10 ? 'سنوات' : 'سنة'})</span>` : ''}</h2><span class="chev" aria-hidden="true">▾</span></summary>
          ${Object.keys(byYear).length ? Object.entries(byYear).sort((a, b) => b[0] - a[0]).map(([y, t]) => `<div class="m"><span>${y}</span><span>${esc(t.join('، '))}</span></div>`).join('') : '<div class="m">لا يوجد تسجيل في نفس اليوم من سنوات سابقة.</div>'}
        </details>
        <details class="card" id="statsbox" ${S.statsOpen ? 'open' : ''}><summary class="section-title" style="cursor:pointer">📊 إحصائيات</summary>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <div class="stat3">
              <div class="stat"><b style="color:var(--primary)">${entries}</b><span>حدثًا مسجّلًا</span></div>
              <div class="stat"><b style="color:var(--primary)">${S.events.length}</b><span>موعدًا</span></div>
              <div class="stat"><b style="color:var(--primary)">${years}</b><span>سنة من اليوميات</span></div>
            </div>
            <div style="display:flex;gap:8px;align-items:center"><h3 class="section-title" style="flex:1">عدد الأيام التي ذُكرت فيها:</h3><input class="input" id="sw" value="${esc(word)}" style="width:130px;height:40px" aria-label="الكلمة"></div>
            <div class="bars" id="bars"><div class="hint">جارٍ الحساب…</div></div>
          </div>
        </details>
        </div>
        <div class="msel"><label for="lmm">الشهر<select class="input" id="lmm">${MNAMES.map((n, i) => `<option value="${i + 1}" ${i + 1 === selM ? 'selected' : ''} ${selY === nowY && i > new Date().getMonth() ? 'disabled' : ''}>${n}</option>`).join('')}</select></label><label for="lmy">السنة<select class="input" id="lmy">${Array.from({ length: nowY - firstY + 1 }, (_, i) => nowY - i).map((y) => `<option ${y === selY ? 'selected' : ''}>${y}</option>`).join('')}</select></label><button type="button" class="btn sec" id="lmnew" ${from ? '' : 'disabled'}>الأحدث</button></div>
        <div id="records"><div class="hint">جارٍ تحميل السجلات…</div></div>
        <button class="btn sec" id="recmore" style="width:100%" hidden>عرض الأقدم</button>
      </div>
    </main>`);

  /* السجلات: تُحمَّل على دفعات، والدفعة التالية تُحمَّل تلقائيًا عند الوصول لآخر القائمة */
  const rec = { rows: [], done: false, loading: false };
  const box = $('#records'), more = $('#recmore');
  const upto = from ? iso(new Date(+from.slice(0, 4), +from.slice(5, 7), 0)) : null;
  const drawRecords = () => {
    if (!rec.rows.length) { box.innerHTML = '<div class="empty">لا يوجد تسجيل بعد.</div>'; return; }
    const by = {}; for (const r of rec.rows) (by[r.day] ||= []).push(r);
    let html = '', month = '';
    for (const [day, list] of Object.entries(by)) {
      if (day.slice(0, 7) !== month) { if (month) html += '</div>'; month = day.slice(0, 7); html += `<h2 class="mh">${fmtMonthYear.format(fromIso(month + '-01'))}</h2><div class="dls">`; }
      html += dayRow(day, list);
    }
    html += '</div>'; if (from && Object.keys(by)[0].slice(0, 7) !== from) html = `<div class="hint">لا تسجيل في ${MNAMES[selM - 1]} ${selY}. هذا أقرب ما قبله:</div>` + html;
    box.innerHTML = html;
    box.querySelectorAll('[data-goday]').forEach((b) => b.onclick = () => go('today', { day: b.dataset.goday }));
    box.querySelectorAll('[data-entry]').forEach((b) => b.onclick = () => openEntry(rec.rows.find((e) => e.id === b.dataset.entry)));
  };
  const loadMore = async () => {
    if (rec.loading || rec.done) return; rec.loading = true; more.disabled = true;
    try {
      let qy = sb.from('diary_entries').select('*').order('day', { ascending: false }).order('ord').order('id').range(rec.rows.length, rec.rows.length + REC_PAGE - 1);
      if (upto) qy = qy.lte('day', upto);
      const rows = must(await qy) || [];
      if (!document.body.contains(box)) return; // المستخدم انتقل لشاشة أخرى
      await loadPhotoCounts(rows.map((r) => r.id));
      rec.rows.push(...rows); if (rows.length < REC_PAGE) rec.done = true;
      drawRecords();
    } catch (e) { toast('تعذر تحميل السجلات: ' + e.message); }
    finally { rec.loading = false; more.disabled = false; more.hidden = rec.done; }
  };
  more.onclick = loadMore;
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (!document.body.contains(more)) return io.disconnect(); if (es.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '600px' });
    io.observe(more);
  }
  loadMore();
  const jump = () => { let m = +$('#lmm').value; const y = +$('#lmy').value; if (y === nowY) m = Math.min(m, new Date().getMonth() + 1); go('search', { recFrom: `${y}-${pad(m)}` }); };
  $('#lmm').onchange = jump; $('#lmy').onchange = jump; $('#lmnew').onclick = () => go('search', { recFrom: '' });

  /* البحث: يُظهر النتائج مكان السجلات، ومسح الكلمة يرجّع السجلات */
  const doSearch = async () => {
    const q = $('#q').value.trim(); S.q = q; const tok = (doSearch.t = (doSearch.t || 0) + 1); const res = $('#results');
    $('#recwrap').hidden = !!q;
    if (!q) { res.innerHTML = ''; return; }
    res.innerHTML = '<div class="hint">جارٍ البحث…</div>';
    let out; try { out = await searchAll(q); } catch (e) { res.innerHTML = `<div class="empty">تعذر البحث: ${esc(e.message)}</div>`; return; }
    if (tok !== doSearch.t) return;
    const { rows, evs, its, years: ys } = out; const kind = S.qKind || 'all';
    const all = { all: rows.length + evs.length + its.length, entries: rows.filter((r) => r.category !== 'place').length, places: rows.filter((r) => r.category === 'place').length, events: evs.length, items: its.length };
    const show = kind === 'entries' ? rows.filter((r) => r.category !== 'place') : kind === 'places' ? rows.filter((r) => r.category === 'place') : kind === 'all' ? rows : [];
    const lim = S.qLim || 200; const part = show.slice(0, lim); await loadPhotoCounts(part.map((r) => r.id));
    if (tok !== doSearch.t) return;
    const opt = (v, cur) => ys.map((y) => `<option ${String(y) === String(cur) ? 'selected' : ''}>${y}</option>`).join('');
    let html = `<div class="chips">${[['all', 'الكل'], ['entries', 'اليوميات'], ['places', 'الأماكن'], ['events', 'المواعيد'], ['items', 'احتياجاتي']].map(([k, n]) => `<button type="button" class="chip ${kind === k ? 'on' : ''}" data-qk="${k}">${n} (${all[k]})</button>`).join('')}</div>
      <div class="qrange"><label for="qf">من سنة</label><select class="input" id="qf"><option value="">البداية</option>${opt('f', S.qFrom)}</select><label for="qt">إلى</label><select class="input" id="qt"><option value="">الآن</option>${opt('t', S.qTo)}</select></div>`;
    if (!all[kind]) html += '<div class="empty">لا نتائج. جرّب كلمة أقصر أو وسّع الفترة.</div>';
    ROWS = [];
    if ((kind === 'all' || kind === 'items') && its.length) html += `<h2 class="section-title">في احتياجاتي</h2>${its.map((x) => itemRow(x)).join('')}`;
    if ((kind === 'all' || kind === 'events') && evs.length) html += `<h2 class="section-title">في المواعيد</h2><div class="evls">${evs.map((ev, i) => { const at = nextAt(ev); return `${evRow({ ev, at, past: at < new Date() && !ev.done }, i)}<div class="hint">${fmtFull.format(at)}${ev.done ? ' — تم' : ''}</div>`; }).join('')}</div>`;
    if (part.length) html += `<h2 class="section-title">في اليوميات</h2>`;
    if (part.length) { const by = new Map(); for (const r of part) by.has(r.day) ? by.get(r.day).push(r) : by.set(r.day, [r]); html += `<div class="dls">${[...by].map(([d2, l]) => dayRow(d2, l, { full: true, tokens: out.tokens })).join('')}</div>`; }
    if (show.length > lim) html += `<button class="btn sec" id="qmore" style="width:100%">عرض المزيد (${show.length - lim})</button>`;
    res.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px">${html}</div>`;
    bindRows(res); bindItems(res);
    res.querySelectorAll('[data-qk]').forEach((b) => b.onclick = () => { S.qKind = b.dataset.qk; S.qLim = 0; doSearch(); });
    $('#qf').onchange = (e) => { S.qFrom = e.target.value; S.qLim = 0; doSearch(); }; $('#qt').onchange = (e) => { S.qTo = e.target.value; S.qLim = 0; doSearch(); };
    const qm = $('#qmore'); if (qm) qm.onclick = () => { S.qLim = lim + 300; doSearch(); };
    res.querySelectorAll('[data-goday]').forEach((b) => b.onclick = () => go('today', { day: b.dataset.goday }));
    res.querySelectorAll('[data-entry]').forEach((b) => b.onclick = () => openEntry(rows.find((e) => e.id === b.dataset.entry)));
  };
  $('#sf').onsubmit = (e) => { e.preventDefault(); $('#q').blur(); clearTimeout(qt); doSearch(); };
  let qt; $('#q').oninput = () => { S.qLim = 0; clearTimeout(qt); qt = setTimeout(() => { if ($('#q').value.trim().length >= 2 || !$('#q').value.trim()) doSearch(); }, 500); };
  if (S.q) doSearch();

  let drawn = false;
  const drawBars = async () => {
    const w = $('#sw').value.trim(); if (!w) { $('#bars').innerHTML = '<div class="hint">اكتب كلمة أو مكانًا.</div>'; return; } S.statWord = w;
    const rows = (must(await sb.rpc('diary_word_days', { word: w })) || []).slice(-10);
    const mx = Math.max(1, ...rows.map((r) => +r.days));
    $('#bars').innerHTML = rows.length ? rows.map((r) => `<div class="barrow"><span class="y">${r.yr}</span><span class="track"><span class="fill" style="display:block;width:${Math.round(r.days / mx * 100)}%;background:#2F6FB0"></span></span><span class="v">${r.days}</span></div>`).join('') : '<div class="hint">لا توجد أيام بهذه الكلمة.</div>';
  };
  $('#sw').onchange = drawBars;
  // الإحصائيات مطوية، وتُحسب فقط لما المستخدم يفتحها
  // «في مثل هذا اليوم» سطر واحد مطوي، ويفتح لما المستخدم يدوس عليه
  const mb = $('#membox'); mb.addEventListener('toggle', () => { S.memOpen = mb.open; });
  const sbx = $('#statsbox');
  const openStats = () => { S.statsOpen = sbx.open; if (sbx.open && !drawn) { drawn = true; drawBars(); } };
  sbx.addEventListener('toggle', openStats); openStats();
}

/* ---- البحث: لا يفرّق بين الهمزات، ولا ة/ه، ولا ى/ي، ولا التشكيل، ويقبل أكثر من كلمة بأي ترتيب ---- */
const sn = (t) => String(t ?? '').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).toLowerCase();
const tokensOf = (q) => sn(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.length > 4 && w.startsWith('ال') ? w.slice(2) : w);
const matches = (hay, tokens, any) => any ? tokens.some((t) => hay.includes(t)) : tokens.every((t) => hay.includes(t));
const hl = (text, tokens) => String(text).split(/(\s+)/).map((w) => w.trim() && matches(sn(w), tokens, true) ? `<mark>${esc(w)}</mark>` : esc(w)).join('');
async function searchAll(q) {
  const tokens = tokensOf(q); if (!tokens.length) return { rows: [], evs: [], its: [], years: [], tokens };
  const all = await OFF.rows('diary_entries');
  const first = all.reduce((a, r) => r.day < a ? r.day : a, todayIso()); const years = []; for (let y = +first.slice(0, 4); y <= new Date().getFullYear(); y++) years.push(y);
  const f = S.qFrom || '0000', t = S.qTo || '9999'; const inR = (d) => d.slice(0, 4) >= f && d.slice(0, 4) <= t;
  const rows = all.filter((r) => inR(r.day) && matches(sn(r.text + ' ' + (r.note || '')), tokens)).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : (a.ord || 0) - (b.ord || 0));
  const ranged = !!(S.qFrom || S.qTo);
  const evs = S.events.filter((e) => matches(sn([e.title, e.place, e.note].join(' ')), tokens) && (!ranged || inR(iso(nextAt(e)))));
  const its = S.items.filter((x) => matches(sn([x.title, x.place, x.at_name, x.note, x.purpose, occName(x.before_kind)].join(' ')), tokens) && (!ranged || inR(iso(new Date(x.created_at)))));
  return { rows, evs, its, years: years.reverse(), tokens };
}
/* أقرب مرة قادمة للموعد، أو آخر تاريخ له */
function nextAt(ev) { if (ev.repeat === 'none') return new Date(ev.starts_at); return occurrences(ev, new Date(), addDays(new Date(), 400))[0] || new Date(ev.starts_at); }

/* ---- القوائم: «مطلوب شراء» و«يلزم عمل» — بلا وقت محدد، ويمكن ربطها بمناسبة («قبل رمضان») أو بمكان («عندما أكون في القاهرة») ---- */
const KINDS = { buy: 'مطلوب شراء', todo: 'يلزم عمل' };
const OCCAS = [['ramadan', 'رمضان', 9, 1], ['fitr', 'عيد الفطر', 10, 1], ['adha', 'عيد الأضحى', 12, 10]];
const occName = (k) => (OCCAS.find((o) => o[0] === k) || [, ''])[1];
function nextHijri(m, day) { const t = fromIso(todayIso()); for (let i = 0; i < 400; i++) { const d = addDays(t, i); const p = hParts(d); if (p.month === m && p.day === day) return iso(d); } return null; }
const openItems = () => S.items.filter((x) => !x.done);
const samePlace = (a, b) => { const x = sn(a).trim(), y = sn(b).trim(); return !!x && !!y && (x === y || (' ' + x.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(' ' + y + ' ')); };
const isHere = (x) => !!x.place && (S.herePlaces || []).some((p) => samePlace(p, x.place));
const daysTo = (d) => Math.round((fromIso(d) - fromIso(todayIso())) / 864e5);
const isNear = (x) => !!x.before_date && daysTo(x.before_date) <= 14;
const beforeText = (x) => !x.before_date ? '' : 'قبل ' + (x.before_kind && x.before_kind !== 'date' ? occName(x.before_kind) : fmtDayMonth.format(fromIso(x.before_date)));
const leftText = (d) => { const n = daysTo(d); return n < 0 ? 'فات وقته' : n === 0 ? 'اليوم' : n === 1 ? 'باقٍ يوم' : n === 2 ? 'باقٍ يومان' : n <= 10 ? `باقٍ ${n} أيام` : `باقٍ ${n} يومًا`; };
const nItems = (n) => n === 1 ? 'بند واحد' : n === 2 ? 'بندان' : n <= 10 ? `${n} بنود` : `${n} بندًا`;
/* البند في صف واحد: العنوان، ثم بياناته بألوان ثابتة (المكان، عند، قبل، الغرض). ما يذكره عنوان المجموعة لا يتكرر في الصف */
function itemRow(x, hide = '') {
  const b = []; const tag = (c, t, full) => b.push(`<span class="tg ${c}" title="${esc(full)}">${esc(t)}</span>`);
  if (x.place && !hide.includes('p')) tag('c-in' + (!x.done && isHere(x) ? ' hot' : ''), x.place, 'عندما أكون في ' + x.place);
  if (x.at_name && !hide.includes('w')) tag('c-at', x.at_name, 'عندما أكون عند ' + x.at_name);
  if (x.before_date && !hide.includes('b')) tag('c-by' + (!x.done && isNear(x) ? ' hot' : ''), beforeText(x).replace('قبل ', ''), beforeText(x) + ' — ' + leftText(x.before_date));
  if (x.purpose && !hide.includes('g') && b.length < 3) tag('c-for', x.purpose, 'الغرض: ' + x.purpose);
  const n = S.photoCount?.[x.id]; const full = [KINDS[x.kind], x.title, x.qty, x.place && 'عندما أكون في ' + x.place, x.at_name && 'عندما أكون عند ' + x.at_name, x.before_date && `${beforeText(x)}، ${leftText(x.before_date)}`, x.purpose && 'الغرض ' + x.purpose, n && 'معه صور'].filter(Boolean).join('، ');
  return `<div class="item-row k-${x.kind} ${x.done ? 'done' : ''}"><label class="ck"><input type="checkbox" data-ick="${x.id}" ${x.done ? 'checked' : ''} aria-label="تم: ${esc(x.title)}"></label><button type="button" class="it" data-iop="${x.id}" aria-label="${esc(full)}"><b${x.title.length <= 14 ? ' class="sh"' : ''}>${esc(x.title)}</b>${x.qty ? `<span class="q">${esc(x.qty)}</span>` : ''}${n ? '<span class="q">📷</span>' : ''}${b.length ? `<span class="tags">${b.join('')}</span>` : ''}</button></div>`;
}
/* مفتاح الألوان: يظهر منه ما هو مستخدم فقط */
function itemLegend(list, kinds) {
  const l = [kinds && list.some((x) => x.kind === 'buy') && ['k-buy', 'شراء'], kinds && list.some((x) => x.kind === 'todo') && ['k-todo', 'عمل'], list.some((x) => x.place) && ['c-in', 'في'], list.some((x) => x.at_name) && ['c-at', 'عند'], list.some((x) => x.before_date) && ['c-by', 'قبل'], list.some((x) => x.purpose) && ['c-for', 'الغرض']].filter(Boolean);
  return l.length ? `<div class="ilegend" aria-hidden="true">${l.map(([c, n]) => `<span class="${c}"><i></i>${n}</span>`).join('')}</div>` : '';
}
function bindItems(root = app()) {
  root.querySelectorAll('[data-iop]').forEach((b) => b.onclick = () => openItem(S.items.find((x) => x.id === b.dataset.iop)));
  root.querySelectorAll('[data-ick]').forEach((c) => c.onchange = () => { c.disabled = true; checkItem(S.items.find((x) => x.id === c.dataset.ick), c.checked).catch((e) => { toast('تعذر الحفظ: ' + e.message); render(); }); });
}
async function checkItem(x, done, log) {
  const row = { done, done_at: done ? new Date().toISOString() : null };
  must(await sb.from('diary_items').update(row).eq('id', x.id)); Object.assign(x, row);
  if (log) must(await sb.from('diary_entries').insert({ day: todayIso(), category: 'note', text: (x.kind === 'buy' ? 'شراء ' : '') + x.title + (x.qty ? ` (${x.qty})` : ''), note: x.note, ord: 10 }));
  toast(!done ? 'رجع إلى احتياجاتي' : log ? 'تم وسُجِّل في يومياتك' : 'تم ✓'); render();
}
function hereCard(title, list, f) {
  return `<section class="herecard"><h2 class="section-title">${f === 'here' ? ICON.pin : ICON.bell} ${title}: ${nItems(list.length)}</h2>${list.slice(0, 4).map((x) => itemRow(x, f === 'here' ? 'p' : '')).join('')}<button type="button" class="btn small sec" data-golist="${f}">${list.length > 4 ? `عرض الكل (${list.length})` : 'فتح احتياجاتي'}</button></section>`;
}
/* زر مختصر يفتح قائمة خيارات تحته: بحث، واختيار، وإضافة قيمة جديدة */
function combo(sel, o) {
  const el = $(sel); let open = false, q = '';
  const cur = () => o.get(); const lab = (v) => (o.list().find((x) => x[0] === v) || [v, v])[1];
  const filt = () => { const t = sn(q).trim(); return o.list().filter((x) => !t || !x[0] || sn(x[1]).includes(t)); };
  const known = (v) => o.list().find((x) => x[0] && sn(x[1]).trim() === sn(v).trim());
  const opts = () => {
    const v = nh(q.trim()); const f = filt(); const box = el.querySelector('.copts'); if (!box) return;
    box.innerHTML = f.map(([k, n, c]) => `<div class="copt ${k === cur() ? 'on' : ''}"><button type="button" role="option" aria-selected="${k === cur()}" data-cv="${esc(k)}">${esc(n)}${c != null ? ` <span>(${c})</span>` : ''}</button>${o.remove && k && o.canRemove(k) ? `<button type="button" class="cx" data-cx="${esc(k)}" aria-label="إزالة ${esc(n)} من الخيارات">✕</button>` : ''}</div>`).join('') + (o.add && v && !known(v) ? `<div class="copt"><button type="button" class="cnew" data-cn="1">+ إضافة «${esc(v)}»</button></div>` : '');
    box.querySelectorAll('[data-cv]').forEach((b) => b.onclick = () => set(b.dataset.cv));
    box.querySelectorAll('[data-cx]').forEach((b) => b.onclick = async () => { try { await o.remove(b.dataset.cx); opts(); } catch (e) { toast('تعذر الحفظ: ' + e.message); } });
    const n = box.querySelector('[data-cn]'); if (n) n.onclick = () => commit();
  };
  const set = (v) => { q = ''; open = false; o.set(v); draw(); el.querySelector('.cbtn')?.focus({ preventScroll: true }); };
  const commit = () => { const v = nh(q.trim()); if (o.add && open && v) set(known(v)?.[0] || v); };
  const draw = () => {
    if (!document.body.contains(el)) return;
    el.className = 'combo' + (open ? ' open' : '') + (cur() && cur() !== o.none ? ' has' : '');
    el.innerHTML = `<button type="button" class="cbtn" aria-haspopup="listbox" aria-expanded="${open}"><span class="cl">${esc(o.label)}</span><b>${esc(lab(cur()))}</b><span class="chev" aria-hidden="true">▾</span></button>
      ${open ? `<div class="cpanel">${o.add ? `<div class="cadd"><input class="input" value="${esc(q)}" placeholder="${esc(o.add)}" aria-label="${esc(o.add)}" autocomplete="off" enterkeyhint="done"></div>` : ''}<div class="copts" role="listbox" aria-label="${esc(o.label)}"></div></div>` : ''}`;
    el.querySelector('.cbtn').onclick = () => { const was = open; document.querySelectorAll('.combo.open').forEach((c) => c !== el && c._close?.()); open = !was; q = ''; draw(); if (open) el.scrollIntoView({ block: 'nearest' }); };
    const i = el.querySelector('.cadd input'); if (i) { i.oninput = () => { q = i.value; opts(); }; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }; }
    if (open) opts();
  };
  el._close = () => { commit(); open = false; draw(); };
  draw(); return { draw, commit };
}
/* القيم التي سجّلها المستخدم من قبل تظهر خيارات في البنود الجديدة، حتى بعد حذف بنودها */
const FIELD = { place: 'place', at: 'at_name', purpose: 'purpose' };
const savedOpts = (k) => S.settings.data?.opts?.[k] || [];
function optionsOf(k) { const m = new Map(); for (const v of [...savedOpts(k), ...(k === 'place' ? S.places : k === 'purpose' ? ['المنزل', 'السيارة'] : []), ...S.items.map((x) => x[FIELD[k]])]) if (v && !m.has(sn(v).trim())) m.set(sn(v).trim(), v); return [...m.values()]; }
async function saveOpts(change) {
  const opts = { ...(S.settings.data?.opts || {}) }; if (change(opts) === false) return;
  const data = { ...(S.settings.data || {}), opts }; must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data })); S.settings.data = data;
}
const rememberOpts = (row) => saveOpts((o) => { let ch = false; for (const k in FIELD) { const v = row[FIELD[k]]; if (v && !(o[k] || []).some((y) => sn(y) === sn(v))) { o[k] = [v, ...(o[k] || [])].slice(0, 60); ch = true; } } return ch; });
const forgetOpt = (k, v) => saveOpts((o) => { o[k] = (o[k] || []).filter((y) => y !== v); });
const canForget = (k) => (v) => savedOpts(k).includes(v) && !S.items.some((x) => x[FIELD[k]] === v);
const itemErr = (e) => /at_name/.test(e.message) ? '«عندما أكون عند» تحتاج تشغيل ملف diary-needs-setup.sql في Supabase أولًا' : 'تعذر الحفظ: ' + e.message;
const isAny = (x) => !x.place && !x.at_name && !x.before_date;
const VIEWS = [['any', 'في أي وقت'], ['all', 'الكل'], ['in', 'عندما أكون في'], ['at', 'عندما أكون عند'], ['before', 'قبل موعد محدد']];
const VTEST = { any: isAny, all: () => true, in: (x) => !!x.place, at: (x) => !!x.at_name, before: (x) => !!x.before_date };
/* فئات القائمة: اختيار واحد في كل مرة [النوع، العرض، الاسم] */
const MENU = [['all', 'all', 'الكل'], ['buy', 'all', 'مطلوب شراء'], ['todo', 'all', 'يلزم عمل'], ...VIEWS.filter((v) => v[0] !== 'all').map(([v, n]) => ['all', v, n])];
async function renderLists() {
  if (S.listView !== 'all') S.listKind = 'all';
  const all = S.items; const k = S.listKind; const pool = all.filter((x) => k === 'all' || x.kind === k); const open = pool.filter((x) => !x.done);
  await loadPhotoCounts(all.map((x) => x.id), 'item_id');
    // العرض: الكل، أو بحسب المكان، أو من/ما أكون عنده، أو الموعد — ثم قيمة بعينها
  const V = S.listView; const has = { any: isAny, all: () => true, in: (x) => !!x.place, at: (x) => !!x.at_name, before: (x) => !!x.before_date }[V];
  const val = { any: (x) => x.purpose, all: (x) => x.purpose, in: (x) => x.place, at: (x) => x.at_name, before: beforeText }[V];
  const star = V === 'in' ? isHere : V === 'before' ? isNear : () => false;
  const inView = open.filter(has); const vc = new Map(); for (const x of [...inView].sort((a, b) => V === 'before' ? (a.before_date < b.before_date ? -1 : 1) : 0)) if (val(x)) vc.set(val(x), (vc.get(val(x)) || 0) + 1);
  const ns = inView.filter(star).length;
  const vals = [['', { any: 'كل الأغراض', all: 'كل الأغراض', in: 'كل الأماكن', at: 'الجميع', before: 'كل المواعيد' }[V], inView.length], ...(ns ? [['*', V === 'in' ? 'حيث أنا الآن' : 'اقترب وقتها', ns]] : []), ...[...vc].map(([v, n]) => [v, v, n])];
  if (!vals.some((v) => v[0] === S.listVal)) S.listVal = '';
  const sel = S.listVal; const list = !sel ? inView : inView.filter((x) => sel === '*' ? star(x) : val(x) === sel);
  // قائمة واحدة متصلة: «في أي وقت» أولًا، ثم حيث أنا الآن، ثم بالمكان، ثم «عند»، ثم الأقرب موعدًا
  const rank = (x) => V === 'before' ? x.before_date : V === 'at' ? x.at_name : isAny(x) ? '0' : isHere(x) ? '1' + x.place : x.place ? '2' + x.place : x.at_name ? '3' + x.at_name : '4' + x.before_date;
  const rows = [...list].sort((a, b) => rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0);
  const hide = sel && sel !== '*' ? { in: 'p', at: 'w', before: 'b' }[V] || (sel ? 'g' : '') : ''; // القيمة المختارة مكتوبة في الزر، فلا تتكرر في الصفوف
  const done = pool.filter((x) => x.done).sort((a, b) => (a.done_at || '') < (b.done_at || '') ? 1 : -1);
  const kindNew = k === 'all' ? 'buy' : k; const oc = V === 'before' && OCCAS.find((o) => 'قبل ' + o[1] === sel); const fixed = sel && sel !== '*';
  const preset = () => ({ kind: kindNew, ...(fixed && (V === 'all' || V === 'any') ? { purpose: sel } : fixed && V === 'in' ? { place: sel } : fixed && V === 'at' ? { at_name: sel } : oc ? { before_kind: oc[0], before_date: nextHijri(oc[2], oc[3]) } : {}) });
  const addTo = fixed && (V === 'all' || V === 'any') ? sel : fixed && V === 'in' ? 'عندما أكون في ' + sel : fixed && V === 'at' ? 'عندما أكون عند ' + sel : oc ? sel : '';
  shell(`
    <div class="page-head tight"><h1>احتياجاتي</h1><button type="button" class="menubtn" id="lmenu" aria-expanded="false" aria-controls="lpanel"><b>${MENU.find((m) => m[0] === k && m[1] === V)[2]}</b><span class="q">${inView.length}</span><span class="chev" aria-hidden="true">▾</span></button></div>
    <main class="main">
      ${S.itemsOff && !S.items.length ? '<div class="banner"><div class="lines">«احتياجاتي» غير متاحة الآن: إما لا يوجد اتصال، أو لم تكتمل خطوة تجهيز قاعدة البيانات.</div></div>' : ''}
      <div class="lpanel" id="lpanel" hidden>
        ${MENU.map(([kk, vv, n]) => { const on = k === kk && V === vv; return `<button type="button" data-lk="${kk}" data-lview="${vv}" class="${on ? 'on' : ''}" aria-pressed="${on}">${n}<span>${openItems().filter((x) => (kk === 'all' || x.kind === kk) && VTEST[vv](x)).length}</span></button>`; }).join('')}
      </div>
      ${V !== 'all' && V !== 'any' && !addTo ? '' : `<form id="qa" class="quick"><input class="input" id="qat" placeholder="${{ buy: 'اكتب ما تريد شراءه…', todo: 'اكتب ما تريد عمله…', all: 'بند جديد…' }[k]}" aria-label="بند جديد" autocomplete="off" enterkeyhint="done">${micBtn('qat')}${k === 'all' ? '<button class="btn two" value="buy" aria-label="أضف إلى مطلوب شراء">شراء</button><button class="btn two" value="todo" aria-label="أضف إلى يلزم عمل">عمل</button>' : '<button class="btn">أضف</button>'}</form>
      ${addTo ? `<div class="hint">البند الجديد يُضاف إلى: ${esc(addTo)}</div>` : ''}`}
      ${vals.length > 1 ? '<div id="lvv"></div>' : ''}
      ${itemLegend(list, k === 'all')}
      ${rows.length ? `<section class="igroup">${rows.map((x) => itemRow(x, hide)).join('')}</section>` : ''}${rows.length ? '' : `<div class="empty">${V !== 'all' ? 'لا بنود مسجّلة في هذا العرض.' : k === 'todo' ? 'لا مهام مطلوبة الآن.' : k === 'buy' ? 'لا مشتريات مطلوبة الآن.' : 'لا احتياجات مسجّلة الآن.'}</div>`}
      ${done.length ? `<details class="card" id="donebox" ${S.doneOpen ? 'open' : ''}><summary class="section-title" style="cursor:pointer">تم (${done.length})</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">${done.slice(0, 50).map((x) => itemRow(x)).join('')}<button type="button" class="btn small warn" id="dclear">حذف كل ما تم</button></div></details>` : ''}
    </main>`, { actions: [['inew', '+ بند بالتفاصيل', 'primary']] });
  bindItems(); bindMics();
  app().querySelectorAll('[data-lk]').forEach((b) => b.onclick = () => go('lists', { listKind: b.dataset.lk, listView: b.dataset.lview, listVal: '' }));
  const mn = $('#lmenu'); mn.onclick = () => { const p = $('#lpanel'); p.hidden = !p.hidden; mn.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) window.scrollTo(0, 0); };
  if ($('#lvv')) combo('#lvv', { label: { any: 'الغرض', all: 'الغرض', in: 'المكان', at: 'عند', before: 'الموعد' }[V], list: () => vals, get: () => S.listVal, set: (v) => go('lists', { listVal: v }) });
  $('#inew').onclick = () => openItem(preset());
  const qa = $('#qa'); if (qa) qa.onsubmit = async (e) => {
    e.preventDefault(); const title = nh($('#qat').value.trim()); if (!title) return $('#qat').focus();
    const b = e.submitter || qa.querySelector('.btn'); b.disabled = true;
    try { S.items.push(must(await sb.from('diary_items').insert({ ...preset(), ...(k === 'all' ? { kind: e.submitter?.value || 'buy' } : {}), title }).select())[0]); if (k === 'all') toast('أُضيف إلى «' + KINDS[S.items.at(-1).kind] + '»'); await renderLists(); $('#qat').focus(); } catch (err) { b.disabled = false; toast(itemErr(err)); }
  };
  const db = $('#donebox'); if (db) db.addEventListener('toggle', () => { S.doneOpen = db.open; });
  const dc = $('#dclear'); if (dc) dc.onclick = async () => {
    if (!confirm(`حذف ${nItems(done.length)} تم إنجازها نهائيًا؟`)) return;
    try { await deleteItems(done); toast('تم الحذف'); } catch (e) { toast('تعذر الحذف: ' + e.message); } render();
  };
}
async function deleteItems(list) {
  const ids = list.map((x) => x.id);
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const ph = must(await sb.from('diary_photos').select('*').in('item_id', part)) || [];
    if (ph.length) await OFF.removeFiles(PH_BUCKET, ph.map((p) => p.path));
    must(await sb.from('diary_items').delete().in('id', part));
  }
  S.items = S.items.filter((x) => !ids.includes(x.id));
}
function openItem(x = {}) {
  const isNew = !x.id; let kind = x.kind || 'buy', purpose = x.purpose || '', place = x.place || '', at = x.at_name || '', bk = x.before_kind || '';
  const d0 = bk === 'date' ? fromIso(x.before_date) : addDays(fromIso(todayIso()), 7);
  sheet(`<h2>${isNew ? 'بند جديد' : 'تعديل البند'}</h2>
    <div class="chips" id="ik"></div>
    <div class="field"><label for="it">البند</label><div class="withmic"><input class="input" id="it" value="${esc(x.title || '')}" autocomplete="off">${micBtn('it')}</div></div>
    <div class="field" id="iqw"><label for="iq">الكمية (اختياري)</label><input class="input" id="iq" value="${esc(x.qty || '')}" placeholder="مثال: 2 كيلو" autocomplete="off"></div>
    <div class="combos"><div id="cp"></div><div id="ca"></div><div id="cb"></div><div id="ibd">${dtpHtml(d0)}</div><div class="hint" id="ibh"></div><div id="cg"></div></div>
    <div class="field"><label for="in">ملاحظة</label><div class="withmic"><textarea class="input" id="in">${esc(x.note || '')}</textarea>${micBtn('in')}</div></div>
    <div class="field"><span class="lbl">الصور (حتى ${PH_PER_ENTRY} صور للبند)</span><div class="phgrid" id="phg"></div><div class="hint" id="phq"></div><input type="file" id="phf" accept="image/*" multiple hidden></div>
    <div class="sheet-actions">
      ${isNew || x.done ? '' : '<div class="btns"><button class="btn accent" id="idone">تم ✓</button><button class="btn sec" id="ilog">تم وسجّله في يومياتي</button></div>'}
      <div class="btns"><button class="btn" id="ok">حفظ</button>${isNew ? '' : '<button class="btn warn" id="del">حذف</button>'}<button class="btn sec" id="cancel">إلغاء</button></div></div>`, (close) => {
    const pick = (box, list, cur, set) => { $(box).innerHTML = chipsHtml(list, [cur], 'pk'); $(box).querySelectorAll('[data-pk]').forEach((b) => b.onclick = () => { set(b.dataset.pk); draw(); }); };
    const bdate = () => { const o = OCCAS.find((y) => y[0] === bk); if (bk === 'date') return $('#ed').value; if (!o) return null; return x.before_kind === bk && x.before_date >= todayIso() ? x.before_date : nextHijri(o[2], o[3]); };
    const hint = () => { const d = bdate(); $('#ibh').textContent = d ? `${fmtFull.format(fromIso(d))} — ${hijri(fromIso(d))} (${leftText(d)})` : ''; };
    const draw = () => {
      pick('#ik', [['buy', 'مطلوب شراء'], ['todo', 'يلزم عمل']], kind, (v) => { kind = v; });
      $('#iqw').hidden = kind !== 'buy'; $('#ibd').hidden = bk !== 'date'; hint();
    };
    bindDtp(d0, () => { if (bk === 'date') hint(); }); $('#etw').hidden = true; draw(); bindMics();
    const txt = (sel, k, label, none, add, get, set) => combo(sel, { label, add, list: () => { const l = optionsOf(k); if (get() && !l.includes(get())) l.unshift(get()); return [['', none], ...l.map((v) => [v, v])]; }, get, set, canRemove: canForget(k), remove: (v) => forgetOpt(k, v) });
    const cs = [
      txt('#cp', 'place', 'عندما أكون في', 'أي مكان', 'ابحث أو اكتب مكانًا جديدًا', () => place, (v) => { place = v; }),
      txt('#ca', 'at', 'عندما أكون عند', 'بدون', 'ابحث أو اكتب اسم شخص أو محل', () => at, (v) => { at = v; }),
      txt('#cg', 'purpose', 'الغرض', 'بدون', 'ابحث أو اكتب غرضًا جديدًا', () => purpose, (v) => { purpose = v; }),
    ];
    combo('#cb', { label: 'قبل', list: () => [['', 'بدون موعد'], ...OCCAS.map((o) => [o[0], o[1]]), ['date', 'تاريخ محدد']], get: () => bk, set: (v) => { bk = v; draw(); } });
    const ph = photoEditor(x.id, 'item_id');
    $('#cancel').onclick = close;
    const save = async () => {
      const title = nh($('#it').value.trim()); if (!title) { $('#it').focus(); toast('اكتب البند أولًا'); return null; }
      cs.forEach((c) => c.commit()); // اسم كُتب ولم يُضغط عليه «إضافة»
      const d = bdate(); const row = { kind, title, qty: kind === 'buy' ? $('#iq').value.trim() || null : null, purpose: purpose || null, place: place || null, ...(at || x.at_name ? { at_name: at || null } : {}), before_kind: d ? bk : null, before_date: d, note: nh($('#in').value.trim()) || null };
      if (isNew) { x = must(await sb.from('diary_items').insert(row).select())[0]; S.items.push(x); } else { must(await sb.from('diary_items').update({ ...row, updated_at: new Date().toISOString() }).eq('id', x.id)); Object.assign(x, row); }
      await rememberOpts(row).catch((e) => console.warn(e));
      try { await ph.save(x.id); } catch (e) { toast('حُفظ البند، لكن تعذّر حفظ بعض الصور: ' + e.message); }
      return x;
    };
    const act = (id, fn) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { if (await fn() === false) b.disabled = false; } catch (e) { b.disabled = false; toast(itemErr(e)); } }; };
    act('#ok', async () => { if (!await save()) return false; close(); toast('تم الحفظ'); render(); });
    act('#idone', async () => { if (!await save()) return false; close(); await checkItem(x, true); });
    act('#ilog', async () => { if (!await save()) return false; close(); await checkItem(x, true, true); });
    act('#del', async () => { if (!confirm('حذف هذا البند؟')) return false; await deleteItems([x]); close(); toast('تم الحذف'); render(); });
  });
}

/* ---- حالة الاتصال والمزامنة ---- */
const nChg = (n) => n === 1 ? 'تغيير واحد محفوظ' : n === 2 ? 'تغييران محفوظان' : n <= 10 ? `${n} تغييرات محفوظة` : `${n} تغييرًا محفوظًا`;
function paintNet() {
  const st = OFF.status(); const b = $('#netbar'); const off = !navigator.onLine || !st.online;
  if (b) { b.hidden = !off && !st.pending; b.textContent = off ? `بدون إنترنت${st.pending ? ` — ${nChg(st.pending)} على الجهاز` : ' — يمكنك القراءة والتسجيل'}` : `جارٍ إرسال ${nChg(st.pending).replace(/ محفوظ.*$/, '')}…`; }
  const o = $('#offst'); if (o) {
    o.innerHTML = `${st.ready ? `✓ دفترك محفوظ على هذا الجهاز، ويعمل بدون إنترنت. آخر مزامنة: ${fmtTime.format(new Date(st.last))} ${relLabel(new Date(st.last))}.` : 'جارٍ تجهيز نسخة على هذا الجهاز…'}${st.pending ? `<br><b>${nChg(st.pending)} على الجهاز في انتظار الإنترنت.</b>` : ''}${st.failed ? `<br><b style="color:var(--danger)">تغييرات لم يقبلها الخادم: ${st.failed}</b> <button type="button" class="linkbtn" id="offbad">عرضها</button>` : ''}`;
    const bb = $('#offbad'); if (bb) bb.onclick = async () => {
      const l = await OFF.rejected();
      sheet(`<h2>تغييرات لم تُحفظ على الخادم</h2><p class="hint" style="margin:0">انسخ ما تحتاجه منها وسجّله من جديد، ثم امسح القائمة.</p>${l.map((x) => { let t = x.body || ''; try { const j = JSON.parse(x.body); t = (Array.isArray(j) ? j : [j]).map((r) => [r.day, r.title || r.text, r.note].filter(Boolean).join(' — ')).join('، ') || 'تعديل'; } catch (e) { t = x.blob ? 'صورة' : 'حذف'; } return `<div class="card">${esc(t)}</div>`; }).join('')}<div class="sheet-actions"><div class="btns"><button class="btn warn" id="bclr">مسح القائمة</button><button class="btn sec" id="bcls">إغلاق</button></div></div>`, (close) => { $('#bcls').onclick = close; $('#bclr').onclick = async () => { await OFF.clearRejected(); close(); }; });
    };
  }
}
OFF.onChange(async (ev) => {
  paintNet(); if (ev !== 'synced' || !S.user) return;
  toast('عاد الاتصال، وحُفظت التغييرات ✓');
  await loadBase().catch(() => {}); S.photoCount = {};
  const typing = document.activeElement?.matches?.('input,textarea') && document.activeElement.value; if (!overlayOpen() && !alarmOpen && !typing) render();
});

/* ---- مستخدم جديد: بداية سريعة ---- */
function openWelcome() {
  sheet(`<h2>أهلًا بك في دفتر الأيام</h2>
    <p class="hint" style="margin:0">سؤالان فقط، ويمكنك تغييرهما من الإعدادات.</p>
    <div class="field"><label for="wp">المكان الذي تكون فيه معظم الأيام (اختياري)</label><input class="input" id="wp" placeholder="مثال: القاهرة" autocomplete="off"><span class="hint">يُسجَّل تلقائيًا كل يوم، وتغيّره بلمسة عند السفر.</span></div>
    <label class="toggle">كتابة الألف في أول الكلمة بدون همزة (احمد، اجازة)<input type="checkbox" id="wh"></label>
    <div class="sheet-actions"><button class="btn" id="wok">ابدأ</button></div>`, (close) => {
    $('#wok').onclick = async () => {
      $('#wok').disabled = true;
      try {
        S.settings.data = { ...(S.settings.data || {}), no_hamza: $('#wh').checked, onboarded: true }; const p = nh($('#wp').value.trim()) || null;
        must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: p, data: S.settings.data })); S.settings.default_place = p; S.isNew = false;
        if (p && !S.places.includes(p)) { must(await sb.from('diary_lists').insert({ kind: 'place', name: p, sort: 1 })); S.places.push(p); }
        close(); render();
      } catch (e) { $('#wok').disabled = false; toast('تعذر الحفظ: ' + e.message); }
    };
  });
}

/* ---- حذف كل بيانات المستخدم ---- */
function openWipe() {
  sheet(`<h2>حذف دفتري وكل بياناتي</h2>
    <div class="banner"><div class="lines"><b>لا يمكن التراجع عن هذا الحذف.</b><span>تُحذف كل اليوميات والمواعيد والاحتياجات والصور والإعدادات من الخادم ومن هذا الجهاز. نزّل نسخة Excel أولًا إن أردت الاحتفاظ بها.</span></div></div>
    <div class="field"><label for="wx">للتأكيد اكتب كلمة: حذف</label><input class="input" id="wx" autocomplete="off"></div>
    <div class="sheet-actions"><div class="btns"><button class="btn warn" id="wgo" disabled>حذف نهائي</button><button class="btn sec" id="cancel">إلغاء</button></div></div>`, (close) => {
    $('#cancel').onclick = close; $('#wx').oninput = () => { $('#wgo').disabled = $('#wx').value.trim() !== 'حذف'; };
    $('#wgo').onclick = async () => {
      if (!OFF.status().online) return toast('الحذف يحتاج اتصالًا بالإنترنت');
      if (OFF.status().pending) return toast('انتظر حتى تكتمل المزامنة ثم أعد المحاولة');
      $('#wgo').disabled = true;
      try {
        const ph = must(await sb.from('diary_photos').select('path')) || [];
        for (let i = 0; i < ph.length; i += 100) await OFF.removeFiles(PH_BUCKET, ph.slice(i, i + 100).map((p) => p.path));
        must(await sb.rpc('diary_delete_my_data'));
        await OFF.wipe(); try { ['diary_theme', 'diary_look', 'diary_snooze', 'diary_seen'].forEach((k) => localStorage.removeItem(k)); } catch (e) {}
        await sb.auth.signOut({ scope: 'local' }); alert('حُذفت كل بياناتك.'); location.reload();
      } catch (e) { $('#wgo').disabled = false; toast('تعذر الحذف: ' + e.message); }
    };
  });
}

/* ---- Settings ---- */
function renderSettings() {
    shell(`
    <div class="page-head"><h1>الإعدادات</h1></div>
    <main class="main">
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">ثيمات جاهزة</h2>
        <div class="presets">${PRESETS.map(([n, t, f, z, r], i) => { const on = curTheme() === t && LOOK.font === f && LOOK.size === z && LOOK.rec === r; return `<button class="preset ${on ? 'on' : ''}" data-preset="${i}" data-theme="${t}" aria-pressed="${on}" style="font-family:'${fontOf(f)}'"><span class="p1">${n}</span><span class="p2"><i></i>يوم وحدث</span><span class="p3">${FONTS.find((x) => x[0] === f)[1]}${z !== '1' ? '، ' + SIZES.find((x) => x[0] === z)[1] : ''}${r === 'rows' ? '، صف لكل يوم' : ''}</span></button>`; }).join('')}</div>
        <h3 class="section-title">أو اختر بنفسك</h3>
        <span class="lbl">الألوان</span>
        <div class="themes">${THEMES.map(([k, n, c]) => `<button class="theme-opt ${curTheme() === k ? 'on' : ''}" data-theme-pick="${k}" aria-pressed="${curTheme() === k}"><span class="sw">${c.map((x) => `<span style="background:${x}"></span>`).join('')}</span>${n}</button>`).join('')}</div>
        <span class="lbl">الخط</span>
        <div class="fontsel">${FONTS.map(([k, n, f]) => `<button class="${LOOK.font === k ? 'on' : ''}" data-font="${k}" aria-pressed="${LOOK.font === k}" style="font-family:'${f}'">${n}</button>`).join('')}</div>
        <span class="lbl">حجم الخط</span><div class="chips">${SIZES.map(([k, n]) => `<button class="chip ${LOOK.size === k ? 'on' : ''}" data-size="${k}" aria-pressed="${LOOK.size === k}">${n}</button>`).join('')}</div>
        <span class="lbl">عرض السجلات</span><div class="chips">${RECV.map(([k, n]) => `<button class="chip ${LOOK.rec === k ? 'on' : ''}" data-rec="${k}" aria-pressed="${LOOK.rec === k}">${n}</button>`).join('')}</div>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">المكان المعتاد</h2>
        <p class="hint" style="margin:0">يُسجَّل تلقائيًا في كل يوم لم تسجّل فيه مكانًا (حتى لو لم تفتح التطبيق يومها)، وتغيّره من «أنا اليوم في» بلمسة.</p>
        <select class="input" id="defplace"><option value="">— بدون —</option>${S.places.map((p) => `<option ${p === S.settings.default_place ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">تنبيهات المواعيد</h2>
        <label class="toggle">كرّر التنبيه حتى أختار «عُلِم» قبل الموعد، و«تم» بعده<input type="checkbox" id="nag" ${S.settings.data?.nag === false ? '' : 'checked'}></label>
        <div class="schedule"><div>📅 <b>قبل الموعد بيوم:</b> تنبيهان (10 صباحًا و8 مساءً) حتى تختار «عُلِم»</div><div>⏰ <b>يوم الموعد:</b> كل ساعتين قبل الموعد حتى تختار «عُلِم»</div><div>🔔 <b>بعد الموعد:</b> كل ساعة حتى تختار «تم»</div><div style="color:var(--muted)">لا تنبيهات من 11 مساءً إلى 7 صباحًا.</div></div>
        <p class="hint" style="margin:0" id="pst">جارٍ التحقق…</p>
        <div class="btns"><button class="btn small" id="pon">تفعيل التنبيهات على هذا الجهاز</button><button class="btn small sec" id="ptest">تجربة التنبيه</button></div>
        <p class="hint" style="margin:0">فعّلها على كل جهاز تريد أن يصلك عليه التذكير (الهاتف والحاسب). يصل التذكير في وقته حتى والتطبيق مغلق، بالجرس أو الاهتزاز أو كتنبيه مكتوب حسب اختيارك في كل موعد. على الهاتف: ثبّت التطبيق على الشاشة الرئيسية من قائمة Chrome ← «إضافة إلى الشاشة الرئيسية».</p>
      </div>
      ${listCard('الأماكن', 'place')}
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">استيراد من Google Calendar</h2>
        <p class="hint" style="margin:0">انقل مواعيدك من تقويم Google بعد إذنك. الإذن للقراءة فقط، ولا يتغير شيء في تقويمك.</p>
        <button class="btn small sec" id="gcal">استيراد من Google Calendar</button>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">العمل بدون إنترنت</h2>
        <div id="offst" class="hint" aria-live="polite"></div>
        <button class="btn small sec" id="offsync">مزامنة الآن</button>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">الكتابة</h2>
        <label class="toggle">كتابة الألف في أول الكلمة بدون همزة (احمد، اجازة)<input type="checkbox" id="nohz" ${S.settings.data?.no_hamza === false ? '' : 'checked'}></label>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px" ${S.isOld ? '' : 'hidden'}>
        <h2 class="section-title">استيراد المذكرات القديمة</h2>
        <p class="hint" style="margin:0">اختر الملف المجهّز «مذكرات الاستيراد.tsv» من مجلد Diary notebook.</p>
        <label class="btn small sec" style="display:flex;align-items:center;justify-content:center;cursor:pointer">اختيار الملف<input type="file" id="impf" accept=".tsv,.txt,text/tab-separated-values,text/plain" style="display:none"></label>
        <div class="hint" id="impst" aria-live="polite"></div>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">الصور</h2>
        <div id="phquota" class="hint">جارٍ الحساب…</div>
        <button class="btn small sec" id="pharch">أرشيف الصور (عرض وتنزيل وحذف)</button>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">تصدير البيانات</h2>
        <p class="hint" style="margin:0">كل بياناتك في ثلاثة جداول: «اليوميات» و«المواعيد» و«احتياجاتي».</p>
        <div class="btns"><button class="btn small sec" id="xlsx">تنزيل ملف Excel</button><button class="btn small sec" id="gsheet">إنشاء Google Sheets</button></div>
        <div class="hint" id="expst" aria-live="polite"></div>
      </div>
      <button class="btn sec" id="upd">تحديث التطبيق لآخر نسخة<small class="ver">الإصدار الحالي: ${VERSION}</small></button>
      <button class="btn sec" id="out">تسجيل الخروج</button>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="section-title">الخصوصية وبياناتي</h2>
        <a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a>
        <button class="btn small warn" id="wipe">حذف دفتري وكل بياناتي</button>
      </div>
      ${MISHKAT}
      <p class="credit">${esc(S.user?.email || '')}</p>
    </main>`, { fab: false });
  app().querySelectorAll('[data-theme-pick]').forEach((b) => b.onclick = () => saveLook({}, b.dataset.themePick));
  app().querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => { const [n, t, f, z, r] = PRESETS[+b.dataset.preset]; saveLook({ font: f, size: z, rec: r }, t); toast('ثيم «' + n + '»'); });
  app().querySelectorAll('[data-font]').forEach((b) => b.onclick = () => saveLook({ font: b.dataset.font }));
  app().querySelectorAll('[data-size]').forEach((b) => b.onclick = () => saveLook({ size: b.dataset.size }));
  app().querySelectorAll('[data-rec]').forEach((b) => b.onclick = () => saveLook({ rec: b.dataset.rec }));
  photoQuota().then((q) => { const el = $('#phquota'); if (el) el.innerHTML = quotaHtml(q); });
  $('#pharch').onclick = () => go('photos');
  $('#nag').onchange = async (e) => { S.settings.data = { ...(S.settings.data || {}), nag: e.target.checked }; must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data: S.settings.data })); toast('تم الحفظ'); };
  $('#upd').onclick = async () => { if (!navigator.onLine) return toast('التحديث يحتاج اتصالًا بالإنترنت'); toast('جارٍ التحديث…'); try { for (const k of await caches.keys()) await caches.delete(k); const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch (e) {} location.reload(); };
  $('#out').onclick = async () => { const n = OFF.status().pending; if (n && !confirm(`يوجد ${n} تغيير لم يصل إلى الخادم بعد، وسيضيع إذا خرجت الآن. الخروج رغم ذلك؟`)) return; await OFF.wipe(); await sb.auth.signOut({ scope: 'local' }); location.reload(); };
  $('#wipe').onclick = openWipe;
  $('#nohz').onchange = async (e) => { S.settings.data = { ...(S.settings.data || {}), no_hamza: e.target.checked }; must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data: S.settings.data })); toast('تم الحفظ'); };
  $('#offsync').onclick = async () => { if (!navigator.onLine) return toast('لا يوجد اتصال بالإنترنت الآن'); toast('جارٍ المزامنة…'); await OFF.flush(); const ok = await OFF.sync(true).catch(() => false); toast(ok ? 'تمت المزامنة ✓' : 'لم تكتمل المزامنة، حاول مرة أخرى'); paintNet(); };
  $('#defplace').onchange = async (e) => { const v = e.target.value || null; must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: v })); S.settings.default_place = v; toast('تم الحفظ'); };
  const showPst = async () => { const st = await pushStatus().catch(() => 'unsupported'); $('#pst').textContent = st === 'on' ? '✓ التنبيهات مفعّلة على هذا الجهاز.' : st === 'unsupported' ? 'هذا المتصفح لا يدعم التنبيهات.' : 'التنبيهات غير مفعّلة على هذا الجهاز بعد.'; $('#pon').style.display = st === 'on' ? 'none' : ''; };
  showPst();
  $('#pon').onclick = async () => { if (await enablePush().catch((e) => { toast(e.message); return false; })) { toast('تم تفعيل التنبيهات'); showPst(); } };
  $('#ptest').onclick = testPush;
  $('#xlsx').onclick = exportXlsx;
  $('#gsheet').onclick = gsheetConnect;
  $('#impf').onchange = (e) => importFile(e.target.files[0]);
  $('#gcal').onclick = gcalConnect;
  bindLists();
}
function listCard(title, kind) {
  const items = kind === 'cats' ? S.cats.map((c) => `<div class="list-row"><input type="color" class="color-in" value="${c.color}" data-ccolor="${c.id}" aria-label="لون ${esc(c.name)}"><input class="input" style="height:40px" value="${esc(c.name)}" data-cname="${c.id}" aria-label="اسم الفئة"></div>`).join('')
    : (kind === 'person' ? S.people : S.places).map((p) => `<div class="list-row"><span class="name">${esc(p)}</span><button class="x" data-del="${kind}" data-name="${esc(p)}" aria-label="حذف ${esc(p)}">✕</button></div>`).join('');
  return `<div class="card" style="display:flex;flex-direction:column;gap:8px"><h2 class="section-title">${title}</h2>${items}
    <form class="list-row" data-add="${kind}" style="background:var(--bg)"><input class="input" style="height:40px" placeholder="${kind === 'cats' ? 'فئة جديدة' : kind === 'person' ? 'اسم جديد' : 'مكان جديد'}" aria-label="إضافة"><button class="btn small">إضافة</button></form></div>`;
}
function bindLists() {
  app().querySelectorAll('[data-cname]').forEach((i) => i.onchange = async () => { must(await sb.from('diary_categories').update({ name: i.value.trim() }).eq('id', i.dataset.cname)); S.catMap[i.dataset.cname].name = i.value.trim(); toast('تم الحفظ'); });
  app().querySelectorAll('[data-ccolor]').forEach((i) => i.onchange = async () => { must(await sb.from('diary_categories').update({ color: i.value }).eq('id', i.dataset.ccolor)); S.catMap[i.dataset.ccolor].color = i.value; toast('تم الحفظ'); });
  app().querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { const k = b.dataset.del, nm = b.dataset.name; if (!confirm(`حذف «${nm}» من القائمة؟ (لن تُحذف اليوميات المسجّلة)`)) return; must(await sb.from('diary_lists').delete().eq('kind', k).eq('name', nm)); if (k === 'person') S.people = S.people.filter((x) => x !== nm); else S.places = S.places.filter((x) => x !== nm); renderSettings(); });
  app().querySelectorAll('[data-add]').forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault(); const v = nh(f.querySelector('input').value.trim()); if (!v) return; const k = f.dataset.add;
    if (k === 'cats') { const id = 'c' + Date.now().toString(36); const row = must(await sb.from('diary_categories').insert({ id, name: v, color: '#7A5C3E', sort: S.cats.length + 1 }).select())[0]; S.cats.push(row); S.catMap[id] = row; }
    else { must(await sb.from('diary_lists').insert({ kind: k, name: v, sort: 99 })); (k === 'person' ? S.people : S.places).push(v); }
    renderSettings();
  });
}
async function exportTables() {
  const all = []; for (let f = 0; ; f += 1000) { const r = must(await sb.from('diary_entries').select('day,at_time,category,text,amount,note').order('day').order('ord').range(f, f + 999)); all.push(...r); if (r.length < 1000) break; }
  const entries = [['التاريخ', 'اليوم', 'التاريخ الهجري', 'الوقت', 'الحدث', 'المبلغ (جنيه)', 'ملاحظة'],
    ...all.map((r) => { const d = fromIso(r.day); return [r.day, fmtWeekday.format(d), hijri(d), r.at_time ? r.at_time.slice(0, 5) : '', r.category === 'place' ? 'المكان: ' + r.text : r.text, r.amount == null ? '' : +r.amount, r.note || '']; })];
  const repName = (e) => e.repeat === 'every_n_days' ? `كل ${e.repeat_every} يوم` : e.repeat === 'monthly' && e.repeat_every > 1 ? `كل ${e.repeat_every} أشهر` : (REPEAT.find((x) => x[0] === e.repeat) || [, e.repeat])[1];
  const events = [['الموعد', 'أول تاريخ', 'الوقت', 'التاريخ الهجري', 'التكرار', 'التذكير', 'المكان', 'ملاحظة', 'الحالة'],
    ...S.events.map((e) => { const d = new Date(e.starts_at); return [e.title, iso(d), e.all_day ? 'طوال اليوم' : `${pad(d.getHours())}:${pad(d.getMinutes())}`, hijri(d), repName(e), remindText(e).replace(/ · .*$/, ''), e.place || '', e.note || '', e.done ? 'تم' : 'قادم']; })];
  const items = [['النوع', 'البند', 'الكمية', 'الغرض', 'قبل', 'التاريخ', 'عندما أكون في', 'عندما أكون عند', 'ملاحظة', 'الحالة'],
    ...S.items.map((x) => [KINDS[x.kind], x.title, x.qty || '', x.purpose || '', x.before_kind && x.before_kind !== 'date' ? occName(x.before_kind) : '', x.before_date || '', x.place || '', x.at_name || '', x.note || '', x.done ? 'تم' : 'مطلوب'])];
  return { entries, events, items };
}
async function exportXlsx() {
  const st = $('#expst'); st.textContent = 'جارٍ تجهيز ملف Excel…';
  try {
    const XLSX = await import('./vendor/xlsx.mjs');
    const { entries, events, items } = await exportTables();
    const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
    const add = (rows, name, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map((w) => ({ wch: w })); ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }; XLSX.utils.book_append_sheet(wb, ws, name); };
    add(entries, 'اليوميات', [11, 10, 18, 7, 44, 12, 30]);
    add(events, 'المواعيد', [40, 11, 10, 18, 14, 30, 14, 30, 8]);
    add(items, 'احتياجاتي', [14, 36, 10, 14, 14, 12, 16, 18, 30, 8]);
    XLSX.writeFile(wb, `دفتر الأيام ${todayIso()}.xlsx`);
    st.textContent = `تم: ${entries.length - 1} حدث و${events.length - 1} موعد و${items.length - 1} بند ✓`;
  } catch (e) { st.textContent = 'تعذّر إنشاء الملف: ' + e.message; }
}
/* Google Sheets: إنشاء جدول جديد في حساب المستخدم بإذنه (إذن ملفات ينشئها التطبيق فقط) */
const GSHEET_SCOPE = 'https://www.googleapis.com/auth/drive.file';
async function gsheetConnect() {
  if (!confirm('سيطلب منك Google الإذن بإنشاء جدول جديد في حسابك. التطبيق لا يرى إلا الملفات التي ينشئها هو. متابعة؟')) return;
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { scopes: GSHEET_SCOPE, redirectTo: location.origin + location.pathname + '?gsheet=1', queryParams: { prompt: 'consent', access_type: 'online', login_hint: S.user?.email || '' } } });
  if (error) toast(error.message);
}
async function gsheetExport(token) {
  const st = $('#expst'); const say = (t) => { if (st) st.textContent = t; toast(t); };
  say('جارٍ إنشاء جدول Google Sheets…');
  const call = async (url, method, body) => {
    const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || ('Google ' + r.status));
    return j;
  };
  try {
    const { entries, events, items } = await exportTables();
    const sheet = (title, id, rows) => ({ properties: { sheetId: id, title, rightToLeft: true, gridProperties: { frozenRowCount: 1, rowCount: rows.length + 10, columnCount: rows[0].length } } });
    const ss = await call('https://sheets.googleapis.com/v4/spreadsheets', 'POST', { properties: { title: `دفتر الأيام — ${todayIso()}`, locale: 'ar_EG' }, sheets: [sheet('اليوميات', 1, entries), sheet('المواعيد', 2, events), sheet('احتياجاتي', 3, items)] });
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${ss.spreadsheetId}`;
    for (let i = 0; i < entries.length; i += 2000) await call(`${base}/values/${encodeURIComponent(`'اليوميات'!A${i + 1}`)}?valueInputOption=RAW`, 'PUT', { values: entries.slice(i, i + 2000) });
    await call(`${base}/values/${encodeURIComponent("'المواعيد'!A1")}?valueInputOption=RAW`, 'PUT', { values: events });
    await call(`${base}/values/${encodeURIComponent("'احتياجاتي'!A1")}?valueInputOption=RAW`, 'PUT', { values: items });
    const bold = (id) => ({ repeatCell: { range: { sheetId: id, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } }, backgroundColor: { red: 0.06, green: 0.36, blue: 0.35 } } }, fields: 'userEnteredFormat(textFormat,backgroundColor)' } });
    const fit = (id, n) => ({ autoResizeDimensions: { dimensions: { sheetId: id, dimension: 'COLUMNS', startIndex: 0, endIndex: n } } });
    await call(`${base}:batchUpdate`, 'POST', { requests: [bold(1), bold(2), bold(3), fit(1, entries[0].length), fit(2, events[0].length), fit(3, items[0].length), { setBasicFilter: { filter: { range: { sheetId: 1 } } } }] }).catch(() => {});
    say(`تم إنشاء الجدول: ${entries.length - 1} حدث و${events.length - 1} موعد و${items.length - 1} بند ✓`);
    if (st) st.innerHTML = `تم إنشاء الجدول ✓ — <a href="${esc(ss.spreadsheetUrl)}" target="_blank" rel="noopener">فتح في Google Sheets</a>`;
    window.open(ss.spreadsheetUrl, '_blank', 'noopener');
  } catch (e) {
    const m = /has not been used|disabled/i.test(e.message) ? 'خدمة Google Sheets غير مفعّلة في مشروع Google الخاص بتسجيل الدخول.' : e.message;
    say('تعذّر إنشاء الجدول: ' + m);
  }
}


const CODE = { p: 'place', f: 'family', w: 'work', h: 'health', r: 'worship', m: 'money', e: 'errands', n: 'note' };
async function importFile(file) {
  const st = $('#impst'); if (!file) return;
  const lines = (await file.text()).replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim());
  const rows = []; let day = null; let ord = 0;
  for (const l of lines) {
    const f = l.split('\t');
    if (f[0]) { day = `${f[0].slice(0, 4)}-${f[0].slice(4, 6)}-${f[0].slice(6, 8)}`; ord = 0; }
    if (!day || !f[2]) continue;
    rows.push({ day, category: CODE[f[1]] || 'note', text: f[2], amount: f[3] ? +f[3] : null, note: f[4] || null, ord: ord++, source: 'excel', people: S.people.filter((p) => f[2].includes(p)) });
  }
  if (!rows.length) { st.textContent = 'الملف لا يحتوي على بيانات صالحة.'; return; }
  const { count } = await sb.from('diary_entries').select('id', { count: 'exact', head: true }).eq('source', 'excel');
  if (count) { st.textContent = `تم استيراد المذكرات من قبل (${count} حدث)، فلن تُكرَّر.`; return; }
  if (!confirm(`استيراد ${rows.length} حدث من ${rows[0].day} إلى ${rows[rows.length - 1].day}؟`)) return;
  for (let i = 0; i < rows.length; i += 500) {
    st.textContent = `جارٍ الاستيراد… ${Math.min(i + 500, rows.length)} من ${rows.length}`;
    must(await sb.from('diary_entries').insert(rows.slice(i, i + 500)));
  }
  // حذف المكان التلقائي في الأيام التي جاء لها مكان من الملف
  const excelPlaceDays = new Set(rows.filter((r) => r.category === 'place').map((r) => r.day));
  const autos = must(await sb.from('diary_entries').select('id,day').eq('source', 'auto')) || [];
  const dup = autos.filter((a) => excelPlaceDays.has(a.day)).map((a) => a.id);
  if (dup.length) must(await sb.from('diary_entries').delete().in('id', dup));
  S.sugs = null;
  st.textContent = `تم استيراد ${rows.length} حدث بنجاح ✓`; toast('تم الاستيراد');
  await backfillPlace().catch(() => {});
}


/* ---------------- استيراد من Google Calendar (بإذن صاحب الحساب، قراءة فقط) ---------------- */
const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
async function gcalConnect() {
  if (!confirm('سيطلب منك Google الإذن بقراءة تقويمك فقط (بدون أي تعديل فيه)، ثم تختار المواعيد التي تريد نقلها. متابعة؟')) return;
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { scopes: GCAL_SCOPE, redirectTo: location.origin + location.pathname + '?gcal=1', queryParams: { prompt: 'consent', access_type: 'online', login_hint: S.user?.email || '' } } });
  if (error) toast(error.message);
}
async function gapi(token, path) {
  const r = await fetch('https://www.googleapis.com/calendar/v3' + path, { headers: { Authorization: 'Bearer ' + token } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('انتهى الإذن. اضغط «استيراد من Google Calendar» مرة أخرى.');
  if (!r.ok) throw new Error(/has not been used|disabled/i.test(j.error?.message || '') ? 'خدمة Google Calendar غير مفعّلة في مشروع Google الخاص بتسجيل الدخول.' : (j.error?.message || 'Google: ' + r.status));
  return j;
}
function parseRule(rec) {
  const line = (rec || []).find((x) => x.startsWith('RRULE:')); if (!line) return { repeat: 'none' };
  const p = Object.fromEntries(line.slice(6).split(';').map((kv) => kv.split('=')));
  const n = +p.INTERVAL || 1;
  if (p.UNTIL) { const u = p.UNTIL.slice(0, 8); if (`${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}` < todayIso()) return null; }
  if (p.FREQ === 'DAILY') return { repeat: 'every_n_days', repeat_every: n };
  if (p.FREQ === 'WEEKLY') { if (p.BYDAY && p.BYDAY.includes(',')) return { repeat: 'weekly', approx: true }; return n === 1 ? { repeat: 'weekly' } : { repeat: 'every_n_days', repeat_every: 7 * n }; }
  if (p.FREQ === 'MONTHLY') return { repeat: 'monthly', repeat_every: n, approx: !!p.BYDAY };
  if (p.FREQ === 'YEARLY') return { repeat: 'yearly', approx: n > 1 };
  return { repeat: 'none', approx: true };
}
function guessCat(t) {
  const R = [['health', /طبيب|دكتور|كشف|علاج|دواء|Vit|فيتامين|تحليل|اسنان|أسنان|مستشفى/i], ['money', /تحويل|دفع|مصاريف|فاتورة|قسط|رصيد/], ['worship', /صيام|رمضان|عيد|عمرة|حج|صلاة/], ['work', /اجتماع|مجلس|محاضرة|امتحان|كنترول|لجنة|مؤتمر/], ['family', /زيارة|عيد ميلاد|فرح|خطوبة/], ['errands', /مكالمة|شحن|فودافون|اتصالات|انترنت|سقي|صيانة|ترخيص|بنك/]];
  for (const [k, re] of R) if (re.test(t)) return k; return 'note';
}
function mapGcal(ev, defaults) {
  const rule = parseRule(ev.recurrence); if (!rule) return null;
  const rem = ev.reminders?.useDefault ? defaults : (ev.reminders?.overrides || []);
  const mins = rem.filter((r) => r.method === 'popup' || r.method === 'email').map((r) => r.minutes);
  let start, remind;
  if (ev.start?.date) { // طوال اليوم: نحوّل التذكير إلى وقت في نفس اليوم
    const fires = mins.map((m) => -m); const pos = fires.filter((f) => f >= 0 && f < 1440);
    const startMin = pos.length ? Math.max(...pos) : 540;
    const [y, mo, d] = ev.start.date.split('-').map(Number); start = new Date(y, mo - 1, d, Math.floor(startMin / 60), startMin % 60);
    remind = [...new Set((fires.length ? fires : [startMin]).map((f) => startMin - f).filter((x) => x >= 0 && x <= 20160))];
  } else { start = new Date(ev.start.dateTime); remind = [...new Set(mins.filter((m) => m >= 0))]; }
  const title = nh((ev.summary || 'موعد بدون عنوان').replace(/\s+/g, ' ').trim());
  return { gcal_id: ev.id, title, starts_at: start.toISOString(), all_day: false, remind_minutes: remind.length ? remind : [0], repeat: rule.repeat, repeat_every: rule.repeat_every || null, place: ev.location ? nh(ev.location.slice(0, 120)) : null, note: ev.description ? ev.description.replace(/<[^>]+>/g, ' ').slice(0, 500) : null, alert_modes: ['sound', 'vibrate', 'text'], category: guessCat(title), approx: !!rule.approx };
}
async function gcalImport(token) {
  toast('جارٍ قراءة تقويمك…');
  let cals;
  try { cals = (await gapi(token, '/users/me/calendarList?minAccessRole=reader')).items || []; } catch (e) { toast(e.message); return; }
  cals = cals.filter((c) => !c.id.includes('#holiday') && !c.id.includes('#contacts'));
  const existing = new Set(S.events.map((e) => e.gcal_id).filter(Boolean));
  let calId = (cals.find((c) => c.primary) || cals[0])?.id;
  let items = [];
  const load = async () => {
    const res = await gapi(token, `/calendars/${encodeURIComponent(calId)}/events?singleEvents=false&showDeleted=false&maxResults=250&timeMin=${encodeURIComponent(new Date().toISOString())}`);
    items = (res.items || []).filter((e) => e.status !== 'cancelled' && !e.recurringEventId).map((e) => mapGcal(e, res.defaultReminders || [])).filter(Boolean);
    const nowD = new Date();
    items.forEach((x) => { x.pick = !existing.has(x.gcal_id); x.dup = existing.has(x.gcal_id); x.next = occurrences(x, addDays(nowD, -1), addDays(nowD, 800))[0] || new Date(x.starts_at); });
    items.sort((a, b) => a.next - b.next);
  };
  try { await load(); } catch (e) { toast(e.message); return; }
  const repText = (x) => x.repeat === 'none' ? 'مرة واحدة' : x.repeat === 'every_n_days' ? `كل ${x.repeat_every} يوم` : x.repeat === 'monthly' && x.repeat_every > 1 ? `كل ${x.repeat_every} أشهر` : REPEAT.find((r) => r[0] === x.repeat)[1];
  sheet(`<h2>استيراد من Google Calendar</h2>
    <p class="hint" style="margin:0">اختر المواعيد التي تريد نقلها. لن يتغير شيء في تقويم Google.</p>
    <div id="gcnote"></div>
    ${cals.length > 1 ? `<div class="field"><label for="gcs">التقويم</label><select class="input" id="gcs">${cals.map((c) => `<option value="${esc(c.id)}" ${c.id === calId ? 'selected' : ''}>${esc(c.summaryOverride || c.summary)}</option>`).join('')}</select></div>` : ''}
    <div id="gcl" style="display:flex;flex-direction:column;gap:8px"></div>
    <div class="sheet-actions"><div class="btns"><button class="btn" id="ok">نقل المحدد</button><button class="btn sec" id="cancel">إلغاء</button></div></div>`, (close) => {
    const draw = () => {
      const nNew = items.filter((x) => !x.dup).length, nDup = items.length - nNew;
      $('#gcnote').innerHTML = nDup ? `<div class="banner"><div class="lines"><span>${nNew ? `${nNew} موعد جديد، و` : ''}${nDup} موعد موجود في التطبيق بالفعل${nNew ? '' : ' — كل مواعيد هذا التقويم منقولة'}.</span><span>المواعيد الموجودة غير محددة حتى لا تتكرر؛ حدّد أيًّا منها إن أردت تحديثه بنسخة Google.</span></div></div>` : '';
      $('#ok').textContent = items.some((x) => x.pick && x.dup) ? 'نقل وتحديث المحدد' : 'نقل المحدد';
      $('#gcl').innerHTML = items.length ? items.map((x, i) => `<div class="card" style="display:flex;flex-direction:column;gap:6px">
        <label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-gi="${i}" ${x.pick ? 'checked' : ''} style="width:22px;height:22px;margin-top:2px;flex-shrink:0">
        <span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:calc(14px*var(--fs))">${esc(x.title)}</b><span class="hint">المرة القادمة: ${fmtFull.format(x.next)} — ${fmtTime.format(x.next)} · ${repText(x)}${x.approx ? ' (تقريبي)' : ''}</span>${x.dup ? '<span class="hint" style="color:var(--warm-ink)">موجود في التطبيق — حدّده لتحديثه</span>' : ''}</span></label>
        ${'' && `<select class="input" style="height:40px" data-gc="${i}" aria-label="فئة ${esc(x.title)}">${S.cats.map((c) => `<option value="${c.id}" ${c.id === x.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`}</div>`).join('') : '<div class="empty">لا توجد مواعيد قادمة في هذا التقويم.</div>';
      document.querySelectorAll('[data-gi]').forEach((c) => c.onchange = () => { items[+c.dataset.gi].pick = c.checked; $('#ok').textContent = items.some((x) => x.pick && x.dup) ? 'نقل وتحديث المحدد' : 'نقل المحدد'; });
      document.querySelectorAll('[data-gc]').forEach((c) => c.onchange = () => { items[+c.dataset.gc].category = c.value; });
    };
    draw();
    const sel = $('#gcs'); if (sel) sel.onchange = async () => { calId = sel.value; $('#gcl').innerHTML = '<div class="hint">جارٍ التحميل…</div>'; try { await load(); } catch (e) { toast(e.message); } draw(); };
    $('#cancel').onclick = close;
    $('#ok').onclick = async () => {
      const clean = ({ pick, dup, approx, next, ...r }) => r;
      const rows = items.filter((x) => x.pick && !x.dup).map(clean);
      const upd = items.filter((x) => x.pick && x.dup).map(clean);
      if (!rows.length && !upd.length) { toast('لم تختر أي موعد'); return; }
      const ins = rows.length ? must(await sb.from('diary_events').insert(rows).select()) : [];
      for (const u of upd) { const old = S.events.find((e) => e.gcal_id === u.gcal_id); if (!old) continue; const { gcal_id, ...ch } = u; must(await sb.from('diary_events').update({ ...ch, done: false }).eq('id', old.id)); Object.assign(old, ch, { done: false }); }
      S.events.push(...ins); S.events.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
      close(); toast([ins.length ? `نُقل ${ins.length} موعد` : '', upd.length ? `حُدّث ${upd.length} موعد` : ''].filter(Boolean).join(' و')); go('upcoming');
      pushStatus().then((st) => { if (st === 'off') enablePush().catch(() => {}); }).catch(() => {});
    };
  });
}


/* «+ إضافة»: اختيار الفئة أولًا، ثم نموذج الإدخال */
function openAdd() { openEntry({ day: S.day }); }

/* ---------------- sheets ---------------- */
function sheet(html, bind) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="overlay" id="ov"><div class="sheet" role="dialog" aria-modal="true"><span class="grab"></span>${html}</div></div>`;
  $('#ov').onclick = (e) => { if (e.target.id === 'ov') close(); };
  const close = () => { root.innerHTML = ''; dropEntry(); };
  ensureEntry();
  bind(close, root);
  root.querySelector('input,select,textarea,button')?.focus({ preventScroll: true });
  return close;
}
function chipsHtml(list, sel, attr, soft = false) { return list.map(([v, n, color]) => `<button type="button" class="chip ${soft ? 'soft' : ''} ${sel.includes(v) ? 'on' : ''}" data-${attr}="${esc(v)}">${color ? `<span class="dot sm" style="background:${sel.includes(v) ? 'var(--on-primary)' : color}"></span>` : ''}${esc(n)}</button>`).join(''); }

/* ---- ضبط بداية الشهر الهجري ---- */
function openHijriAdj(p0, near) {
  let y = p0.year, m = p0.month;
  const draw = () => {
    const raw = rawStart(y, m, near); const map = S.settings.data?.hijri_adj || {}; const cur = adjOf({ year: y, month: m }); const own = `${y}-${m}` in map;
    $('#hm').textContent = `${HMONTHS[m - 1]} ${y} هـ`;
    $('#hopts').innerHTML = [-2, -1, 0, 1, 2].map((sh) => { const d = addDays(raw, sh); return `<button type="button" class="chip ${sh === cur ? 'on' : ''}" data-sh="${sh}" style="justify-content:space-between;width:100%;min-height:52px;font-size:calc(17px*var(--fs))"><span>${fmtFull.format(d)}</span><span style="opacity:.8;font-size:calc(14px*var(--fs))">${sh === 0 ? 'حسب أم القرى' : sh > 0 ? `متأخر ${sh === 1 ? 'يومًا' : 'يومين'}` : `مبكر ${sh === -1 ? 'يومًا' : 'يومين'}`}</span></button>`; }).join('');
    $('#hnote').textContent = own ? 'هذا الشهر مضبوط يدويًا.' : cur ? 'الضبط الحالي موروث من شهر سابق.' : 'الشهر حسب تقويم أم القرى.';
    document.querySelectorAll('[data-sh]').forEach((b) => b.onclick = async () => {
      const sh = +b.dataset.sh; const nm = { ...(S.settings.data?.hijri_adj || {}) }; nm[`${y}-${m}`] = sh;
      // تنظيف: لا داعي لحفظ قيمة مطابقة للشهر السابق
      S.settings.data = { ...(S.settings.data || {}), hijri_adj: nm }; setHijriAdj(nm);
      must(await sb.from('diary_settings').upsert({ user_id: S.user.id, default_place: S.settings.default_place, data: S.settings.data }));
      toast(`بداية ${HMONTHS[m - 1]}: ${fmtFull.format(addDays(raw, sh))} ✓`); draw(); render();
    });
  };
  sheet(`<h2>ضبط بداية الشهر الهجري</h2>
    <div style="display:flex;align-items:center;gap:8px;justify-content:space-between"><button class="btn small sec" id="hprev" style="flex:0 0 auto">السابق</button><b id="hm" style="font-size:calc(20px*var(--fs));color:var(--hijri)"></b><button class="btn small sec" id="hnext" style="flex:0 0 auto">التالي</button></div>
    <p class="hint" style="margin:0">اختر اليوم الذي بدأ فيه الشهر (حسب رؤية الهلال في مصر مثلًا). يسري الضبط على هذا الشهر وما بعده حتى تضبط شهرًا آخر.</p>
    <div id="hopts" style="display:flex;flex-direction:column;gap:8px"></div>
    <div class="hint" id="hnote"></div>
    <div class="sheet-actions"><button class="btn sec" id="hclose">إغلاق</button></div>`, (close) => {
    $('#hclose').onclick = close;
    $('#hprev').onclick = () => { m--; if (m < 1) { m = 12; y--; } near = addDays(near, -30); draw(); };
    $('#hnext').onclick = () => { m++; if (m > 12) { m = 1; y++; } near = addDays(near, 30); draw(); };
    draw();
  });
}

/* ---- الإملاء الصوتي ---- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function micBtn(id) { return SR ? `<button type="button" class="mic" data-mic="${id}" aria-label="إملاء بالصوت" title="إملاء بالصوت">${MIC}</button>` : ''; }
let REC = null;
function bindMics() {
  document.querySelectorAll('[data-mic]').forEach((b) => b.onclick = () => {
    if (REC) { REC.stop(); return; }
    const f = $('#' + b.dataset.mic); const base = f.value.trim();
    const r = new SR(); REC = r; r.lang = 'ar-EG'; r.interimResults = true; r.continuous = true;
    let fin = '';
    r.onresult = (ev) => { let tmp = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += t + ' '; else tmp += t; } f.value = nh(((base ? base + ' ' : '') + fin + tmp).replace(/\s+/g, ' ').trim()); f.dispatchEvent(new Event('input')); };
    r.onerror = (ev) => toast(ev.error === 'not-allowed' ? 'اسمح للتطبيق باستخدام الميكروفون من إعدادات المتصفح' : ev.error === 'network' ? 'الإملاء يحتاج اتصالًا بالإنترنت' : 'تعذّر الإملاء، جرّب مرة أخرى');
    r.onend = () => { REC = null; document.querySelectorAll('.mic.on').forEach((x) => x.classList.remove('on')); };
    b.classList.add('on'); r.start(); toast('تكلّم الآن… واضغط الميكروفون مرة أخرى للإيقاف');
  });
}

/* ---- الصور: حتى 4 للحدث، و50 إجمالًا، وكل صورة تُضغط إلى أقل من 1 ميجا ---- */
const PH_PER_ENTRY = 4, PH_TOTAL = 50, PH_MAX_BYTES = 1048576, PH_BUCKET = 'diary-photos';
async function loadPhotoCounts(ids, fk = 'entry_id') {
  S.photoCount ||= {}; const need = ids.filter((i) => i && !String(i).startsWith('n') && !(i in S.photoCount)); if (!need.length) return;
  for (const i of need) S.photoCount[i] = 0;
  for (let k = 0; k < need.length; k += 150) { const r = (await sb.from('diary_photos').select(fk).in(fk, need.slice(k, k + 150))).data || []; for (const p of r) S.photoCount[p[fk]]++; }
}
/* روابط الصور: من الجهاز لو لم تُرفع بعد، وإلا رابط مؤقت من الخادم */
async function photoUrls(ps) {
  const far = ps.filter((p) => !OFF.localUrl(p.path)); const m = {};
  for (let k = 0; k < far.length; k += 100) { const { data } = await sb.storage.from(PH_BUCKET).createSignedUrls(far.slice(k, k + 100).map((p) => p.path), 3600); for (const u of data || []) if (u.signedUrl) m[u.path] = u.signedUrl; }
  return (p) => OFF.localUrl(p.path) || m[p.path] || '';
}
async function compressImage(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error('صيغة الصورة غير مدعومة');
  for (const [side, qual] of [[1600, 0.82], [1600, 0.7], [1280, 0.7], [1024, 0.65], [800, 0.6]]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((res) => c.toBlob(res, 'image/jpeg', qual)); if (b && b.size <= PH_MAX_BYTES * 0.9) return b;
  }
  throw new Error('الصورة كبيرة جدًا');
}
function viewPhoto(url) {
  const d = document.createElement('div'); d.className = 'phview'; d.innerHTML = `<img src="${url}" alt="صورة"><button class="btn">إغلاق</button>`;
  d.onclick = () => { d.remove(); dropEntry(); }; ensureEntry(); document.body.appendChild(d);
}
async function photoQuota() {
  const { data } = await sb.from('diary_photos').select('bytes');
  const used = (data || []).length, bytes = (data || []).reduce((a, p) => a + (p.bytes || 0), 0);
  return { used, left: Math.max(0, PH_TOTAL - used), mb: bytes / 1048576 };
}
function quotaHtml(q) {
  const pct = Math.min(100, Math.round(q.used / PH_TOTAL * 100)); const col = q.left === 0 ? '#B3261E' : q.left <= 10 ? '#B5611A' : 'var(--primary)';
  return `<div class="quota"><div class="qtxt"><b style="color:${col}">متاح لك ${q.left} صورة</b><span>مستخدم ${q.used} من ${PH_TOTAL} · ${q.mb.toFixed(1)} ميجا</span></div>
    <div class="qbar"><span style="width:${pct}%;background:${col}"></span></div>
    <span class="qnote">${q.left === 0 ? 'وصلت إلى الحد الأقصى. نزّل الصور الأقدم على جهازك أو احذفها لتضيف غيرها.' : q.left <= 10 ? 'اقتربت من الحد الأقصى. يمكنك تنزيل الصور الأقدم على جهازك ثم حذفها.' : `حتى ${PH_PER_ENTRY} صور لكل حدث، وكل صورة أقل من 1 ميجا.`}</span></div>`;
}
async function renderPhotos() {
  const [q, res] = await Promise.all([photoQuota(), sb.from('diary_photos').select('*').order('created_at', { ascending: false })]);
  const list = res.data || [];
  const ents = await photoOwners(list);
  const uf = await photoUrls(list); const urls = Object.fromEntries(list.map((p) => [p.id, uf(p)]));
  const sel = new Set();
  shell(`
    <div class="page-head"><h1>أرشيف الصور</h1></div>
    <main class="main">
      <div class="card">${quotaHtml(q)}${list.length ? '<button class="btn small sec" id="phold" style="width:100%;margin-top:10px">تنزيل الصور الأقدم أو حذفها</button>' : ''}</div>
      <div class="hint" id="selhint">اضغط على الصورة لعرضها، أو علّم على أكثر من صورة ثم اختر «تنزيل» أو «حذف».</div>
      ${list.length ? `<div class="archgrid">${list.map((p) => { const e = ents[p.entry_id || p.item_id]; return `<div class="arch"><div class="ph"><img src="${urls[p.id] || ''}" data-open="${p.id}" alt="صورة" loading="lazy"><label class="pick" aria-label="تحديد"><input type="checkbox" data-pick="${p.id}"></label></div><span class="cap">${e ? esc(e.text) : ''}</span><span class="cap d">${e ? fmtDayMonth.format(fromIso(e.day)) + ' ' + e.day.slice(0, 4) : ''}</span></div>`; }).join('')}</div>` : '<div class="empty">لا توجد صور بعد. أضف صورة من شاشة أي حدث.</div>'}
    </main>`, { actions: [['phback', 'رجوع'], ['phdown', 'تنزيل (0)'], ['phdel', 'حذف (0)', 'warn']] });
  const upd = () => { const b = $('#phdel'); b.textContent = `حذف (${sel.size})`; const w = $('#phdown'); w.textContent = `تنزيل (${sel.size})`; b.disabled = w.disabled = !sel.size; };
  const ho = $('#phold'); if (ho) ho.onclick = () => openPhotoLimit(() => render()).catch((e) => toast(e.message));
  $('#phdown').onclick = async () => { const w = $('#phdown'); w.disabled = true; try { await downloadPhotos(list.filter((p) => sel.has(p.id)), toast); toast('بدأ حفظ الصور على جهازك ✓'); } catch (e) { toast(e.message); } upd(); };
  upd();
  $('#phback').onclick = () => go('settings');
  const delIds = async (idsToDel) => {
    const ps = list.filter((p) => idsToDel.includes(p.id));
    if (!confirm(`حذف ${ps.length} ${ps.length === 1 ? 'صورة' : 'صور'} نهائيًا؟ لا يمكن التراجع.`)) return false;
    await deletePhotos(ps); toast(`تم حذف ${ps.length} ${ps.length === 1 ? 'صورة' : 'صور'} ✓`); render(); return true;
  };
  $('#phdel').onclick = () => sel.size && delIds([...sel]);
  app().querySelectorAll('[data-pick]').forEach((c) => c.onchange = () => { c.checked ? sel.add(c.dataset.pick) : sel.delete(c.dataset.pick); c.closest('.arch').classList.toggle('on', c.checked); upd(); });
  app().querySelectorAll('[data-open]').forEach((im) => im.onclick = () => {
    const p = list.find((x) => x.id === im.dataset.open); const e = ents[p.entry_id || p.item_id];
    const d = document.createElement('div'); d.className = 'phview';
    d.innerHTML = `<img src="${urls[p.id]}" alt="صورة">${e ? `<div style="color:#fff;font-weight:700;text-align:center">${esc(e.text)} — ${fmtFull.format(fromIso(e.day))}</div>` : ''}<div class="btns" style="width:100%;max-width:420px"><button class="btn sec" data-x="down">تنزيل</button><button class="btn warn" data-x="del">حذف</button>${e ? `<button class="btn sec" data-x="ent">${e.item ? 'فتح البند' : 'فتح الحدث'}</button>` : ''}<button class="btn sec" data-x="close">إغلاق</button></div>`;
    d.onclick = async (ev) => { const x = ev.target.dataset?.x; if (ev.target === d || x === 'close') d.remove(); else if (x === 'down') downloadPhotos([p]).catch((er) => toast(er.message)); else if (x === 'del') { if (await delIds([p.id])) d.remove(); } else if (x === 'ent') { d.remove(); e.item ? openItem(e.item) : openEntry(e); } };
    document.body.appendChild(d);
  });
}
/* ---- تنزيل الصور في ملف ZIP واحد (الصور مضغوطة أصلًا، فتُحفظ كما هي) ---- */
const CRCT = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {
  const parts = [], dir = []; let off = 0, dl = 0;
  for (const { name, data, date } of files) {
    const nm = new TextEncoder().encode(name), crc = crc32(data);
    const tm = (date.getHours() << 11) | (date.getMinutes() << 5), dt = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, tm, true); v.setUint16(o + 8, dt, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, nm.length, true); };
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); common(h, 4);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); common(c, 6); c.setUint32(42, off, true);
    parts.push(h.buffer, nm, data); dir.push(c.buffer, nm); off += 30 + nm.length + data.length; dl += 46 + nm.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
/* الحدث أو البند صاحب كل صورة */
async function photoOwners(list) {
  const own = {}; const ids = [...new Set(list.map((p) => p.entry_id).filter(Boolean))];
  for (let k = 0; k < ids.length; k += 150) for (const e of (await sb.from('diary_entries').select('*').in('id', ids.slice(k, k + 150))).data || []) own[e.id] = e;
  for (const p of list) if (p.item_id) { const x = S.items.find((y) => y.id === p.item_id); if (x) own[p.item_id] = { item: x, text: x.title, day: iso(new Date(x.created_at)) }; }
  return own;
}
async function downloadPhotos(ps, say = () => {}) {
  const own = await photoOwners(ps), url = await photoUrls(ps); const files = [], used = new Set();
  for (const p of ps) {
    say(`جارٍ التنزيل… ${files.length + 1} من ${ps.length}`);
    const u = url(p); const r = u && await fetch(u).catch(() => null); if (!r?.ok) throw new Error('تعذّر تنزيل إحدى الصور. تأكد من الإنترنت وحاول مرة أخرى.');
    const e = own[p.entry_id || p.item_id]; const day = e?.day || iso(new Date(p.created_at));
    const base = `${day} ${(e?.text || 'صورة').replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim()}`;
    let n = 1, name = base + '.jpg'; while (used.has(name)) name = `${base} (${++n}).jpg`; used.add(name);
    files.push({ name, data: new Uint8Array(await r.arrayBuffer()), date: fromIso(day) });
  }
  if (files.length === 1) saveBlob(new Blob([files[0].data], { type: 'image/jpeg' }), files[0].name);
  else saveBlob(zipStore(files), `صور دفتر الأيام ${todayIso()}.zip`);
}
async function deletePhotos(ps) {
  await OFF.removeFiles(PH_BUCKET, ps.map((p) => p.path));
  must(await sb.from('diary_photos').delete().in('id', ps.map((p) => p.id))); S.photoCount = {};
}
const nPh = (n, gen) => n === 1 ? 'صورة واحدة' : n === 2 ? (gen ? 'صورتين' : 'صورتان') : n <= 10 ? `${n} صور` : `${n} صورة`;
/* امتلأ الحد: المستخدم يختار تنزيل الأقدم على جهازه ثم حذفها، أو حذفها مباشرة. تُفتح فوق نافذة الحدث فلا يضيع ما كتبه */
async function openPhotoLimit(onDeleted, need = 1) {
  const all = must(await sb.from('diary_photos').select('*').order('created_at')) || []; if (!all.length || document.querySelector('.phlimit')) return;
  const [own, url] = [await photoOwners(all), await photoUrls(all.slice(0, 20))];
  const opts = [...new Set([5, 10, 20, all.length - PH_TOTAL + need].filter((n) => n >= Math.max(1, all.length - PH_TOTAL + need) && n <= all.length))].sort((a, b) => a - b); if (!opts.length) opts.push(all.length);
  let n = opts[0], got = 0;
  const d = document.createElement('div'); d.className = 'alarm phlimit'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  const close = () => { d.remove(); dropEntry(); };
  const draw = () => {
    const ps = all.slice(0, n); const day = (p) => { const e = own[p.entry_id || p.item_id]; return fromIso(e?.day || iso(new Date(p.created_at))); };
    d.innerHTML = `<div class="box"><h2>${all.length >= PH_TOTAL ? `اكتملت الصور المتاحة (${PH_TOTAL})` : 'الصور الأقدم'}</h2>
      <p class="hint" style="margin:0">لإضافة صور جديدة، أفسح مكانًا بالصور الأقدم: نزّلها على جهازك ثم احذفها من الدفتر، أو احذفها مباشرة. ما كتبته في اليوميات يبقى كما هو.</p>
      <div class="chips">${opts.map((o) => `<button type="button" class="chip ${o === n ? 'on' : ''}" data-n="${o}">أقدم ${nPh(o, 1)}</button>`).join('')}</div>
      <div class="phgrid">${ps.slice(0, 8).map((p) => `<div class="ph"><img src="${url(p)}" alt="${esc(own[p.entry_id || p.item_id]?.text || 'صورة')}"></div>`).join('')}</div>
      <div class="hint">${n > 8 ? `وغيرها (${n - 8}). ` : ''}أحدثها من يوم ${fmtDayMonth.format(day(ps[n - 1]))} ${day(ps[n - 1]).getFullYear()}.</div>
      <div class="hint" id="pls" role="status" aria-live="polite">${got === n ? '<b>✓ بدأ حفظ الصور على جهازك. تأكد من وجود الملف في التنزيلات قبل الحذف.</b>' : ''}</div>
      ${got === n ? `<button type="button" class="btn warn" data-x="del">الملف عندي، احذف ${nPh(n, 1)}</button><button type="button" class="btn sec" data-x="down">تنزيلها مرة أخرى</button>`
    : `<button type="button" class="btn" data-x="down">تنزيلها على جهازي</button><button type="button" class="btn warn" data-x="del">حذفها بدون تنزيل</button>`}
      <button type="button" class="btn sec" data-x="close">ليس الآن</button></div>`;
  };
  d.onclick = async (ev) => {
    const b = ev.target.closest('button'); if (!b) return; const x = b.dataset.x; const ps = all.slice(0, n);
    if (b.dataset.n) { n = +b.dataset.n; return draw(); } if (x === 'close') return close();
    const lock = (v) => d.querySelectorAll('button').forEach((y) => { y.disabled = v; });
    try {
      if (x === 'down') { lock(true); await downloadPhotos(ps, (t) => { d.querySelector('#pls').textContent = t; }); got = n; draw(); }
      if (x === 'del') { if (!confirm(`حذف أقدم ${nPh(n, 1)} نهائيًا من الدفتر؟ لا يمكن التراجع.`)) return; lock(true); await deletePhotos(ps); close(); toast(`حُذفت ${nPh(n)} ✓`); onDeleted?.(ps.map((p) => p.id)); }
    } catch (e) { lock(false); d.querySelector('#pls').textContent = e.message; }
  };
  draw(); ensureEntry(); document.body.appendChild(d); d.querySelector('[data-x=down]').focus();
}
function photoEditor(entryId, fk = 'entry_id') {
  let cur = [], add = [], drop = [], left = null;
  const room = (e, need = 1) => openPhotoLimit(async (ids) => { cur = cur.filter((p) => !ids.includes(p.id)); drop = drop.filter((i) => !ids.includes(i)); left = (await photoQuota()).left; if ($('#phg')) draw(); }, need + add.length - drop.length).catch((er) => toast(er.message));
  photoQuota().then((q) => { left = q.left; if ($('#phg')) draw(); });
  const draw = () => {
    const n = cur.length - drop.length + add.length;
    const rem = left == null ? null : left - add.length + drop.length;
    const qi = $('#phq'); if (qi) qi.innerHTML = rem == null ? '' : rem <= 0 ? `<span style="color:#B3261E;font-weight:700">وصلت إلى الحد الأقصى (${PH_TOTAL} صورة).</span> <button type="button" class="linkbtn" id="phgo">نزّل الصور الأقدم أو احذفها</button>` : `متاح لك ${rem} صورة من ${PH_TOTAL}${rem <= 10 ? ' — <button type="button" class="linkbtn" id="phgo">تنزيل الأقدم أو حذفها</button>' : ''}`;
    const g = $('#phgo'); if (g) g.onclick = room;
    $('#phg').innerHTML = cur.filter((p) => !drop.includes(p.id)).map((p) => `<div class="ph"><img src="${p.url || ''}" data-view="${p.url || ''}" alt="صورة"><button type="button" data-drop="${p.id}" aria-label="حذف الصورة">×</button></div>`).join('')
      + add.map((a, i) => `<div class="ph"><img src="${a.url}" data-view="${a.url}" alt="صورة جديدة"><button type="button" data-undo="${i}" aria-label="إزالة">×</button></div>`).join('')
      + (n < PH_PER_ENTRY ? `<button type="button" class="ph addph" id="phadd">＋<span>صورة</span></button>` : '');
    $('#phg').querySelectorAll('[data-drop]').forEach((b) => b.onclick = () => { drop.push(b.dataset.drop); draw(); });
    $('#phg').querySelectorAll('[data-undo]').forEach((b) => b.onclick = () => { add.splice(+b.dataset.undo, 1); draw(); });
    $('#phg').querySelectorAll('[data-view]').forEach((b) => b.onclick = () => b.dataset.view && viewPhoto(b.dataset.view));
    const a = $('#phadd'); if (a) a.onclick = () => rem != null && rem <= 0 ? room() : $('#phf').click();
  };
  $('#phf').onchange = async (ev) => {
    const files = [...ev.target.files]; ev.target.value = '';
    for (const f of files) {
      if (cur.length - drop.length + add.length >= PH_PER_ENTRY) { toast(`الحد الأقصى ${PH_PER_ENTRY} صور للحدث`); break; }
      if (left != null && left - add.length + drop.length <= 0) { room(null, files.length - files.indexOf(f)); break; }
      try { const blob = await compressImage(f); add.push({ blob, url: URL.createObjectURL(blob) }); draw(); } catch (e) { toast(e.message); }
    }
  };
  if (entryId) sb.from('diary_photos').select('*').eq(fk, entryId).order('created_at').then(async ({ data }) => {
    cur = data || []; if (cur.length) { const u = await photoUrls(cur); for (const p of cur) p.url = u(p); } if ($('#phg')) draw();
  }); else draw();
  return {
    async save(id) {
      if (drop.length) { const ps = cur.filter((p) => drop.includes(p.id)); await OFF.removeFiles(PH_BUCKET, ps.map((p) => p.path)); must(await sb.from('diary_photos').delete().in('id', drop)); }
      if (add.length) {
        const total = (await sb.from('diary_photos').select('id', { count: 'exact', head: true })).count || 0;
        if (total + add.length > PH_TOTAL) throw new Error(`وصلت إلى الحد الأقصى (${PH_TOTAL} صورة). نزّل الصور الأقدم أو احذفها أولًا`);
        for (const a of add) {
          const path = `${S.user.id}/${id}/${crypto.randomUUID()}.jpg`;
          await OFF.savePhoto(PH_BUCKET, path, a.blob, { [fk]: id });
        }
      }
      if (S.photoCount) S.photoCount[id] = cur.length - drop.length + add.length;
      if (add.length && left != null) { const r = left - add.length + drop.length; if (r <= 10) setTimeout(() => toast(r <= 0 ? `وصلت إلى الحد الأقصى (${PH_TOTAL} صورة)` : `تنبيه: متبقٍ لك ${r} صورة فقط من ${PH_TOTAL}`), 1500); }
    },
    async removeAll() { if (cur.length) await OFF.removeFiles(PH_BUCKET, cur.map((p) => p.path)); },
  };
}

function openPlace() {
  const cur = (S._places || []);
  let pick = cur.map((e) => e.text);
  const all = [...new Set([...S.places, ...pick])];
  sheet(`<h2>أين كنت ${S.day === todayIso() ? 'اليوم' : 'في هذا اليوم'}؟</h2>
    <p class="hint" style="margin:0">اختر مكانًا أو أكثر.</p>
    <div class="chips" id="plc"></div>
    <div class="field"><label for="plx">أو أضف مكانًا / تنقّلًا</label><div style="display:flex;gap:8px"><input class="input" id="plx" placeholder="مثال: القاهرة - مواصلات"><button class="btn sec" id="pladd" style="flex-shrink:0">إضافة</button></div></div>
    <div class="sheet-actions"><div class="btns"><button class="btn" id="ok">حفظ</button><button class="btn sec" id="cancel">إلغاء</button></div></div>`, (close) => {
    const draw = () => { $('#plc').innerHTML = chipsHtml(all.map((p) => [p, p]), pick, 'pl'); document.querySelectorAll('[data-pl]').forEach((b) => b.onclick = () => { const v = b.dataset.pl; pick = pick.includes(v) ? pick.filter((x) => x !== v) : [...pick, v]; draw(); }); };
    draw();
    $('#pladd').onclick = () => { const v = nh($('#plx').value.trim()); if (!v) return; if (!all.includes(v)) all.push(v); if (!pick.includes(v)) pick.push(v); $('#plx').value = ''; draw(); };
    $('#cancel').onclick = close;
    $('#ok').onclick = async () => {
      const v = nh($('#plx').value.trim()); if (v && !pick.includes(v)) pick.push(v);
      const del = cur.filter((e) => !pick.includes(e.text)).map((e) => e.id);
      const add = pick.filter((p) => !cur.some((e) => e.text === p)).map((p, i) => ({ day: S.day, category: 'place', text: p, ord: i }));
      if (del.length) must(await sb.from('diary_entries').delete().in('id', del));
      if (add.length) must(await sb.from('diary_entries').insert(add));
      close(); toast('تم الحفظ'); render();
    };
  });
}

async function openEntry(e = {}) {
  const isNew = !e.id;
  if (isNew && (e.day || S.day) > todayIso()) return openEvent(null, { day: e.day || S.day, category: e.category }); let sel = e.category || 'note'; let people = [...(e.people || [])];
  const sugs = await loadSugs().catch(() => ({}));
  let timed = !!e.at_time; const d0 = fromIso(e.day || S.day); const [h0, m0] = timed ? e.at_time.split(':').map(Number) : [new Date().getHours(), new Date().getMinutes()]; d0.setHours(h0, m0, 0, 0);
  sheet(`<h2>${isNew ? 'حدث جديد' : 'تعديل الحدث'}</h2>
    <div class="hint" id="exd"></div>
    <div class="field"><label for="tx">الحدث</label><div class="withmic"><input class="input" id="tx" value="${esc(e.text || '')}" autocomplete="off">${micBtn('tx')}</div><div class="sugs" id="sg"></div></div>
    ${dtpHtml(d0, true)}
    <div class="field"><label for="am">مبلغ (جنيه)</label><input class="input" id="am" type="number" inputmode="decimal" min="0" step="0.01" value="${e.amount ?? ''}"></div>
    <div class="field"><label for="nt">ملاحظة</label><div class="withmic"><textarea class="input" id="nt">${esc(e.note || '')}</textarea>${micBtn('nt')}</div></div>
    <div class="field"><span class="lbl">الصور (حتى ${PH_PER_ENTRY} صور للحدث)</span><div class="phgrid" id="phg"></div><div class="hint" id="phq"></div><input type="file" id="phf" accept="image/*" multiple hidden></div>
    <div class="sheet-actions"><div class="btns"><button class="btn" id="ok">حفظ</button>${isNew ? '' : '<button class="btn warn" id="del">حذف</button>'}<button class="btn sec" id="cancel">إلغاء</button></div></div>`, (close) => {
    const drawSugs = () => {
      const q = $('#tx').value.trim(); const pool = sel === 'place' ? (sugs.place || []) : [...new Set(Object.entries(sugs).filter(([k]) => k !== 'place').flatMap(([, v]) => v.slice(0, 40)))]; const list = pool.filter((t) => !q || t.includes(q)).slice(0, 6);
      $('#sg').innerHTML = list.map((t) => `<button type="button" class="sug" data-s="${esc(t)}">${esc(t)}</button>`).join('');
      $('#sg').querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { $('#tx').value = b.dataset.s; drawSugs(); });
    };
    drawSugs();
    $('#tx').oninput = drawSugs; bindMics();
    // الوقت اختياري: الساعة تظهر بزر «إضافة وقت» وتُلغى بزر «بدون وقت»
    const drawTime = () => { $('#etw').hidden = !timed; $('#eta').hidden = timed; };
    bindDtp(d0, () => { const d = fromIso($('#ed').value); $('#exd').textContent = `${fmtFull.format(d)} — ${hijri(d)}`; });
    $('#eta').onclick = () => { timed = true; drawTime(); }; $('#etx').onclick = () => { timed = false; drawTime(); }; drawTime();
    const ph = photoEditor(e.id);
    $('#cancel').onclick = close;
    const del = $('#del'); if (del) del.onclick = async () => { if (!confirm('حذف هذا الحدث؟')) return; await ph.removeAll(); must(await sb.from('diary_entries').delete().eq('id', e.id)); close(); toast('تم الحذف'); render(); };
    $('#ok').onclick = async () => {
      const text = nh($('#tx').value.trim()); if (!text) { $('#tx').focus(); toast('اكتب الحدث أولًا'); return; }
      const am = $('#am').value; const row = { day: $('#ed').value || S.day, category: sel, text, people: S.people.filter((p) => text.includes(p)), at_time: timed ? $('#eh').value : null, amount: am === '' ? null : +am, note: nh($('#nt').value.trim()) || null, updated_at: new Date().toISOString() };
      $('#ok').disabled = true; let id = e.id;
      if (isNew) id = must(await sb.from('diary_entries').insert({ ...row, ord: 10 }).select('id'))[0].id; else must(await sb.from('diary_entries').update(row).eq('id', e.id));
      try { await ph.save(id); } catch (err) { toast('حُفظ الحدث، لكن تعذّر حفظ بعض الصور: ' + err.message); }
      if (S.sugs) { (S.sugs[sel] ||= []); if (!S.sugs[sel].includes(text)) S.sugs[sel].unshift(text); }
      close(); toast('تم الحفظ'); render();
    };
  });
}

/* اختيار التاريخ والوقت بأزرار كبيرة داخل الصفحة، بدل نافذة الهاتف اللي كانت بتطلع مقصوصة وأزرارها مش باينة.
   القيم بتتحفظ في #ed (YYYY-MM-DD) و#eh (HH:MM) زي الأول. */
const DTI = {
  prev: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};
// entry = true لتسجيل حدث: الوقت اختياري، والاختصارات للأيام الماضية
function dtpHtml(d, entry = false) {
  return `<div class="dtp">
    <span class="lbl">${DTI.cal} التاريخ</span>
    <div class="dtp-row"><button type="button" class="dtp-ib" data-step="day:-1" aria-label="اليوم السابق">${DTI.prev}</button><b class="dtp-date" id="edl" aria-live="polite"></b><button type="button" class="dtp-ib" data-step="day:1" aria-label="اليوم التالي">${DTI.next}</button></div>
    <div class="chips dtp-quick"><button type="button" class="chip" data-jump="0">اليوم</button>${entry ? '<button type="button" class="chip" data-jump="-1">أمس</button><button type="button" class="chip" data-step="day:-7">− أسبوع</button>' : '<button type="button" class="chip" data-jump="1">غدًا</button><button type="button" class="chip" data-step="day:7">+ أسبوع</button>'}<button type="button" class="chip" data-step="month:1">+ شهر</button><button type="button" class="chip" data-step="month:-1">− شهر</button></div>
    ${entry ? `<button type="button" class="btn small sec dtp-add" id="eta">${DTI.clock} إضافة وقت (اختياري)</button>` : ''}
    <div id="etw" class="dtp-timewrap">
      <span class="lbl">${DTI.clock} الوقت</span>
      <div class="dtp-time" dir="ltr">
        <div class="dtp-col"><button type="button" class="dtp-ib" data-step="hour:1" aria-label="ساعة أكثر">${DTI.up}</button><b id="ehh" class="dtp-num"></b><button type="button" class="dtp-ib" data-step="hour:-1" aria-label="ساعة أقل">${DTI.down}</button></div>
        <b class="dtp-colon">:</b>
        <div class="dtp-col"><button type="button" class="dtp-ib" data-step="min:1" aria-label="دقيقة أكثر">${DTI.up}</button><b id="emm" class="dtp-num"></b><button type="button" class="dtp-ib" data-step="min:-1" aria-label="دقيقة أقل">${DTI.down}</button></div>
        <div class="dtp-ampm" dir="rtl"><button type="button" class="chip" data-ampm="am">صباحًا</button><button type="button" class="chip" data-ampm="pm">مساءً</button></div>
      </div>
      <div class="chips dtp-quick"><button type="button" class="chip" data-step="min:-5">− 5 د</button><button type="button" class="chip" data-step="min:5">+ 5 د</button><button type="button" class="chip" data-step="min:15">+ ربع ساعة</button>${entry ? '<button type="button" class="chip" data-clock="1">الآن</button><button type="button" class="chip" id="etx">بدون وقت</button>' : '<button type="button" class="chip" data-now="1">بعد 5 دقائق من الآن</button>'}</div>
    </div>
    <input type="hidden" id="ed" value="${iso(d)}"><input type="hidden" id="eh" value="${pad(d.getHours())}:${pad(d.getMinutes())}">
  </div>`;
}
function bindDtp(d0, onChange) {
  const d = new Date(d0); d.setSeconds(0, 0);
  const show = () => {
    $('#ed').value = iso(d); $('#eh').value = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    $('#edl').textContent = fmtFull.format(d);
    const h = d.getHours() % 12 || 12; $('#ehh').textContent = pad(h); $('#emm').textContent = pad(d.getMinutes());
    document.querySelectorAll('[data-ampm]').forEach((b) => b.classList.toggle('on', (b.dataset.ampm === 'pm') === (d.getHours() >= 12)));
    onChange();
  };
  const step = (what) => {
    const [k, n] = what.split(':'); const v = +n;
    if (k === 'day') d.setDate(d.getDate() + v);
    else if (k === 'month') { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + v); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    else if (k === 'hour') d.setHours((d.getHours() + v + 24) % 24); // يلف على نفس اليوم
    else if (k === 'min') { const m = d.getHours() * 60 + d.getMinutes() + v; const w = ((m % 1440) + 1440) % 1440; d.setHours(Math.floor(w / 60), w % 60); }
    show();
  };
  // الضغط المستمر على السهم بيكرر الخطوة ويسرّع
  document.querySelectorAll('.dtp [data-step]').forEach((b) => {
    let t = null; const stop = () => { clearTimeout(t); t = null; };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); step(b.dataset.step); let delay = 450; const rep = () => { step(b.dataset.step); delay = Math.max(60, delay * 0.8); t = setTimeout(rep, delay); }; t = setTimeout(rep, delay); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(b.dataset.step); } });
  });
  document.querySelectorAll('.dtp [data-jump]').forEach((b) => b.onclick = () => { const t = addDays(new Date(), +b.dataset.jump); d.setFullYear(t.getFullYear(), t.getMonth(), t.getDate()); show(); });
  document.querySelectorAll('.dtp [data-ampm]').forEach((b) => b.onclick = () => { const pm = b.dataset.ampm === 'pm'; const h = d.getHours(); if (pm && h < 12) d.setHours(h + 12); if (!pm && h >= 12) d.setHours(h - 12); show(); });
  const clock = $('.dtp [data-clock]'); if (clock) clock.onclick = () => { const t = new Date(); d.setHours(t.getHours(), t.getMinutes()); show(); }; // الوقت فقط، واليوم كما هو
  const now = $('.dtp [data-now]'); if (now) now.onclick = () => { const t = new Date(Date.now() + 5 * 60000); t.setSeconds(0, 0); d.setTime(+t); show(); };
  show();
}
function openEvent(ev = null, preset = {}) {
  const isNew = !ev; const base = ev ? new Date(ev.starts_at) : (() => { const d = fromIso(preset.day || (S.view === 'calendar' ? todayIso() : S.day)); d.setHours(10, 0, 0, 0); if (d < new Date()) { const t = addDays(new Date(), 1); t.setHours(10, 0, 0, 0); return t; } return d; })();
  let sel = ev?.category || preset.category || 'note'; let rem = [...(ev?.remind_minutes || [1440])]; let rep = ev?.repeat || 'none'; let allDay = !!ev?.all_day; let modes = [...(ev?.alert_modes || ['sound', 'vibrate', 'text'])];
  sheet(`<h2>${isNew ? 'موعد جديد' : 'تعديل الموعد'}</h2>
    <div class="field"><label for="et">العنوان</label><div class="withmic"><input class="input" id="et" value="${esc(ev?.title || preset.title || '')}" placeholder="مثال: كشف أسنان — عين شمس التخصصي">${micBtn('et')}</div></div>
    ${dtpHtml(base)}
    <div class="hint" id="ehj"></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:calc(14px*var(--fs))"><input type="checkbox" id="ead" ${allDay ? 'checked' : ''} style="width:20px;height:20px"> طوال اليوم (بدون وقت)</label>
    <div class="field"><span class="lbl">التذكير</span><div class="schedule"><div>📅 <b>قبلها بيوم:</b> تنبيهان (10 صباحًا و8 مساءً) حتى تختار «${KNOW}»</div><div>⏰ <b>يوم الموعد:</b> كل ساعتين قبل الموعد حتى تختار «${KNOW}»</div><div>🔔 <b>بعد الموعد:</b> كل ساعة حتى تختار «تم»</div></div></div>
    <div class="field"><span class="lbl">طريقة التنبيه</span><div class="chips" id="am"></div></div>
    <div class="field"><span class="lbl">التكرار</span><div class="chips" id="rp"></div><input class="input" id="rn" type="number" min="1" placeholder="كل كم؟" value="${ev?.repeat_every || ''}" style="display:none"></div>
    <div class="row2"><div class="field"><label for="ep">المكان</label><input class="input" id="ep" value="${esc(ev?.place || '')}" list="plist"><datalist id="plist">${S.places.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></div><div></div></div>
    <div class="field"><label for="en">ملاحظة</label><textarea class="input" id="en">${esc(ev?.note || '')}</textarea></div>
    <div class="sheet-actions"><div class="btns"><button class="btn" id="ok">حفظ الموعد</button><button class="btn sec" id="cancel">إلغاء</button></div>
    ${isNew ? '' : `<div class="btns"><a class="btn small sec" style="display:flex;align-items:center;justify-content:center;text-decoration:none" target="_blank" rel="noopener" href="${gcalLink(ev)}">أضف إلى تقويم Google</a><button class="btn small warn" id="del">حذف</button></div>`}</div>`, (close) => {
    const hj = () => { const v = $('#ed').value; if (v) $('#ehj').textContent = 'الموافق: ' + fmtFull.format(fromIso(v)) + ' — ' + hijri(fromIso(v)); };
    bindDtp(base, hj); bindMics();
    const draw = () => {
      $('#rp').innerHTML = chipsHtml(REPEAT, [rep], 'rp');
      $('#rn').style.display = rep === 'every_n_days' || rep === 'monthly' ? '' : 'none'; $('#rn').placeholder = rep === 'monthly' ? 'كل كم شهر؟ (1 = كل شهر)' : 'كل كم يوم؟';
      $('#am').innerHTML = chipsHtml(ALERTS, modes, 'amd');
      document.querySelectorAll('[data-amd]').forEach((b) => b.onclick = () => { const m = b.dataset.amd; modes = modes.includes(m) ? modes.filter((x) => x !== m) : [...modes, m]; if (!modes.length) modes = ['text']; draw(); });
      $('#eh').disabled = $('#ead').checked; $('#etw').hidden = $('#ead').checked;
      document.querySelectorAll('[data-rp]').forEach((b) => b.onclick = () => { rep = b.dataset.rp; draw(); });
    };
    $('#ead').onchange = draw; draw();
    $('#cancel').onclick = close;
    const del = $('#del'); if (del) del.onclick = async () => { if (!confirm('حذف هذا الموعد؟')) return; must(await sb.from('diary_events').delete().eq('id', ev.id)); S.events = S.events.filter((x) => x.id !== ev.id); close(); toast('تم الحذف'); render(); };
    $('#ok').onclick = async () => {
      const title = nh($('#et').value.trim()); if (!title) { $('#et').focus(); toast('اكتب عنوان الموعد'); return; }
      const ad = $('#ead').checked; const [y, mo, da] = $('#ed').value.split('-').map(Number); const [hh, mm] = ad ? [9, 0] : ($('#eh').value || '10:00').split(':').map(Number);
      const row = { title, category: sel, starts_at: new Date(y, mo - 1, da, hh, mm).toISOString(), all_day: ad, remind_minutes: rem, repeat: rep, repeat_every: rep === 'every_n_days' ? +$('#rn').value || 7 : rep === 'monthly' ? +$('#rn').value || 1 : null, alert_modes: modes, place: nh($('#ep').value.trim()) || null, note: nh($('#en').value.trim()) || null, done: false };
      if (isNew) { const r = must(await sb.from('diary_events').insert(row).select())[0]; S.events.push(r); }
      else { must(await sb.from('diary_events').update(row).eq('id', ev.id)); Object.assign(ev, row); }
      S.events.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
      close(); toast('تم حفظ الموعد'); pushStatus().then((st) => { if (st === 'off') enablePush().catch(() => {}); }).catch(() => {});
      render();
    };
  });
}


/* المكان المعتاد: يُسجَّل تلقائيًا لكل يوم فات بدون مكان، حتى اليوم */
async function backfillPlace() {
  const place = S.settings.default_place; if (!place) return;
  const today = todayIso();
  const last = must(await sb.from('diary_entries').select('day').eq('category', 'place').lte('day', today).order('day', { ascending: false }).limit(1)) || [];
  let start = last.length ? addDays(fromIso(last[0].day), 1) : fromIso(today);
  const min = addDays(fromIso(today), -60); if (start < min) start = min;
  const rows = [];
  for (let d = start; iso(d) <= today; d = addDays(d, 1)) rows.push({ day: iso(d), category: 'place', text: place, ord: 0, source: 'auto' });
  if (rows.length) must(await sb.from('diary_entries').insert(rows));
}


/* رسالة على الشاشة: قبل الموعد بيوم وفي يومه حتى «عُلِم»، وبعده كل ساعة حتى «تم» */
const snoozes = () => { try { return JSON.parse(localStorage.getItem('diary_snooze') || '{}'); } catch (e) { return {}; } };
function snooze(key, ms) { const m = snoozes(); m[key] = Date.now() + ms; for (const k in m) if (m[k] < Date.now() - 864e5) delete m[k]; try { localStorage.setItem('diary_snooze', JSON.stringify(m)); } catch (e) {} }
let alarmOpen = false;
async function checkAlarms() {
  if (!S.user || alarmOpen) return;
  const now = new Date(), H = now.getHours(), nagOn = S.settings.data?.nag !== false;
  const { data } = await sb.from('diary_occ').select('*').gte('occurrence_at', new Date(+now - 7 * 864e5).toISOString()).lte('occurrence_at', addDays(now, 2.2).toISOString());
  const occ = {}; for (const o of data || []) occ[o.event_id + '|' + new Date(o.occurrence_at).toISOString()] = o;
  const sn = snoozes(); const items = [];
  // بعد الموعد
  for (const o of data || []) {
    if (o.done || new Date(o.occurrence_at) > now) continue;
    const ev = S.events.find((e) => e.id === o.event_id); if (!ev || (ev.done && ev.repeat === 'none')) continue;
    const key = o.event_id + '|' + new Date(o.occurrence_at).toISOString();
    if (!(sn[key + '|done'] > Date.now()) && (nagOn || !o.last_nag)) items.push({ kind: 'done', ev, at: new Date(o.occurrence_at), key, o });
  }
  // قبل الموعد
  const t0 = new Date(now); t0.setHours(0, 0, 0, 0);
  for (const u of upcoming(2.2, 0)) {
    if (u.past) continue; const key = u.ev.id + '|' + u.at.toISOString(); const o = occ[key] || {};
    if (o.done) continue;
    const d0 = new Date(u.at); d0.setHours(0, 0, 0, 0); const n = Math.round((d0 - t0) / 864e5);
    if (n === 1 && H >= 10 && !o.known_eve && !(sn[key + '|eve'] > Date.now())) items.push({ kind: 'eve', ev: u.ev, at: u.at, key });
    else if (n === 0 && !u.ev.all_day && nagOn && !o.known && !(sn[key + '|day'] > Date.now())) items.push({ kind: 'day', ev: u.ev, at: u.at, key });
  }
  if (!items.length) return;
  alarmOpen = true; localAlert(items[0].ev.alert_modes);
  const root = document.createElement('div'); root.className = 'alarm'; root.setAttribute('role', 'alertdialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'alarm-t');
  const head = { done: 'لم يُسجَّل «تم» بعد', day: 'موعد اليوم', eve: 'موعد غدًا' };
  const later = { done: 3600e3, day: 2 * 3600e3, eve: 0 };
  const close = () => { root.remove(); alarmOpen = false; };
  const draw = () => {
    const allPre = items.every((x) => x.kind !== 'done');
    root.innerHTML = `<div class="box"><h2 id="alarm-t">${ICON.bell} ${allPre ? 'تنبيه بموعد قادم' : 'حان الموعد'}</h2>
      ${items.map((x, i) => `<div class="item"><span class="k">${head[x.kind]}</span><b>${esc(x.ev.title)}</b><span>${fmtFull.format(x.at)}${x.ev.all_day ? '' : ' — ' + fmtTime.format(x.at)} · ${relLabel(x.at)}</span>
        <div class="btns">${x.kind === 'done' ? `<button class="btn" data-adone="${i}">تم ✓</button><button class="btn sec" data-alog="${i}">تم وسجّله في يومياتي</button>` : `<button class="btn" data-aknow="${i}">${KNOW}</button>`}</div></div>`).join('')}
      <button class="btn sec" id="alater">لاحقًا</button></div>`;
    const drop = (i) => { items.splice(i, 1); if (items.length) draw(); else { close(); render(); } };
    root.querySelectorAll('[data-adone],[data-alog]').forEach((b) => b.onclick = async () => {
      const i = +(b.dataset.adone ?? b.dataset.alog); const x = items[i]; const log = 'alog' in b.dataset;
      must(await sb.from('diary_occ').update({ done: true, done_at: new Date().toISOString() }).eq('event_id', x.o.event_id).eq('occurrence_at', x.o.occurrence_at));
      if (x.ev.repeat === 'none') { must(await sb.from('diary_events').update({ done: true }).eq('id', x.ev.id)); x.ev.done = true; }
      if (log) must(await sb.from('diary_entries').insert({ day: iso(x.at), at_time: x.ev.all_day ? null : `${pad(x.at.getHours())}:${pad(x.at.getMinutes())}`, category: x.ev.category, text: x.ev.title, note: x.ev.note, event_id: x.ev.id }));
      toast(log ? 'تم وسُجِّل في يومياتك' : 'تم ✓'); drop(i);
    });
    root.querySelectorAll('[data-aknow]').forEach((b) => b.onclick = async () => {
      const x = items[+b.dataset.aknow];
      must(await sb.from('diary_occ').upsert({ event_id: x.ev.id, occurrence_at: x.at.toISOString(), ...(x.kind === 'eve' ? { known_eve: true } : { known: true, known_eve: true }) }, { onConflict: 'event_id,occurrence_at' }));
      toast(KNOW + ' ✓'); drop(+b.dataset.aknow);
    });
    root.querySelector('#alater').onclick = () => {
      for (const x of items) { let ms = later[x.kind]; if (x.kind === 'eve') { const n = new Date(); const t = new Date(n); t.setHours(n.getHours() < 20 ? 20 : 24, 0, 0, 0); ms = t - n; } snooze(x.key + '|' + x.kind, ms); }
      close();
    };
    root.querySelector('button')?.focus();
  };
  draw(); document.body.appendChild(root);
}

/* ---------------- auth & boot ---------------- */
function renderLogin(msg = '') {
  app().innerHTML = `<div class="login">
    <h1>دفتر الأيام</h1>
    <p class="muted" style="margin:0;font-size:calc(16px*var(--fs));line-height:1.8">يومياتك وأماكنك وصورك، ومواعيدك القادمة مع التذكير، واحتياجاتك المطلوب شراؤها وعملها، وذكرياتك «في مثل هذا اليوم».</p>
    ${msg ? `<div class="banner"><div class="lines">${msg}</div></div>` : ''}
    <button class="gbtn" id="g">${ICON.google} الدخول بحساب Google</button>
    <a href="privacy.html" target="_blank" rel="noopener" style="text-align:center">سياسة الخصوصية</a>
    ${MISHKAT}</div>`;
  $('#g').onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) toast(error.message); };
}
let booting = null;
function boot() { return booting ||= realBoot().finally(() => { if (!S.user) booting = null; }); }
async function realBoot() {
  const user = await OFF.currentUser();
  if (!user) return renderLogin();
  S.user = user; await OFF.open(user.id);
  const ok = must(await sb.rpc('diary_is_member'));
  if (!ok) {
    await OFF.wipe();
    renderLogin(`<span>هذا الدفتر خاص بصاحبه. الحساب <b>${esc(S.user.email)}</b> غير مسموح له.</span><button class="btn small sec" id="so" style="margin-top:8px">تسجيل الخروج</button>`);
    $('#so').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
    return;
  }
  await loadBase(); S.isOld = !S.isNew && !('no_hamza' in (S.settings.data || {})); // دفتر من قبل فتح التطبيق للمستخدمين
  if (S.settings.data?.theme && S.settings.data.theme !== curTheme()) setTheme(S.settings.data.theme);
  if (S.settings.data?.look) setLook(S.settings.data.look);
  await backfillPlace().catch((e) => console.warn(e));
  if (new URLSearchParams(location.search).has('gsheet')) {
    history.replaceState(null, '', location.pathname);
    S.view = 'settings'; render();
    const tok = (await sb.auth.getSession()).data.session?.provider_token;
    if (tok) setTimeout(() => gsheetExport(tok), 600); else toast('لم يصل إذن Google. حاول مرة أخرى.');
  } else if (new URLSearchParams(location.search).has('gcal')) {
    history.replaceState(null, '', location.pathname);
    S.view = 'settings'; render();
    const tok = (await sb.auth.getSession()).data.session?.provider_token;
    if (tok) gcalImport(tok); else toast('لم يصل إذن Google. حاول مرة أخرى.');
  } else await render();
  if (S.isNew) openWelcome();
  OFF.sync().catch((e) => console.warn('sync', e));
  checkAlarms().catch(() => {}); setInterval(() => { checkAlarms().catch(() => {}); }, 60000);
  syncPush().catch((e) => console.warn('push sync', e));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkAlarms().catch(() => {}); syncPush().catch(() => {}); } });
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' && !S.user) boot().catch(() => {}); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot().catch((e) => { app().innerHTML = `<div class="login"><h1>دفتر الأيام</h1><div class="banner"><div class="lines">تعذر الاتصال: ${esc(e.message)}</div></div><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div>`; });
