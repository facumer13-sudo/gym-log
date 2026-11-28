'use strict';

/* ================= Datos ================= */
const KEY = 'gymlog.v1';
const DAY = 864e5;
const GROUPS = ['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Core', 'Otro'];
const SEED = [
  ['Press banca', 'Pecho'], ['Press inclinado mancuernas', 'Pecho'], ['Aperturas', 'Pecho'], ['Fondos', 'Pecho'],
  ['Dominadas', 'Espalda'], ['Jalón al pecho', 'Espalda'], ['Remo con barra', 'Espalda'], ['Remo con mancuerna', 'Espalda'],
  ['Remo en polea', 'Espalda'], ['Remo en máquina a un brazo', 'Espalda'], ['Peso muerto', 'Espalda'],
  ['Sentadilla', 'Piernas'], ['Prensa', 'Piernas'], ['Peso muerto rumano', 'Piernas'], ['Hip thrust', 'Piernas'],
  ['Zancadas', 'Piernas'], ['Extensión de cuádriceps', 'Piernas'], ['Curl femoral', 'Piernas'], ['Gemelos', 'Piernas'],
  ['Press militar', 'Hombros'], ['Elevaciones laterales', 'Hombros'], ['Face pull', 'Hombros'],
  ['Curl bíceps', 'Brazos'], ['Curl martillo', 'Brazos'], ['Extensión tríceps polea', 'Brazos'], ['Press francés', 'Brazos'],
  ['Plancha', 'Core'], ['Abdominales', 'Core'], ['Rueda abdominal', 'Core'],
];

// Ilustraciones (img/<slug>.jpg): posición inicial y final, músculo trabajado en rojo
const IMGS = {
  'aperturas': 'aperturas', 'press inclinado mancuernas': 'press-inclinado-mancuernas', 'press banca': 'press-banca', 'fondos': 'fondos',
  'dominadas': 'dominadas', 'jalon al pecho': 'jalon-al-pecho', 'remo con barra': 'remo-con-barra', 'remo con mancuerna': 'remo-con-mancuerna',
  'remo en polea': 'remo-en-polea', 'remo en maquina a un brazo': 'remo-maquina-un-brazo', 'peso muerto': 'peso-muerto', 'sentadilla': 'sentadilla', 'prensa': 'prensa',
  'peso muerto rumano': 'peso-muerto-rumano', 'hip thrust': 'hip-thrust', 'zancadas': 'zancadas', 'extension de cuadriceps': 'extension-de-cuadriceps',
  'curl femoral': 'curl-femoral', 'gemelos': 'gemelos', 'press militar': 'press-militar', 'elevaciones laterales': 'elevaciones-laterales',
  'face pull': 'face-pull', 'curl biceps': 'curl-biceps', 'curl martillo': 'curl-martillo', 'extension triceps polea': 'extension-triceps-polea',
  'press frances': 'press-frances', 'plancha': 'plancha', 'abdominales': 'abdominales', 'rueda abdominal': 'rueda-abdominal',
  // variantes que comparten ilustración
  'jalon agarre triangular': 'jalon-al-pecho', 'curl biceps + martillo': 'curl-martillo', 'curl en banco scott (por lado)': 'curl-biceps',
  'press inclinado con barra': 'press-inclinado-mancuernas', 'aperturas en polea': 'aperturas', 'press banca con mancuernas': 'press-banca',
  'triceps polea a un brazo': 'extension-triceps-polea', 'elevaciones laterales en polea': 'elevaciones-laterales',
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const seed = () => ({
  v: 1,
  exercises: SEED.map(([name, group]) => ({ id: uid(), name, group })),
  sessions: [], routines: [], runs: [], active: null,
  settings: { rest: 90 },
  watch: { ignored: [] },
});
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v) return normalize(d); } catch (e) {}
  return seed();
}
function normalize(d) {
  const base = seed();
  for (const k of ['exercises', 'sessions', 'routines', 'runs']) if (!Array.isArray(d[k])) d[k] = k === 'exercises' ? base.exercises : [];
  d.settings = Object.assign({ rest: 90 }, d.settings);
  d.watch = Object.assign({ ignored: [] }, d.watch);
  delete d.strava;
  d.sessions.sort((a, b) => a.start - b.start);
  d.runs.sort((a, b) => a.date - b.date);
  return d;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar'); } }

let S = load();
let view = 'train';
const ui = { progEx: null, metric: 'e1rm', prevView: 'train', pick: null, rdraft: null };

/* ================= Utilidades ================= */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtNum = (n, d = 1) => (+n || 0).toLocaleString('es-AR', { maximumFractionDigits: d });
const fmtDur = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
const fmtDate = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('es-AR', o).replace('.', '');
const fmtLong = (t) => fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' });
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const e1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0);
const dayKey = (t) => new Date(t).toDateString();
const toISO = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const exById = (id) => S.exercises.find((e) => e.id === id) || { id, name: '(eliminado)', group: 'Otro' };
const imgFor = (ex) => { const s = IMGS[norm(ex.name)]; return s ? `img/${s}.jpg` : null; };
const dec = (v) => (v === undefined || v === null ? '' : String(v).replace('.', ','));
const setTxt = (s) => (s.w ? `${fmtNum(s.w, 2)}×${s.r}` : `${s.r} reps`);
const pace = (sec, km) => (km > 0 ? fmtDur(sec / km) : '–');
const plural = (n, a, b) => `${fmtNum(n, 1)} ${n === 1 ? a : b}`;
const haptic = () => { if (navigator.vibrate) navigator.vibrate(12); };

function weekStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
function addWeeks(t, n) { const d = new Date(t); d.setDate(d.getDate() + 7 * n); return d.getTime(); }
function ago(t) {
  const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 14 ? `hace ${d} días` : `hace ${Math.round(d / 7)} semanas`;
}

/* Íconos */
const I = {
  gear: '<svg viewBox="0 0 24 24"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  dots: '<svg class="fill" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 16l5-5 4 4 3-3 5 5"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4z"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24"><path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>',
  route: '<svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16"/></svg>',
};
const thumbHTML = (ex, cls = 'thumb') => {
  const im = imgFor(ex);
  return im ? `<span class="${cls}"><img src="${im}" alt="" loading="lazy"></span>` : `<span class="${cls} ph">${esc(ex.name[0] || '?')}</span>`;
};

/* Toast + sonido */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2000);
}
let audioCtx = null;
function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {} }
function beep() {
  try {
    if (audioCtx) [0, 0.25].forEach((d) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + d;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.start(t); o.stop(t + 0.2);
    });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
}

/* ================= Consultas ================= */
function lastFor(exId) {
  for (let k = S.sessions.length - 1; k >= 0; k--) {
    const s = S.sessions[k], it = s.items.find((x) => x.exId === exId);
    if (it) return { date: s.start, sets: it.sets, undated: !!s.undated };
  }
  return null;
}
function historyFor(exId) {
  return S.sessions.flatMap((s) => {
    const it = s.items.find((x) => x.exId === exId);
    if (!it) return [];
    return [{
      t: s.start, sets: it.sets, undated: !!s.undated,
      e1rm: Math.max(...it.sets.map((x) => e1rm(x.w, x.r))),
      w: Math.max(...it.sets.map((x) => x.w)),
      vol: it.sets.reduce((a, x) => a + x.w * x.r, 0),
      reps: it.sets.reduce((a, x) => a + x.r, 0),
    }];
  });
}
function bestFor(exId) {
  const h = historyFor(exId);
  return { n: h.length, e1rm: Math.max(0, ...h.map((p) => p.e1rm)), w: Math.max(0, ...h.map((p) => p.w)) };
}
function streak() {
  const weeks = new Set();
  S.sessions.filter((s) => !s.undated).forEach((s) => weeks.add(weekStart(s.start)));
  S.runs.forEach((r) => weeks.add(weekStart(r.date)));
  let w = weekStart(Date.now());
  if (!weeks.has(w)) w = weekStart(addWeeks(w, -1));
  let n = 0;
  while (weeks.has(w)) { n++; w = weekStart(addWeeks(w, -1)); }
  return n;
}
function activeDaysThisWeek() {
  const ws = weekStart(Date.now()), days = new Set();
  S.sessions.forEach((s) => { if (!s.undated && s.start >= ws) days.add(dayKey(s.start)); });
  S.runs.forEach((r) => { if (r.date >= ws) days.add(dayKey(r.date)); });
  return days.size;
}
// La racha cuenta semanas seguidas con al menos un entrenamiento o carrera.
// Con menos de 2 semanas no es una racha real: mostramos los días activos de esta semana.
function streakInfo() {
  const st = streak(), d = activeDaysThisWeek();
  if (st >= 2) return { num: st, label: 'semanas seguidas activo', line: `<b>${st} semanas seguidas</b> en movimiento` };
  return {
    num: d, label: d === 1 ? 'día activo esta semana' : 'días activos esta semana',
    line: d ? `<b>${d} ${d === 1 ? 'día activo' : 'días activos'}</b> esta semana · la próxima semana empieza tu racha` : '<span class="muted">Entrená o salí a correr esta semana para empezar una racha.</span>',
  };
}
const sessionVolume = (s) => s.items.reduce((a, it) => a + it.sets.reduce((b, x) => b + x.w * x.r, 0), 0);
const sessionSets = (s) => s.items.reduce((a, it) => a + it.sets.length, 0);
const routineLast = (r) => { const ss = S.sessions.filter((s) => s.routineId === r.id); const d = ss.filter((s) => !s.undated); return d.length ? d[d.length - 1].start : ss.length ? -1 : null; };
const whenTxt = (t, undated) => (undated ? 'sin fecha' : fmtDate(t));

/* ================= Render ================= */
function render() {
  document.querySelectorAll('nav button').forEach((b) => {
    b.classList.toggle('on', b.dataset.v === view);
    b.classList.toggle('live', b.dataset.v === 'train' && !!S.active && view !== 'train');
  });
  const views = { train: vTrain, history: vHistory, progress: vProgress, run: vRun, settings: vSettings };
  $('#main').innerHTML = views[view]();
  floating();
}
const gearBtn = `<button class="icon" data-a="settings" aria-label="Ajustes">${I.gear}</button>`;
const themeBtn = () => `<button class="icon" data-a="toggleTheme" aria-label="${isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}">${isDark() ? I.sun : I.moon}</button>`;
const head = (title, eyebrow = '') =>
  `<header class="top"><div>${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1></div><div class="head-btns">${themeBtn()}${gearBtn}</div></header>`;

/* Tema: 'auto' sigue al sistema; 'light'/'dark' lo fuerzan */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => { const t = S.settings.theme || 'auto'; return t === 'dark' || (t === 'auto' && darkMQ.matches); };
function applyTheme(animate) {
  const t = S.settings.theme || 'auto', root = document.documentElement;
  if (animate) { root.classList.add('theme-anim'); setTimeout(() => root.classList.remove('theme-anim'), 300); }
  if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  $('#themeColor').content = isDark() ? '#000000' : '#ffffff';
}
darkMQ.addEventListener('change', () => { if ((S.settings.theme || 'auto') === 'auto') { applyTheme(); render(); } });
const emptyBox = (icon, title, msg) => `<div class="empty">${icon}<b>${title}</b>${msg}</div>`;

/* ---------- Entrenar ---------- */
function vTrain() { return S.active ? vSession() : vHome(); }

function vHome() {
  const now = Date.now(), ws = weekStart(now);
  const wk = S.sessions.filter((s) => s.start >= ws).length;
  const km = S.runs.filter((r) => r.date >= ws).reduce((x, r) => x + r.km, 0);
  const st = streak(), last = S.sessions[S.sessions.length - 1];
  return head('Entrenar', fmtLong(now)) + `
    <section class="card">
      <div class="card-head"><b>Esta semana</b><span class="small muted">${plural(wk, 'sesión', 'sesiones')}${km ? ` · ${fmtNum(km, 1)} km` : ''}</span></div>
      ${weekStrip()}
      <p class="streak">${streakInfo().line}</p>
    </section>
    <button class="btn accent xl block" data-a="start">Empezar entrenamiento</button>
    <div class="sec-head"><h2>Rutinas</h2><button class="link" data-a="newRoutine">+ Nueva</button></div>
    ${S.routines.length ? S.routines.map(routineCard).join('')
      : `<button class="empty" style="width:100%" data-a="newRoutine"><b>Creá tu primera rutina</b>Guardá tus días (Push, Pierna…) para empezar con un toque.</button>`}
    ${last ? `<div class="sec-head"><h2>Último entrenamiento</h2></div><div class="list">${sessionRow(last)}</div>` : ''}`;
}

function weekStrip() {
  const ws = weekStart(Date.now()), today = dayKey(Date.now());
  const g = new Set(S.sessions.map((s) => dayKey(s.start))), r = new Set(S.runs.map((x) => dayKey(x.date)));
  let past = true;
  return `<div class="week">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, d) => {
    const dt = new Date(ws); dt.setDate(dt.getDate() + d); dt.setHours(12);
    const k = dayKey(dt), isToday = k === today;
    const cls = [g.has(k) && 'g', r.has(k) && 'r', isToday && 'today', !past && 'fut'].filter(Boolean).join(' ');
    if (isToday) past = false;
    return `<div class="wd ${cls}"><span>${l}</span><i></i></div>`;
  }).join('')}</div>`;
}

function routineCard(r) {
  const exs = r.exIds.map(exById), last = routineLast(r);
  return `<button class="rcard" data-a="startRoutine" data-id="${r.id}">
    <span class="rthumbs">${[0, 1, 2, 3].map((k) => { const e = exs[k], im = e && imgFor(e); return im ? `<img src="${im}" alt="" loading="lazy">` : '<span></span>'; }).join('')}</span>
    <span class="rinfo"><b>${esc(r.name)}</b><small>${plural(exs.length, 'ejercicio', 'ejercicios')} · ${last === -1 ? 'registro sin fecha' : last ? ago(last) : 'sin estrenar'}</small>
      <small>${exs.map((e) => esc(e.name)).join(' · ')}</small></span>
    <span class="chev">${I.chev}</span></button>`;
}

/* ---------- Sesión en curso ---------- */
function vSession() {
  const a = S.active;
  const total = a.items.reduce((x, it) => x + it.sets.length, 0), done = a.items.reduce((x, it) => x + it.sets.filter((s) => s.done).length, 0);
  return `<header class="live">
      <div class="live-row">
        <div><p class="eyebrow">${esc(a.name || 'Entrenamiento libre')}</p><div class="timer" id="elapsed">${fmtDur((Date.now() - a.start) / 1000)}</div></div>
        <div style="text-align:right"><button class="btn sm" data-a="finish">Terminar</button><div class="prog-txt" style="margin-top:6px">${done}/${total} series</div></div>
      </div>
      <div class="prog"><i style="width:${total ? (done / total) * 100 : 0}%"></i></div>
    </header>
    ${a.items.length ? a.items.map(exCard).join('') : emptyBox(I.dumbbell, 'Sin ejercicios todavía', 'Agregá ejercicios y marcá cada serie con ✓. El descanso se cronometra solo.')}
    <button class="btn outline xl block" data-a="pick">+ Agregar ejercicios</button>
    <button class="link block center" data-a="discard">Descartar entrenamiento</button>`;
}

function exCard(it, i) {
  const ex = exById(it.exId), last = lastFor(it.exId), img = imgFor(ex);
  const complete = it.sets.length && it.sets.every((s) => s.done);
  return `<section class="card ex ${complete ? 'complete' : ''}">
    <div class="exhead">
      ${img ? `<button class="thumb" data-a="showImg" data-id="${ex.id}" aria-label="Ver técnica"><img src="${img}" alt="" loading="lazy"></button>` : thumbHTML(ex)}
      <div class="exname"><b>${esc(ex.name)}</b><small>${complete ? 'Completo ✓' : last ? (last.undated ? 'Última vez: registro sin fecha' : `Última vez ${ago(last.date)}`) : 'Primera vez'}</small></div>
      <button class="icon sm" data-a="exMenu" data-i="${i}" aria-label="Opciones">${I.dots}</button>
    </div>
    <div class="srow head"><span>#</span><span>Anterior</span><span>kg</span><span>Reps</span><span></span></div>
    ${it.sets.map((s, j) => {
      const prev = last && last.sets[j];
      return `<div class="srow ${s.done ? 'done' : ''}">
        <span class="n">${j + 1}</span>
        <button class="prev" data-a="usePrev" data-i="${i}" data-j="${j}" ${prev ? '' : 'disabled'} aria-label="Usar valores anteriores">${prev ? setTxt(prev) : '—'}</button>
        <input inputmode="decimal" data-f="w" data-i="${i}" data-j="${j}" value="${esc(s.w)}" placeholder="${dec(s.pw)}" aria-label="Peso serie ${j + 1}">
        <input inputmode="numeric" data-f="r" data-i="${i}" data-j="${j}" value="${esc(s.r)}" placeholder="${s.pr ?? ''}" aria-label="Repeticiones serie ${j + 1}">
        <button class="chk ${s.done ? 'on' : ''}" data-a="toggle" data-i="${i}" data-j="${j}" aria-label="Marcar serie ${j + 1}">${I.check}</button>
      </div>${s.rest ? `<div class="rest-note">Descanso ${fmtDur(s.rest)}</div>` : ''}`;
    }).join('')}
    <button class="addset" data-a="addSet" data-i="${i}">+ Agregar serie</button>
  </section>`;
}

/* Descanso y "sesión en curso" flotantes */
function floating() {
  const b = $('#restbar'), p = $('#livepill'), a = S.active;
  p.hidden = !(a && !a.rest && view !== 'train');
  if (!p.hidden) $('#pillTime').textContent = fmtDur((Date.now() - a.start) / 1000);
  if (!a || !a.rest) { b.hidden = true; return; }
  b.hidden = false;
  const sec = (Date.now() - a.rest.t) / 1000, tgt = a.rest.target || S.settings.rest || 90, left = tgt - sec;
  b.classList.toggle('over', left <= 0);
  b.querySelector('.rb-fill').style.width = Math.min(100, (sec / tgt) * 100) + '%';
  b.querySelector('.rb-label').textContent = left > 0 ? 'Descanso' : 'A la próxima serie';
  b.querySelector('.rb-time').textContent = left > 0 ? fmtDur(left) : '+' + fmtDur(-left);
  if (left <= 0 && !a.rest.beeped) { a.rest.beeped = true; save(); beep(); }
}

/* ---------- Historial ---------- */
function sessionRow(s) {
  const dur = ((s.end || s.start) - s.start) / 1000;
  return `<button class="lrow" data-a="session" data-id="${s.id}">
    <span class="dblock">${s.undated ? '<b>–</b><small>s/f</small>' : `<b>${new Date(s.start).getDate()}</b><small>${fmtDate(s.start, { weekday: 'short' })}</small>`}</span>
    <span class="grow"><b>${esc(s.name || 'Entrenamiento libre')}</b><small>${s.items.map((it) => esc(exById(it.exId).name)).join(' · ')}</small></span>
    <span class="end">${s.undated ? '' : `<small>${fmtDur(dur)}</small><br>`}<small>${sessionSets(s)} series</small></span></button>`;
}
function vHistory() {
  if (!S.sessions.length) return head('Historial') + emptyBox(I.dumbbell, 'Todavía no hay entrenamientos', 'Cuando termines el primero, aparece acá.');
  const ms = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const thisMonth = S.sessions.filter((s) => s.start >= ms);
  let h = head('Historial') + `<div class="kpis two">
      <div><b>${thisMonth.length}</b><span>entrenamientos este mes</span></div>
      <div><b>${fmtNum(thisMonth.reduce((a, s) => a + ((s.end || s.start) - s.start), 0) / 3600e3, 1)} h</b><span>entrenadas este mes</span></div></div>`;
  let cur = '';
  [...S.sessions].reverse().forEach((s) => {
    const m = s.undated ? 'Sin fecha' : fmtDate(s.start, { month: 'long', year: 'numeric' });
    if (m !== cur) { if (cur) h += '</div>'; h += `<h3 style="margin-top:24px">${m}</h3><div class="list">`; cur = m; }
    h += sessionRow(s);
  });
  return h + '</div>';
}
function sessionDetail(id) {
  const s = S.sessions.find((x) => x.id === id); if (!s) return;
  const dur = ((s.end || s.start) - s.start) / 1000;
  sheet(`<div class="sheet-head"><div><p class="eyebrow">${s.undated ? 'Registro sin fecha' : fmtLong(s.start)}</p><h2>${esc(s.name || 'Entrenamiento libre')}</h2></div><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    <div class="kpis"><div><b>${s.undated ? '–' : fmtDur(dur)}</b><span>duración</span></div><div><b>${sessionSets(s)}</b><span>series</span></div><div><b>${fmtNum(sessionVolume(s), 0)}</b><span>kg de volumen</span></div></div>
    ${s.items.map((it) => { const ex = exById(it.exId); return `<div class="card"><div class="exhead">${thumbHTML(ex)}<div class="exname"><b>${esc(ex.name)}</b><small>${ex.group}</small></div></div>
      ${it.sets.map((x, k) => `<div class="detail-set"><span>${k + 1}. ${x.w ? fmtNum(x.w, 2) + ' kg × ' : ''}${x.r} reps</span><span class="muted">${x.rest ? 'desc. ' + fmtDur(x.rest) : ''}</span></div>`).join('')}</div>`; }).join('')}
    <div class="actions">
      <button data-a="repeatSession" data-id="${s.id}">${I.repeat}Repetir este entrenamiento</button>
      <button data-a="saveRoutine" data-id="${s.id}">${I.save}Guardar como rutina</button>
      <button data-a="delSession" data-id="${s.id}">${I.trash}Eliminar</button>
    </div>`);
}

/* ---------- Progreso ---------- */
function vProgress() {
  const now = Date.now(), st = streak();
  const last30 = S.sessions.filter((s) => s.start > now - 30 * DAY).length;
  const per = S.sessions.filter((s) => s.start >= addWeeks(weekStart(now), -8) && s.start < weekStart(now)).length / 8;
  let h = head('Progreso') + `
    <section class="card">
      <div class="card-head"><b>Constancia</b><span class="small muted">últimas 16 semanas</span></div>
      <div class="hero-num">${streakInfo().num}<small>${streakInfo().label}</small></div>
      ${heatmap()}
      <div class="legend"><span><i style="background:var(--fg)"></i>Gimnasio</span><span><i style="background:var(--faint)"></i>Correr</span></div>
      <div class="kpis two" style="margin-bottom:0"><div><b>${last30}</b><span>entrenamientos en 30 días</span></div><div><b>${fmtNum(per, 1)}</b><span>por semana (prom. 8 sem.)</span></div></div>
    </section>
    <section class="card">
      <div class="card-head"><b>Balance muscular</b><span class="small muted">series · últimos 7 días</span></div>
      ${muscleBalance()}
      <p class="note">La línea marca 10 series semanales por grupo, una referencia habitual para mantener y progresar de forma equilibrada.</p>
    </section>`;

  const counts = {};
  S.sessions.forEach((s) => s.items.forEach((it) => (counts[it.exId] = (counts[it.exId] || 0) + 1)));
  const exIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  h += '<div class="sec-head"><h2>Por ejercicio</h2></div>';
  if (!exIds.length) return h + emptyBox('', 'Sin datos todavía', 'Cuando registres entrenamientos vas a ver la evolución de cada ejercicio y tus récords.');
  if (!ui.progEx || !counts[ui.progEx]) ui.progEx = exIds[0];

  const hist = historyFor(ui.progEx), lastP = hist[hist.length - 1], M = ui.metric;
  const metrics = { e1rm: ['1RM est.', 'kg'], w: ['Peso máx.', 'kg'], vol: ['Volumen', 'kg'], reps: ['Reps', ''] };
  const dated = hist.filter((p) => !p.undated);
  const ref = lastP.undated ? null : [...dated].reverse().find((p) => p.t <= lastP.t - 28 * DAY) || dated[0];
  const delta = ref && ref !== lastP && ref[M] > 0 ? ((lastP[M] - ref[M]) / ref[M]) * 100 : null;
  const bestW = hist.reduce((a, p) => (p.w > a.w ? p : a), hist[0]);
  const bestSet = bestW.sets.filter((x) => x.w === bestW.w).sort((a, b) => b.r - a.r)[0];
  const maxReps = Math.max(...hist.flatMap((p) => p.sets.map((x) => x.r)));
  const ex = exById(ui.progEx);

  h += `<section class="card">
    <div class="exhead">${imgFor(ex) ? `<button class="thumb" data-a="showImg" data-id="${ex.id}">${`<img src="${imgFor(ex)}" alt="">`}</button>` : thumbHTML(ex)}
      <div class="select-wrap" style="flex:1"><select data-a="pickProg" aria-label="Ejercicio">${exIds.map((id) => `<option value="${id}" ${id === ui.progEx ? 'selected' : ''}>${esc(exById(id).name)}</option>`).join('')}</select></div></div>
    <div class="seg">${Object.entries(metrics).map(([k, [l]]) => `<button class="${k === M ? 'on' : ''}" data-a="metric" data-m="${k}">${l}</button>`).join('')}</div>
    ${lineChart(dated.map((p) => ({ t: p.t, y: p[M] })), metrics[M][1])}${dated.length < hist.length ? '<p class="note center">Los registros sin fecha no se grafican, pero cuentan para los récords.</p>' : ''}
    <div class="kpis">
      <div><b>${fmtNum(lastP[M], 1)}</b><span>última vez</span></div>
      <div><b>${delta === null ? '–' : (delta >= 0 ? '+' : '') + fmtNum(delta, 1) + '%'}</b><span>${ref ? 'vs ' + fmtDate(ref.t) : 'cambio'}</span></div>
      <div><b>${fmtNum(Math.max(...hist.map((p) => p[M])), 1)}</b><span>mejor marca</span></div>
    </div>
    <h3>Récords</h3>
    <div class="rec"><span>Serie más pesada</span><b>${bestSet ? setTxt(bestSet) : '–'} <small class="muted">${whenTxt(bestW.t, bestW.undated)}</small></b></div>
    <div class="rec"><span>1RM estimado</span><b>${fmtNum(Math.max(...hist.map((p) => p.e1rm)), 1)} kg</b></div>
    <div class="rec"><span>Más reps en una serie</span><b>${maxReps}</b></div>
    <div class="rec"><span>Veces entrenado</span><b>${hist.length}</b></div>
    <h3>Últimas veces</h3>
    ${[...hist].reverse().slice(0, 5).map((p) => `<div class="detail-set"><span class="muted">${whenTxt(p.t, p.undated)}</span><span>${p.sets.map(setTxt).join(' · ')}</span></div>`).join('')}
    <p class="note">1RM estimado: el peso que podrías levantar una vez, calculado a partir de peso × reps (fórmula de Epley). Sirve para comparar aunque cambies las repeticiones.</p>
  </section>`;
  return h;
}

function muscleBalance() {
  const since = Date.now() - 7 * DAY, c = {};
  GROUPS.forEach((g) => (c[g] = 0));
  S.sessions.filter((s) => s.start >= since).forEach((s) => s.items.forEach((it) => (c[exById(it.exId).group] += it.sets.length)));
  const mx = Math.max(20, ...Object.values(c));
  return GROUPS.filter((g) => g !== 'Otro' || c[g]).map((g) =>
    `<div class="mb"><span>${g}</span><div class="mb-bar"><i class="${c[g] >= 10 ? 'ok' : ''}" style="width:${(c[g] / mx) * 100}%"></i><em style="left:${(10 / mx) * 100}%"></em></div><b>${c[g]}</b></div>`).join('');
}

function heatmap() {
  const weeks = 16, start = addWeeks(weekStart(Date.now()), -(weeks - 1)), today = dayKey(Date.now());
  const g = new Set(S.sessions.map((s) => dayKey(s.start))), r = new Set(S.runs.map((x) => dayKey(x.date)));
  let h = `<div class="heatwrap"><div class="heat-days">${['L', '', 'M', '', 'V', '', 'D'].map((d) => `<span>${d}</span>`).join('')}</div><div class="heat">`;
  for (let w = 0; w < weeks; w++) {
    h += '<div class="col">';
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start); dt.setDate(dt.getDate() + w * 7 + d); dt.setHours(12);
      const k = dayKey(dt);
      const cls = [g.has(k) && 'g', r.has(k) && 'r', k === today && 't', dt.getTime() > Date.now() && k !== today && 'f'].filter(Boolean).join(' ');
      h += `<i class="${cls}"></i>`;
    }
    h += '</div>';
  }
  return h + '</div></div>';
}

function lineChart(pts, unit) {
  if (pts.length < 2) return '<p class="note" style="padding:24px 0;text-align:center">Con 2 o más entrenamientos de este ejercicio vas a ver la curva.</p>';
  const W = 340, H = 180, P = { l: 34, r: 12, t: 22, b: 24 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const ys = pts.map((p) => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const m = (hi - lo) * 0.15, y0 = lo - m, y1 = hi + m;
  const X = (t) => P.l + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - P.l - P.r);
  const Y = (y) => P.t + (1 - (y - y0) / (y1 - y0)) * (H - P.t - P.b);
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const area = `${d}L${X(t1).toFixed(1)},${H - P.b}L${X(t0).toFixed(1)},${H - P.b}Z`;
  const last = pts[pts.length - 1];
  const lx = Math.min(W - P.r - 14, Math.max(P.l + 14, X(last.t)));
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución">
    <line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${Y(hi)}" y2="${Y(hi)}"/>
    <line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${Y(lo)}" y2="${Y(lo)}"/>
    <text class="lbl" x="${P.l - 6}" y="${Y(hi) + 4}" text-anchor="end">${fmtNum(hi, 0)}</text>
    <text class="lbl" x="${P.l - 6}" y="${Y(lo) + 4}" text-anchor="end">${fmtNum(lo, 0)}</text>
    <path class="area" d="${area}"/>
    <line class="axis" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
    <path class="ln" d="${d}"/>
    ${pts.map((p, k) => `<circle class="dot ${k === pts.length - 1 ? 'last' : ''}" cx="${X(p.t).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${k === pts.length - 1 ? 4.5 : 3}"/>`).join('')}
    <text class="lbl strong" x="${lx}" y="${Y(last.y) - 10}" text-anchor="middle">${fmtNum(last.y, 1)}${unit ? ' ' + unit : ''}</text>
    <text class="lbl" x="${P.l}" y="${H - 6}">${fmtDate(t0)}</text>
    <text class="lbl" x="${W - P.r}" y="${H - 6}" text-anchor="end">${fmtDate(t1)}</text>
  </svg>`;
}

function barChart(vals, labels) {
  const W = 340, H = 150, n = vals.length, top = 20, bot = 22, gap = 8;
  const bw = (W - gap * (n - 1)) / n, mx = Math.max(1, ...vals);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kilómetros por semana">
    <line class="axis" x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}"/>
    ${vals.map((v, k) => {
      const h = (v / mx) * (H - top - bot), x = k * (bw + gap);
      return `<rect class="bar ${k === n - 1 ? 'cur' : ''}" x="${x}" y="${H - bot - h}" width="${bw}" height="${Math.max(h, 0)}" rx="4"/>
        ${v ? `<text class="lbl ${k === n - 1 ? 'strong' : ''}" x="${x + bw / 2}" y="${H - bot - h - 6}" text-anchor="middle">${fmtNum(v, 1)}</text>` : ''}
        <text class="lbl" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${labels[k]}</text>`;
    }).join('')}
  </svg>`;
}

/* ---------- Correr ---------- */
function vRun() {
  const now = Date.now(), ws = weekStart(now), ms = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const sum = (arr) => arr.reduce((a, r) => a + r.km, 0);
  const valid = S.runs.filter((r) => r.km >= 1 && r.sec > 0);
  const best = valid.reduce((a, r) => (!a || r.sec / r.km < a.sec / a.km ? r : a), null);
  const longest = S.runs.reduce((a, r) => (!a || r.km > a.km ? r : a), null);
  const weeks = [...Array(8)].map((_, k) => addWeeks(ws, k - 7));
  const vals = weeks.map((w) => sum(S.runs.filter((r) => r.date >= w && r.date < addWeeks(w, 1))));
  let h = head('Correr') + watchCard() + `
    <section class="card">
      <div class="card-head"><b>Esta semana</b><span class="small muted">${fmtNum(sum(S.runs.filter((r) => r.date >= ms)), 1)} km este mes</span></div>
      <div class="hero-num">${fmtNum(sum(S.runs.filter((r) => r.date >= ws)), 1)}<small>km</small></div>
      ${barChart(vals, weeks.map((w) => `${new Date(w).getDate()}/${new Date(w).getMonth() + 1}`))}
    </section>
    <div class="kpis two">
      <div><b>${best ? pace(best.sec, best.km) : '–'}</b><span>mejor ritmo (min/km)</span></div>
      <div><b>${longest ? fmtNum(longest.km, 1) + ' km' : '–'}</b><span>carrera más larga</span></div>
    </div>
    <button class="btn accent xl block" data-a="runForm">+ Registrar carrera</button>
    <div class="sec-head"><h2>Carreras</h2></div>`;
  if (!S.runs.length) return h + emptyBox(I.route, 'Todavía no hay carreras', 'Cargá distancia y tiempo; el ritmo se calcula solo.');
  return h + `<div class="list">${[...S.runs].reverse().map((r) => `<button class="lrow" data-a="runForm" data-id="${r.id}">
    <span class="dblock"><b>${new Date(r.date).getDate()}</b><small>${fmtDate(r.date, { month: 'short' })}</small></span>
    <span class="grow"><b>${fmtNum(r.km, 2)} km</b><small>${pace(r.sec, r.km)} /km${r.source === 'watch' ? ' · Apple Watch' : r.source === 'strava' ? ' · Strava' : ''}${r.notes ? ' · ' + esc(r.notes) : ''}</small></span>
    <span class="end">${fmtDur(r.sec)}</span></button>`).join('')}</div>`;
}

function runForm(id, pre = {}) {
  const r = S.runs.find((x) => x.id === id) || { date: pre.date || Date.now(), km: pre.km || '', sec: pre.sec || 0, notes: '' };
  const h = Math.floor(r.sec / 3600), m = Math.floor((r.sec % 3600) / 60), s = Math.round(r.sec % 60);
  sheet(`<div class="sheet-head"><h2>${id ? 'Editar carrera' : 'Nueva carrera'}</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    <div class="field"><label for="rKm">Distancia (km)</label><input id="rKm" inputmode="decimal" value="${r.km ? String(r.km).replace('.', ',') : ''}" placeholder="5,0"></div>
    <div class="field"><label>Tiempo</label><div class="trio">
      <input id="rH" inputmode="numeric" value="${r.sec ? h : ''}" placeholder="h" aria-label="Horas">
      <input id="rM" inputmode="numeric" value="${r.sec ? m : ''}" placeholder="min" aria-label="Minutos">
      <input id="rS" inputmode="numeric" value="${r.sec ? s : ''}" placeholder="seg" aria-label="Segundos"></div></div>
    <div class="field"><label for="rDate">Fecha</label><input type="date" id="rDate" value="${toISO(r.date)}"></div>
    <div class="field"><label for="rN">Notas</label><input id="rN" value="${esc(r.notes)}" placeholder="Cinta, fondo, intervalos… (opcional)"></div>
    <div class="kpis two" id="rPace" style="display:none"></div>
    <button class="btn accent xl block" data-a="saveRun" data-id="${id || ''}">Guardar</button>
    ${id ? `<button class="btn ghost block" data-a="delRun" data-id="${id}">Eliminar carrera</button>` : ''}`);
  const upd = () => {
    const km = num($('#rKm').value), sec = num($('#rH').value) * 3600 + num($('#rM').value) * 60 + num($('#rS').value), el = $('#rPace');
    el.style.display = km > 0 && sec > 0 ? '' : 'none';
    if (km > 0 && sec > 0) el.innerHTML = `<div><b>${pace(sec, km)}</b><span>ritmo min/km</span></div><div><b>${fmtNum(km / (sec / 3600), 1)}</b><span>km/h</span></div>`;
  };
  ['#rKm', '#rH', '#rM', '#rS'].forEach((q) => $(q).addEventListener('input', upd)); upd();
  if (!id && !pre.km) setTimeout(() => $('#rKm')?.focus(), 300);
}

/* ---------- Ajustes ---------- */
function vSettings() {
  const base = location.href.split('#')[0];
  return `<header class="top"><div><button class="back" data-a="go" data-v="${ui.prevView}">${I.back}Volver</button><h1>Ajustes</h1></div></header>
    <h3>Apariencia</h3>
    <div class="seg">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button class="${(S.settings.theme || 'auto') === k ? 'on' : ''}" data-a="setTheme" data-t="${k}">${l}</button>`).join('')}</div>
    <p class="note">Automático sigue el modo de tu iPhone. También podés cambiarlo con el botón ☀︎/☾ de arriba en cada pantalla.</p>

    <h3>Descanso entre series</h3>
    <div class="seg">${[60, 90, 120, 180].map((v) => `<button class="${S.settings.rest === v ? 'on' : ''}" data-a="setRest" data-s="${v}">${fmtDur(v)}</button>`).join('')}</div>
    <p class="note">Cuenta regresiva después de cada serie. Durante el descanso podés sumar o restar 15 segundos.</p>

    <h3>Rutinas</h3>
    <div class="list">
      ${S.routines.map((r) => `<button class="lrow" data-a="editRoutine" data-id="${r.id}"><span class="grow"><b>${esc(r.name)}</b><small>${plural(r.exIds.length, 'ejercicio', 'ejercicios')}</small></span><span class="chev">${I.chev}</span></button>`).join('')}
      <button class="lrow" data-a="newRoutine"><span class="grow"><b>+ Nueva rutina</b></span></button>
    </div>

    <h3>Ejercicios</h3>
    <div class="list"><button class="lrow" data-a="manageEx"><span class="grow"><b>Ver y editar ejercicios</b><small>${S.exercises.length} en tu lista</small></span><span class="chev">${I.chev}</span></button></div>

    <h3>Tus datos</h3>
    <div class="list">
      <button class="lrow" data-a="export"><span class="grow"><b>Exportar backup</b><small>Guardalo en Archivos / iCloud Drive</small></span><span class="chev">${I.chev}</span></button>
      <button class="lrow" data-a="import"><span class="grow"><b>Importar archivo</b><small>Backup (reemplaza) o entrenamientos (agrega)</small></span><span class="chev">${I.chev}</span></button>
    </div>
    <input type="file" id="importFile" accept="application/json,.json" hidden>
    <p class="note">Todo se guarda solo en este teléfono, sin cuentas. Exportá un backup cada tanto para no perder nada.</p>

    ${watchSettings()}

    <p class="note center" style="margin-top:32px">${S.sessions.length} entrenamientos · ${S.runs.length} carreras</p>`;
}

function manageEx() {
  const used = new Set(S.sessions.flatMap((s) => s.items.map((i) => i.exId)));
  sheet(`<div class="sheet-head"><h2>Ejercicios</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    ${GROUPS.map((g) => {
      const xs = S.exercises.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name));
      return xs.length ? `<h3>${g}</h3><div class="list">` + xs.map((e) => `<button class="lrow" data-a="exOpts" data-id="${e.id}">${thumbHTML(e)}<span class="grow"><b>${esc(e.name)}</b><small>${used.has(e.id) ? 'Con historial' : 'Sin usar'}</small></span><span class="chev">${I.dots}</span></button>`).join('') + '</div>' : '';
    }).join('')}
    <p class="note">Para crear uno nuevo, buscalo al agregar ejercicios: si no existe, te ofrece crearlo.</p>`);
}

/* ================= Hojas y diálogos ================= */
let dlgResolve = null;
function sheet(html, cls = '') {
  if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(null); }
  const s = $('#sheet');
  s.innerHTML = `<div class="sheet-bg" data-a="closeSheet"></div><div class="sheet-body ${cls}" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  s.hidden = false; document.body.classList.add('noscroll');
}
function closeSheet() {
  const s = $('#sheet');
  s.hidden = true; s.innerHTML = ''; document.body.classList.remove('noscroll');
  if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(null); }
}
function ask(title, msg, ok = 'Confirmar') {
  return new Promise((res) => {
    sheet(`<div class="dlg"><h3 class="dlg-t">${title}</h3>${msg ? `<p class="dlg-m">${msg}</p>` : ''}
      <button class="btn primary xl block" data-a="dlgOk">${ok}</button><button class="btn ghost block" data-a="closeSheet">Cancelar</button></div>`);
    dlgResolve = (v) => res(!!v);
  });
}
function askText(title, value = '', ok = 'Guardar', placeholder = '') {
  return new Promise((res) => {
    sheet(`<div class="dlg"><h3 class="dlg-t">${title}</h3><input id="dlgIn" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off">
      <button class="btn primary xl block" data-a="dlgOk">${ok}</button><button class="btn ghost block" data-a="closeSheet">Cancelar</button></div>`);
    dlgResolve = (v) => res(v);
    setTimeout(() => { const i = $('#dlgIn'); if (i) { i.focus(); i.select(); } }, 250);
  });
}
function menu(title, items) {
  sheet(`<div class="sheet-head"><h2>${title}</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    <div class="actions">${items.map(([icon, label, act, attrs = '']) => `<button data-a="${act}" ${attrs}>${icon}${label}</button>`).join('')}</div>`);
}

/* Selector de ejercicios (selección múltiple) */
function picker(mode = 'session', onDone = null) {
  ui.pick = { mode, onDone, sel: new Set(), group: 'Todos' };
  sheet(`<div class="sheet-head"><h2>${mode === 'routine' ? 'Ejercicios de la rutina' : 'Agregar ejercicios'}</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    <div class="pick-top"><input id="q" type="search" placeholder="Buscar o crear ejercicio" autocomplete="off" autocorrect="off">
      <div class="chips scroll">${['Todos', ...GROUPS].map((g) => `<button class="chip ${g === 'Todos' ? 'on' : ''}" data-a="pickGroup" data-g="${g}">${g}</button>`).join('')}</div></div>
    <div id="plist"></div>
    <div class="sheet-foot"><button class="btn accent xl block" data-a="pickDone" id="pickBtn" disabled>Elegí ejercicios</button></div>`, 'tall');
  renderPick();
  $('#q').addEventListener('input', renderPick);
}
function renderPick() {
  const p = ui.pick, q = $('#q').value, n = norm(q);
  const inSession = new Set(p.mode === 'session' ? (S.active?.items || []).map((i) => i.exId) : (ui.rdraft?.exIds || []));
  const row = (e) => `<button class="prow ${p.sel.has(e.id) ? 'on' : ''}" data-a="pickToggle" data-id="${e.id}">${thumbHTML(e)}
    <span class="grow"><b>${esc(e.name)}</b><small>${e.group}${inSession.has(e.id) ? ' · ya agregado' : ''}</small></span><span class="pchk">${I.check}</span></button>`;
  let h = '';
  if (q.trim() && !S.exercises.some((e) => norm(e.name) === n)) {
    h += `<div class="create"><b>Crear “${esc(q.trim())}”</b><div class="note" style="margin:2px 0 0">¿Qué grupo muscular trabaja?</div>
      <div class="chips">${GROUPS.map((g) => `<button class="chip" data-a="createEx" data-g="${g}">${g}</button>`).join('')}</div></div>`;
  }
  let list = S.exercises.filter((e) => norm(e.name).includes(n) && (p.group === 'Todos' || e.group === p.group));
  if (!n && p.group === 'Todos') {
    const recent = [];
    for (let k = S.sessions.length - 1; k >= 0 && recent.length < 6; k--)
      S.sessions[k].items.forEach((it) => { if (!recent.includes(it.exId) && recent.length < 6) recent.push(it.exId); });
    if (recent.length) h += '<h3>Recientes</h3>' + recent.map((id) => row(exById(id))).join('');
  }
  GROUPS.forEach((g) => {
    const xs = list.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name));
    if (xs.length) h += `<h3>${g}</h3>` + xs.map(row).join('');
  });
  if (!h) h = '<p class="note center" style="padding:24px">No hay resultados.</p>';
  $('#plist').innerHTML = h;
  updatePickBtn();
}
function updatePickBtn() {
  const n = ui.pick.sel.size, b = $('#pickBtn'); if (!b) return;
  b.disabled = !n;
  b.textContent = n ? `Agregar ${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}` : 'Elegí ejercicios';
}

/* Editor de rutinas */
function routineEditor() {
  const d = ui.rdraft;
  sheet(`<div class="sheet-head"><h2>${d.id ? 'Editar rutina' : 'Nueva rutina'}</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
    <div class="field"><label for="rtName">Nombre</label><input id="rtName" value="${esc(d.name)}" placeholder="Ej: Push, Pierna, Full body" autocomplete="off"></div>
    <h3>Ejercicios</h3>
    ${d.exIds.length ? `<div class="list">${d.exIds.map((id, k) => { const e = exById(id); return `<div class="lrow">${thumbHTML(e)}<span class="grow"><b>${esc(e.name)}</b><small>${e.group}</small></span>
      <button class="icon sm" data-a="rtMove" data-k="${k}" data-d="-1" ${k ? '' : 'disabled'} aria-label="Subir">${I.up}</button>
      <button class="icon sm" data-a="rtMove" data-k="${k}" data-d="1" ${k < d.exIds.length - 1 ? '' : 'disabled'} aria-label="Bajar">${I.down}</button>
      <button class="icon sm" data-a="rtRemove" data-k="${k}" aria-label="Quitar">${I.x}</button></div>`; }).join('')}</div>`
      : '<p class="note">Todavía no agregaste ejercicios.</p>'}
    <button class="btn outline block" data-a="rtAdd">+ Agregar ejercicios</button>
    <button class="btn accent xl block" data-a="rtSave">Guardar rutina</button>
    ${d.id ? `<button class="btn ghost block" data-a="rtDelete">Eliminar rutina</button>` : ''}`);
  $('#rtName').addEventListener('input', (e) => (d.name = e.target.value));
}

/* ================= Lógica de sesión ================= */
function newSet(prev) {
  const pick = (v, p) => (v !== '' && v !== undefined ? v : p);
  return { w: '', r: '', pw: prev ? pick(prev.w, prev.pw) : undefined, pr: prev ? pick(prev.r, prev.pr) : undefined, done: false };
}
function addExercise(id) {
  const last = lastFor(id);
  const sets = last ? last.sets.map((s) => ({ w: '', r: '', pw: s.w || '', pr: s.r, done: false })) : [newSet(), newSet(), newSet()];
  S.active.items.push({ exId: id, sets });
}
function startSession(name, exIds, routineId) {
  S.active = { start: Date.now(), name: name || '', routineId: routineId || null, items: [], rest: null };
  exIds.forEach(addExercise); save(); view = 'train'; closeSheet(); render(); window.scrollTo(0, 0);
}
function closeRest() {
  const a = S.active;
  if (!a || !a.rest) return;
  const s = a.items[a.rest.i]?.sets[a.rest.j];
  if (s && s.done) s.rest = Math.round((Date.now() - a.rest.t) / 1000);
  a.rest = null;
}

async function finish() {
  const a = S.active;
  const pending = a.items.reduce((x, it) => x + it.sets.filter((s) => !s.done).length, 0);
  const doneCount = a.items.reduce((x, it) => x + it.sets.filter((s) => s.done).length, 0);
  if (!doneCount) {
    if (await ask('No marcaste ninguna serie', 'Si terminás ahora, el entrenamiento no se guarda.', 'Descartar entrenamiento')) { S.active = null; save(); render(); }
    return;
  }
  if (pending && !(await ask('¿Terminar entrenamiento?', `Quedan ${plural(pending, 'serie', 'series')} sin marcar; no se van a guardar.`, 'Terminar y guardar'))) return;
  closeRest();
  const items = a.items.map((it) => ({
    exId: it.exId,
    sets: it.sets.filter((s) => s.done).map((s) => ({ w: num(s.w), r: Math.round(num(s.r)), rest: s.rest || 0 })),
  })).filter((it) => it.sets.length);

  // comparación con la vez anterior y récords (antes de guardar)
  let improved = 0;
  const cmp = items.map((it) => {
    const ex = exById(it.exId), last = lastFor(it.exId), best = bestFor(it.exId);
    const e = Math.max(...it.sets.map((x) => e1rm(x.w, x.r))), w = Math.max(...it.sets.map((x) => x.w));
    const vol = it.sets.reduce((s, x) => s + x.w * x.r, 0), reps = it.sets.reduce((s, x) => s + x.r, 0);
    let tag = 'Primera vez', up = false, pr = '';
    if (last) {
      const le = Math.max(...last.sets.map((x) => e1rm(x.w, x.r))), lw = Math.max(...last.sets.map((x) => x.w));
      const lv = last.sets.reduce((s, x) => s + x.w * x.r, 0), lr = last.sets.reduce((s, x) => s + x.r, 0);
      if (w > lw) { tag = `+${fmtNum(w - lw, 2)} kg`; up = true; }
      else if (e > le + 0.05) { tag = `+${fmtNum(((e - le) / le) * 100, 0)}% fuerza`; up = true; }
      else if (vol > lv + 0.05 || (!w && reps > lr)) { tag = 'Más volumen'; up = true; }
      else if (Math.abs(e - le) < 0.05 && vol >= lv - 0.05) tag = 'Igual';
      else tag = 'Por debajo';
      if (up) improved++;
    }
    if (best.n && w > best.w && w > 0) pr = `Nuevo peso máximo en ${ex.name}: ${fmtNum(w, 2)} kg`;
    else if (best.n && e > best.e1rm + 0.05) pr = `Nuevo 1RM estimado en ${ex.name}: ${fmtNum(e, 1)} kg`;
    return { ex, tag, up, pr };
  });
  const ses = { id: uid(), start: a.start, end: Date.now(), name: a.name || '', routineId: a.routineId || null, items };
  S.sessions.push(ses); S.active = null; save(); render();
  const compared = cmp.filter((c) => c.tag !== 'Primera vez').length;
  const prs = cmp.filter((c) => c.pr);
  sheet(`<div class="done-hero"><div class="badge">${I.check}</div><h2>Entrenamiento completo</h2>
      <p class="muted" style="margin:6px 0 0">${compared ? (improved ? `Mejoraste en ${improved} de ${compared} ejercicios respecto a la vez anterior.` : 'No todos los días se mejora: sumar un entrenamiento más es lo que cuenta.') : 'Ya tenés tu punto de partida para medir el progreso.'}</p></div>
    <div class="kpis"><div><b>${fmtDur((ses.end - ses.start) / 1000)}</b><span>duración</span></div><div><b>${sessionSets(ses)}</b><span>series</span></div><div><b>${fmtNum(sessionVolume(ses), 0)}</b><span>kg de volumen</span></div></div>
    ${prs.length ? `<h3>Récords</h3>${prs.map((c) => `<div class="pr"><span class="star">★</span> ${esc(c.pr)}</div>`).join('')}` : ''}
    <h3>Vs la vez anterior</h3>
    <div>${cmp.map((c) => `<div class="cmp">${thumbHTML(c.ex)}<span class="grow">${esc(c.ex.name)}</span><span class="tag ${c.up ? 'up' : ''}">${c.tag}</span></div>`).join('')}</div>
    ${ses.routineId ? '' : `<button class="btn outline block" data-a="saveRoutine" data-id="${ses.id}">Guardar como rutina</button>`}
    <button class="btn primary xl block" data-a="closeSheet">Listo</button>`);
}

/* ================= Apple Watch (Atajos + ntfy) ================= */
// Al terminar una carrera en el Watch, un Atajo de iPhone suma la distancia desde Salud y la publica
// en un canal privado de ntfy.sh (gratis, sin cuentas; los mensajes duran 12 h). Sessions la trae al abrirse.
const NTFY = 'https://ntfy.sh/';
let syncing = false;
const watchUrl = () => NTFY + S.watch.topic;

function watchCard() {
  if (!S.watch.topic || !S.watch.lastRun) {
    return `<button class="card strava-cta" data-a="settings"><span class="grow"><b>Conectá tu Apple Watch</b><small>Tus carreras se cargan solas al terminar.</small></span><span class="chev">${I.chev}</span></button>`;
  }
  const ls = S.watch.lastSync;
  return `<div class="strava-bar"><span><span class="sdot"></span>Apple Watch · ${syncing ? 'buscando…' : ls ? 'revisado ' + agoTime(ls) : 'conectado'}</span>
    <button class="link" data-a="watchSync" ${syncing ? 'disabled' : ''}>Buscar ahora</button></div>`;
}
function agoTime(t) {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : ago(t);
}
const copyBox = (text) => `<button class="copybox" data-a="copyText" data-text="${esc(text)}"><code>${esc(text)}</code><span>Copiar</span></button>`;

function watchSettings() {
  const w = S.watch;
  if (!w.topic) return `<h3>Apple Watch · carreras automáticas</h3>
    <div class="card"><p class="note" style="margin-top:0">Cuando terminás de correr con el Watch, un Atajo del iPhone manda la distancia y el tiempo a Sessions, y aparecen solas al abrir la app. Se configura una sola vez (~15 min).</p>
    <button class="btn accent xl block" data-a="watchSetup">Empezar configuración</button></div>`;
  return `<h3>Apple Watch · carreras automáticas</h3>
    <div class="card">
      <p class="note" style="margin-top:0">${w.lastRun ? `<b>Funcionando.</b> Última carrera recibida ${agoTime(w.lastRun)}.` : 'Seguí estos pasos en la app <b>Atajos</b> del iPhone. Al terminar, salí a correr (o hacé una prueba corta) y abrí Sessions.'}</p>
      <p class="note"><b>Tu dirección privada</b> (no la compartas):</p>
      ${copyBox(watchUrl())}
      <details class="guide" ${w.lastRun ? '' : 'open'}>
        <summary>Paso a paso del Atajo</summary>
        <p class="guide-h">Automatización 1 · al empezar a correr</p>
        <ol class="steps">
          <li>Atajos → <b>Automatización</b> → <b>+</b> → <b>Entrenamiento del Apple Watch</b>.</li>
          <li>Elegí <b>Empieza</b>, tipo <b>Correr</b> (y Correr en interiores si querés) → <b>Ejecutar inmediatamente</b> → Siguiente → <b>Nuevo atajo en blanco</b>.</li>
          <li>Agregá <b>Fecha actual</b>, después <b>Aplicar formato a Fecha</b> con formato <b>ISO 8601</b> y <b>Incluir hora</b> activado, y después <b>Guardar</b> la <b>Fecha formateada</b>.</li>
          <li>En <b>Guardar</b> tocá la <b>flecha azul ›</b> para ver las opciones: desactivá “Preguntar dónde guardar”, en <b>Subruta</b> escribí <code>sessions-inicio.txt</code> y activá <b>Sobrescribir si existe</b>.</li>
        </ol>
        <p class="guide-h">Automatización 2 · al terminar de correr</p>
        <ol class="steps">
          <li>Nueva automatización → <b>Entrenamiento del Apple Watch</b> → <b>Termina</b>, tipo <b>Correr</b> → <b>Ejecutar inmediatamente</b> → atajo en blanco.</li>
          <li><b>Obtener archivo de la carpeta</b>: Shortcuts, ruta <code>sessions-inicio.txt</code>.</li>
          <li><b>Obtener fechas de</b> (el archivo).</li>
          <li><b>Buscar muestras de Salud</b> donde <b>Tipo</b> es <b>Distancia de caminata y carrera</b> y <b>Fecha de inicio</b> es <b>posterior a</b> la fecha del paso anterior. Unidad: <b>km</b>.</li>
          <li><b>Calcular estadísticas</b> → <b>Suma</b> de las muestras.</li>
          <li><b>Fecha actual</b> → <b>Aplicar formato a Fecha</b> con <b>ISO 8601</b> e <b>Incluir hora</b> activado (es el fin).</li>
          <li><b>Obtener contenido de URL</b>: pegá tu dirección privada; en la flecha › elegí método <b>POST</b> y cuerpo <b>JSON</b> con tres campos: <code>km</code> (número: la Suma), <code>start</code> (texto: el <b>Archivo</b> del paso 2) y <code>end</code> (texto: la Fecha formateada del paso anterior).</li>
        </ol>
        <p class="note">Los nombres pueden variar un poco según la versión de iOS. Si no encontrás algo, avisame con una captura.</p>
      </details>
      <button class="btn outline block" data-a="watchSync">Buscar carreras ahora</button>
      <button class="btn ghost block" data-a="watchReset">Generar otra dirección</button>
      <p class="note">El envío pasa por ntfy.sh, un servicio gratuito sin cuentas. Solo viaja distancia, inicio y fin, a una dirección que solo vos conocés. Los mensajes se borran a las 12 h, así que abrí Sessions dentro de ese tiempo.</p>
    </div>`;
}

async function watchSync(manual = false) {
  const w = S.watch;
  if (!w.topic || syncing) return;
  if (!navigator.onLine) { if (manual) toast('Sin conexión'); return; }
  syncing = true; if (view === 'run') render();
  let added = 0;
  try {
    const r = await fetch(`${watchUrl()}/json?poll=1&since=${w.since || '12h'}`);
    if (!r.ok) throw new Error('ntfy ' + r.status);
    const known = new Set([...S.runs.map((x) => x.wid).filter(Boolean), ...(w.ignored || [])]);
    for (const line of (await r.text()).split('\n')) {
      if (!line.trim()) continue;
      let m; try { m = JSON.parse(line); } catch (e) { continue; }
      if (m.event !== 'message') continue;
      w.since = m.id;
      if (known.has(m.id)) continue;
      let d; try { d = JSON.parse(m.message); } catch (e) { continue; }
      const km = num(d.km), t0 = Date.parse(d.start), t1 = Date.parse(d.end) || m.time * 1000;
      if (!(km >= 0.2) || !(t1 > t0)) continue;
      S.runs.push({ id: uid(), wid: m.id, source: 'watch', km: Math.round(km * 100) / 100, sec: Math.round((t1 - t0) / 1000), date: t0, notes: '' });
      known.add(m.id); added++; w.lastRun = Date.now();
    }
    w.lastSync = Date.now();
    S.runs.sort((a, b) => a.date - b.date); save();
    if (added) toast(`${added === 1 ? 'Carrera nueva' : added + ' carreras nuevas'} del Apple Watch`);
    else if (manual) toast('No hay carreras nuevas');
  } catch (e) {
    if (manual) toast('No se pudo revisar. Probá de nuevo.');
  } finally { syncing = false; if (view === 'run' || view === 'settings' || added) render(); }
}

/* Agrega entrenamientos/rutinas de un archivo sin reemplazar nada (ejercicios por nombre) */
function mergeImport(d) {
  const byName = new Map(S.exercises.map((e) => [norm(e.name), e]));
  const exId = (name, group) => {
    let e = byName.get(norm(name));
    if (!e) { e = { id: uid(), name, group: GROUPS.includes(group) ? group : 'Otro' }; S.exercises.push(e); byName.set(norm(name), e); }
    return e.id;
  };
  (d.exercises || []).forEach((x) => exId(x.name, x.group));
  const rByName = new Map(S.routines.map((r) => [norm(r.name), r]));
  let nr = 0, ns = 0;
  (d.routines || []).forEach((r) => {
    if (rByName.has(norm(r.name))) return;
    const nrr = { id: uid(), name: r.name, exIds: r.exercises.map((n) => exId(n)) };
    S.routines.push(nrr); rByName.set(norm(r.name), nrr); nr++;
  });
  const have = new Set(S.sessions.map((x) => x.mid).filter(Boolean));
  (d.sessions || []).forEach((x, k) => {
    if (x.mid && have.has(x.mid)) return;
    const start = x.date ? Date.parse(x.date) : Date.UTC(2000, 0, 1) + k * DAY;
    const rt = x.routine && rByName.get(norm(x.routine));
    S.sessions.push({
      id: uid(), mid: x.mid, start, end: start, name: x.name || '', routineId: rt ? rt.id : null, undated: !x.date,
      items: x.items.map((it) => ({ exId: exId(it.ex, it.group), sets: it.sets.map((z) => ({ w: num(z.w), r: Math.round(num(z.r)), rest: 0 })) })),
    });
    ns++;
  });
  S.sessions.sort((a, b) => a.start - b.start); save(); render();
  toast(ns || nr ? `Agregados ${ns} entrenamientos y ${nr} rutinas` : 'Ya estaban cargados');
}

/* Datos incluidos con la app que se agregan solos una única vez (data/*.json) */
const AUTO_IMPORTS = ['previos', 'remo-maquina'];
async function autoImports() {
  S.imported = S.imported || [];
  for (const name of AUTO_IMPORTS) {
    if (S.imported.includes(name)) continue;
    try {
      const r = await fetch(`data/${name}.json`, { cache: 'no-store' });
      if (!r.ok) continue;
      const d = await r.json();
      S.imported.push(name);
      mergeImport(d);
      toast(d.toast || 'Se agregaron tus entrenamientos anteriores');
    } catch (e) { /* sin conexión: se intenta la próxima vez */ }
  }
}

/* ================= Acciones ================= */
const ACT = {
  go(el) { view = el.dataset.v; closeSheet(); render(); window.scrollTo(0, 0); },
  settings() { ui.prevView = view; view = 'settings'; render(); window.scrollTo(0, 0); },
  closeSheet,
  dlgOk() {
    const inp = $('#dlgIn'), v = inp ? inp.value.trim() || null : true, r = dlgResolve;
    dlgResolve = null; closeSheet(); if (r) r(v);
  },

  /* sesión */
  async start() {
    if (S.active) { view = 'train'; render(); return; }
    startSession('', [], null); picker('session');
  },
  async startRoutine(el) {
    const r = S.routines.find((x) => x.id === el.dataset.id); if (!r) return;
    startSession(r.name, r.exIds, r.id);
  },
  pick() { picker('session'); },
  pickGroup(el) {
    ui.pick.group = el.dataset.g;
    document.querySelectorAll('[data-a=pickGroup]').forEach((c) => c.classList.toggle('on', c === el));
    renderPick();
  },
  pickToggle(el) {
    const id = el.dataset.id, sel = ui.pick.sel;
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    document.querySelectorAll(`.prow[data-id="${id}"]`).forEach((r) => r.classList.toggle('on', sel.has(id)));
    haptic(); updatePickBtn();
  },
  pickDone() {
    const ids = [...ui.pick.sel], p = ui.pick;
    if (p.mode === 'session') {
      ids.forEach(addExercise); save(); closeSheet(); render();
      setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
    } else if (p.onDone) p.onDone(ids);
  },
  createEx(el) {
    const name = $('#q').value.trim(); if (!name) return;
    const ex = { id: uid(), name, group: el.dataset.g }; S.exercises.push(ex); save();
    ui.pick.sel.add(ex.id); $('#q').value = ''; renderPick(); toast(`“${name}” creado`);
  },
  exMenu(el) {
    const i = +el.dataset.i, it = S.active.items[i], ex = exById(it.exId), n = S.active.items.length;
    menu(esc(ex.name), [
      ...(imgFor(ex) ? [[I.img, 'Ver técnica', 'showImg', `data-id="${ex.id}"`]] : []),
      ...(i > 0 ? [[I.up, 'Mover arriba', 'exMove', `data-i="${i}" data-d="-1"`]] : []),
      ...(i < n - 1 ? [[I.down, 'Mover abajo', 'exMove', `data-i="${i}" data-d="1"`]] : []),
      ...(it.sets.length > 1 ? [[I.minus, 'Quitar última serie', 'rmSet', `data-i="${i}"`]] : []),
      [I.trash, 'Quitar ejercicio', 'rmEx', `data-i="${i}"`],
    ]);
  },
  exMove(el) {
    const i = +el.dataset.i, j = i + +el.dataset.d, items = S.active.items;
    [items[i], items[j]] = [items[j], items[i]];
    const r = S.active.rest; if (r) { if (r.i === i) r.i = j; else if (r.i === j) r.i = i; }
    save(); closeSheet(); render();
  },
  async rmEx(el) {
    const i = +el.dataset.i, it = S.active.items[i];
    if (it.sets.some((s) => s.done) && !(await ask(`¿Quitar ${esc(exById(it.exId).name)}?`, 'Las series marcadas de este ejercicio no se van a guardar.', 'Quitar'))) return;
    const r = S.active.rest;
    if (r && r.i === i) S.active.rest = null; else if (r && r.i > i) r.i--;
    S.active.items.splice(i, 1); save(); closeSheet(); render();
  },
  addSet(el) { const sets = S.active.items[+el.dataset.i].sets; sets.push(newSet(sets[sets.length - 1])); save(); render(); },
  rmSet(el) {
    const i = +el.dataset.i, sets = S.active.items[i].sets, r = S.active.rest;
    if (r && r.i === i && r.j === sets.length - 1) S.active.rest = null;
    sets.pop(); save(); closeSheet(); render();
  },
  usePrev(el) {
    const i = +el.dataset.i, j = +el.dataset.j, it = S.active.items[i], prev = lastFor(it.exId)?.sets[j], s = it.sets[j];
    if (!prev) return; s.w = prev.w ? dec(prev.w) : ''; s.r = String(prev.r); haptic(); save(); render();
  },
  toggle(el) {
    const a = S.active, i = +el.dataset.i, j = +el.dataset.j, s = a.items[i].sets[j];
    if (!s.done) {
      if (s.w === '' && s.pw !== undefined) s.w = dec(s.pw);
      if (s.r === '' && s.pr !== undefined) s.r = String(s.pr);
      if (!(num(s.r) > 0)) { toast('Cargá las repeticiones'); document.querySelector(`[data-f=r][data-i="${i}"][data-j="${j}"]`)?.focus(); return; }
      closeRest();
      s.done = true; s.t = Date.now();
      a.rest = { i, j, t: Date.now(), target: S.settings.rest };
      unlockAudio(); haptic();
    } else {
      s.done = false; delete s.rest;
      if (a.rest && a.rest.i === i && a.rest.j === j) a.rest = null;
    }
    save(); render();
  },
  restAdj(el) {
    const r = S.active?.rest; if (!r) return;
    r.target = Math.max(15, (r.target || S.settings.rest) + +el.dataset.d);
    if ((Date.now() - r.t) / 1000 < r.target) r.beeped = false;
    save(); floating();
  },
  restDone() { closeRest(); save(); render(); },
  finish,
  async discard() {
    if (await ask('¿Descartar entrenamiento?', 'Se pierde todo lo que cargaste en esta sesión.', 'Descartar')) { S.active = null; save(); render(); }
  },
  showImg(el) {
    const ex = exById(el.dataset.id), img = imgFor(ex); if (!img) return;
    sheet(`<div class="sheet-head"><h2>${esc(ex.name)}</h2><button class="icon" data-a="closeSheet" aria-label="Cerrar">${I.x}</button></div>
      <div class="ximg"><img src="${img}" alt="Técnica de ${esc(ex.name)}"></div>
      <div class="ximg-cap"><span>Inicio</span><span>Final</span></div>
      <p class="note"><span class="reddot"></span>En rojo, el músculo que deberías sentir trabajar.</p>`);
  },

  /* historial */
  session(el) { sessionDetail(el.dataset.id); },
  async repeatSession(el) {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    if (S.active && !(await ask('Ya hay un entrenamiento en curso', 'Si empezás otro, se descarta el actual.', 'Descartar y empezar'))) return;
    startSession(s.name, s.items.map((it) => it.exId), s.routineId);
  },
  async delSession(el) {
    const id = el.dataset.id;
    if (!(await ask('¿Eliminar entrenamiento?', 'No se puede deshacer.', 'Eliminar'))) return;
    S.sessions = S.sessions.filter((s) => s.id !== id); save(); render(); toast('Entrenamiento eliminado');
  },
  async saveRoutine(el) {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    const name = await askText('Nombre de la rutina', s.name || '', 'Guardar', 'Ej: Push, Pierna');
    if (!name) return;
    S.routines.push({ id: uid(), name, exIds: s.items.map((it) => it.exId) });
    s.routineId = S.routines[S.routines.length - 1].id;
    save(); render(); toast('Rutina guardada');
  },

  /* rutinas */
  newRoutine() { ui.rdraft = { id: null, name: '', exIds: [] }; routineEditor(); },
  editRoutine(el) { const r = S.routines.find((x) => x.id === el.dataset.id); ui.rdraft = { id: r.id, name: r.name, exIds: [...r.exIds] }; routineEditor(); },
  rtMove(el) { const k = +el.dataset.k, j = k + +el.dataset.d, a = ui.rdraft.exIds; [a[k], a[j]] = [a[j], a[k]]; routineEditor(); },
  rtRemove(el) { ui.rdraft.exIds.splice(+el.dataset.k, 1); routineEditor(); },
  rtAdd() { picker('routine', (ids) => { ids.forEach((id) => { if (!ui.rdraft.exIds.includes(id)) ui.rdraft.exIds.push(id); }); routineEditor(); }); },
  rtSave() {
    const d = ui.rdraft, name = d.name.trim();
    if (!name) { toast('Poné un nombre'); $('#rtName').focus(); return; }
    if (!d.exIds.length) { toast('Agregá al menos un ejercicio'); return; }
    const r = S.routines.find((x) => x.id === d.id);
    if (r) Object.assign(r, { name, exIds: d.exIds }); else S.routines.push({ id: uid(), name, exIds: d.exIds });
    save(); closeSheet(); render(); toast('Rutina guardada');
  },
  async rtDelete() {
    const id = ui.rdraft.id;
    if (!(await ask('¿Eliminar rutina?', 'Tus entrenamientos registrados no se borran.', 'Eliminar'))) return;
    S.routines = S.routines.filter((r) => r.id !== id); save(); render(); toast('Rutina eliminada');
  },

  /* ejercicios */
  manageEx,
  exOpts(el) {
    const e = exById(el.dataset.id), used = S.sessions.some((s) => s.items.some((i) => i.exId === e.id));
    menu(esc(e.name), [
      ...(imgFor(e) ? [[I.img, 'Ver técnica', 'showImg', `data-id="${e.id}"`]] : []),
      [I.edit, 'Renombrar', 'renEx', `data-id="${e.id}"`],
      ...(used ? [] : [[I.trash, 'Eliminar', 'delEx', `data-id="${e.id}"`]]),
    ]);
  },
  async renEx(el) {
    const e = exById(el.dataset.id);
    const name = await askText('Renombrar ejercicio', e.name);
    if (name) { e.name = name; save(); render(); } manageEx();
  },
  async delEx(el) {
    const id = el.dataset.id;
    if (!(await ask(`¿Eliminar ${esc(exById(id).name)}?`, '', 'Eliminar'))) { manageEx(); return; }
    S.exercises = S.exercises.filter((x) => x.id !== id);
    S.routines.forEach((r) => (r.exIds = r.exIds.filter((x) => x !== id)));
    save(); render(); manageEx();
  },

  /* progreso */
  metric(el) { ui.metric = el.dataset.m; render(); },
  setRest(el) { S.settings.rest = +el.dataset.s; save(); render(); },
  toggleTheme() { S.settings.theme = isDark() ? 'light' : 'dark'; save(); applyTheme(true); render(); haptic(); },
  setTheme(el) { S.settings.theme = el.dataset.t; save(); applyTheme(true); render(); },

  /* correr */
  runForm(el) { runForm(el.dataset.id || null); },
  saveRun(el) {
    const km = num($('#rKm').value), sec = num($('#rH').value) * 3600 + num($('#rM').value) * 60 + num($('#rS').value);
    if (!(km > 0)) { toast('Cargá la distancia'); return; }
    if (!(sec > 0)) { toast('Cargá el tiempo'); return; }
    const date = $('#rDate').value ? fromISO($('#rDate').value) : Date.now(), notes = $('#rN').value.trim();
    const id = el.dataset.id, r = S.runs.find((x) => x.id === id);
    if (r) Object.assign(r, { km, sec, date, notes }); else S.runs.push({ id: uid(), km, sec, date, notes });
    S.runs.sort((a, b) => a.date - b.date); save(); closeSheet(); view = 'run'; render(); toast('Carrera guardada');
  },
  async delRun(el) {
    const id = el.dataset.id;
    if (!(await ask('¿Eliminar carrera?', 'No se puede deshacer.', 'Eliminar'))) return;
    const run = S.runs.find((r) => r.id === id);
    if (run && run.wid) S.watch.ignored = [...(S.watch.ignored || []), run.wid];
    S.runs = S.runs.filter((r) => r.id !== id); save(); render();
  },

  /* apple watch */
  watchSetup() { S.watch.topic = 'sessions-' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''); save(); render(); },
  watchSync() { watchSync(true); },
  async copyText(el) {
    try { await navigator.clipboard.writeText(el.dataset.text); toast('Copiado'); } catch (e) { toast('Mantené apretado el texto para copiarlo'); }
  },
  async watchReset() {
    if (!(await ask('¿Generar una dirección nueva?', 'La anterior deja de funcionar: vas a tener que actualizar la dirección en tu Atajo.', 'Generar nueva'))) return;
    delete S.watch.since; ACT.watchSetup();
  },

  /* datos */  /* datos */
  async export() {
    const json = JSON.stringify(S, null, 1), name = `sessions-${toISO(Date.now())}.json`;
    const file = new File([json], name, { type: 'application/json' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } }
    catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  import() { $('#importFile').click(); },
};

/* ================= Eventos ================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.tagName === 'SELECT' || el.disabled) return;
  const fn = ACT[el.dataset.a]; if (fn) fn(el);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.f && S.active) {
    const s = S.active.items[+el.dataset.i]?.sets[+el.dataset.j];
    if (s) { s[el.dataset.f] = el.value; save(); }
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'dlgIn') ACT.dlgOk();
  if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.a === 'pickProg') { ui.progEx = el.value; render(); }
  if (el.id === 'importFile' && el.files[0]) {
    const file = el.files[0]; el.value = '';
    try {
      const d = JSON.parse(await file.text());
      if (d && d.kind === 'sessions-merge') {
        if (await ask('¿Agregar entrenamientos?', `${d.sessions.length} entrenamientos y ${(d.routines || []).length} rutinas. No se borra nada de lo que ya tenés.`, 'Agregar')) mergeImport(d);
        return;
      }
      if (!d || !d.v || !Array.isArray(d.sessions)) throw new Error();
      if (!(await ask('¿Importar backup?', `Tiene ${d.sessions.length} entrenamientos y ${(d.runs || []).length} carreras. Reemplaza los datos actuales.`, 'Importar'))) return;
      const keep = S.watch; S = normalize(d); if (!S.watch.topic) S.watch = keep; save(); render(); toast('Backup importado');
    } catch (err) { toast('Archivo inválido'); }
  }
});
document.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.f) setTimeout(() => e.target.select(), 0); });

/* Atajo desde iPhone: #run?km=5.2&min=28.5&date=2026-11-27 */
function handleHash() {
  if (!location.hash.startsWith('#run')) return;
  const p = new URLSearchParams(location.hash.split('?')[1] || '');
  const km = num(p.get('km')), sec = num(p.get('min')) * 60 + num(p.get('sec'));
  const date = p.get('date') && /^\d{4}-\d{2}-\d{2}/.test(p.get('date')) ? fromISO(p.get('date').slice(0, 10)) : Date.now();
  history.replaceState(null, '', location.pathname + location.search);
  view = 'run'; render();
  runForm(null, { km, sec, date });
}

/* ================= Inicio ================= */
setInterval(() => {
  if (!S.active) return;
  const el = document.getElementById('elapsed');
  if (el) el.textContent = fmtDur((Date.now() - S.active.start) / 1000);
  floating();
}, 1000);

applyTheme();
render();
handleHash();
watchSync(false);
autoImports();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') watchSync(false); });
window.addEventListener('hashchange', handleHash);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
