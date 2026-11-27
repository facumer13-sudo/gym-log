'use strict';

/* ---------- Datos ---------- */
const KEY = 'gymlog.v1';
const DAY = 864e5;
const GROUPS = ['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Core', 'Otro'];
const SEED = [
  ['Press banca', 'Pecho'], ['Press inclinado mancuernas', 'Pecho'], ['Aperturas', 'Pecho'], ['Fondos', 'Pecho'],
  ['Dominadas', 'Espalda'], ['Jalón al pecho', 'Espalda'], ['Remo con barra', 'Espalda'], ['Remo con mancuerna', 'Espalda'],
  ['Remo en polea', 'Espalda'], ['Peso muerto', 'Espalda'],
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
  'remo en polea': 'remo-en-polea', 'peso muerto': 'peso-muerto', 'sentadilla': 'sentadilla', 'prensa': 'prensa',
  'peso muerto rumano': 'peso-muerto-rumano', 'hip thrust': 'hip-thrust', 'zancadas': 'zancadas', 'extension de cuadriceps': 'extension-de-cuadriceps',
  'curl femoral': 'curl-femoral', 'gemelos': 'gemelos', 'press militar': 'press-militar', 'elevaciones laterales': 'elevaciones-laterales',
  'face pull': 'face-pull', 'curl biceps': 'curl-biceps', 'curl martillo': 'curl-martillo', 'extension triceps polea': 'extension-triceps-polea',
  'press frances': 'press-frances', 'plancha': 'plancha', 'abdominales': 'abdominales', 'rueda abdominal': 'rueda-abdominal',
};
const imgFor = (ex) => { const s = IMGS[String(ex.name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()]; return s ? `img/${s}.jpg` : null; };

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const seed = () => ({
  v: 1,
  exercises: SEED.map(([name, group]) => ({ id: uid(), name, group })),
  sessions: [], routines: [], runs: [], active: null,
  settings: { rest: 90 },
});

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.v) return normalize(d);
  } catch (e) {}
  return seed();
}
function normalize(d) {
  const base = seed();
  for (const k of ['exercises', 'sessions', 'routines', 'runs']) if (!Array.isArray(d[k])) d[k] = k === 'exercises' ? base.exercises : [];
  d.settings = Object.assign({ rest: 90 }, d.settings);
  d.sessions.sort((a, b) => a.start - b.start);
  d.runs.sort((a, b) => a.date - b.date);
  return d;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar'); }
}

let S = load();
let view = 'train';
let ui = { progEx: null, metric: 'e1rm' };

/* ---------- Utilidades ---------- */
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
const fmtDate = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('es-AR', o);
const fmtLong = (t) => fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' });
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const e1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0);
const dayKey = (t) => new Date(t).toDateString();
const toISO = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const exById = (id) => S.exercises.find((e) => e.id === id) || { id, name: '(eliminado)', group: 'Otro' };
const setTxt = (s) => (s.w ? `${fmtNum(s.w, 2)}×${s.r}` : `${s.r} reps`);
const pace = (sec, km) => (km > 0 ? fmtDur(sec / km) : '–');

function weekStart(t) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
function addWeeks(t, n) { const d = new Date(t); d.setDate(d.getDate() + 7 * n); return d.getTime(); }

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2200);
}

let audioCtx = null;
function unlockAudio() {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
}
function beep() {
  try {
    if (!audioCtx) return;
    [0, 0.25].forEach((d) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + d;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.start(t); o.stop(t + 0.2);
    });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
}

/* ---------- Consultas ---------- */
function lastFor(exId) {
  for (let k = S.sessions.length - 1; k >= 0; k--) {
    const s = S.sessions[k], it = s.items.find((x) => x.exId === exId);
    if (it) return { date: s.start, sets: it.sets };
  }
  return null;
}
function historyFor(exId) {
  return S.sessions.flatMap((s) => {
    const it = s.items.find((x) => x.exId === exId);
    if (!it) return [];
    return [{
      t: s.start, sets: it.sets,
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
function activityWeeks() {
  const set = new Set();
  S.sessions.forEach((s) => set.add(weekStart(s.start)));
  S.runs.forEach((r) => set.add(weekStart(r.date)));
  return set;
}
function streak() {
  const weeks = activityWeeks();
  let w = weekStart(Date.now());
  if (!weeks.has(w)) w = weekStart(addWeeks(w, -1) + DAY);
  let n = 0;
  while (weeks.has(w)) { n++; w = weekStart(addWeeks(w, -1) + DAY); }
  return n;
}
const sessionVolume = (s) => s.items.reduce((a, it) => a + it.sets.reduce((b, x) => b + x.w * x.r, 0), 0);
const sessionSets = (s) => s.items.reduce((a, it) => a + it.sets.length, 0);

/* ---------- Vistas ---------- */
const GEAR = '<svg viewBox="0 0 24 24"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>';
const head = (t, extra = '') =>
  `<header class="top"><h1>${t}</h1><div>${extra}<button class="icon" data-a="go" data-v="settings" aria-label="Ajustes">${GEAR}</button></div></header>`;
const empty = (msg) => `<div class="empty">${msg}</div>`;

function render() {
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
  const views = { train: vTrain, history: vHistory, progress: vProgress, run: vRun, settings: vSettings };
  $('#main').innerHTML = views[view]();
  restBar();
}

/* Entrenar */
function vTrain() {
  const a = S.active;
  if (!a) {
    const ws = weekStart(Date.now());
    const wk = S.sessions.filter((s) => s.start >= ws).length;
    const km = S.runs.filter((r) => r.date >= ws).reduce((x, r) => x + r.km, 0);
    const last = S.sessions[S.sessions.length - 1];
    return head('Entrenar') + `
      <div class="stats">
        <div><b>${wk}</b><span>sesiones esta semana</span></div>
        <div><b>${fmtNum(km, 1)}</b><span>km corridos esta semana</span></div>
        <div><b>${streak()}</b><span>semanas seguidas activo</span></div>
      </div>
      <button class="btn primary block" data-a="start">Empezar sesión libre</button>
      <h2>Rutinas</h2>
      ${S.routines.length
        ? `<ul class="list">${S.routines.map((r) => `<li><button class="row" data-a="startRoutine" data-id="${r.id}">
            <span><b>${esc(r.name)}</b><small>${r.exIds.map((id) => esc(exById(id).name)).join(' · ')}</small></span><span class="chev">›</span></button></li>`).join('')}</ul>`
        : `<p class="note">Todavía no tenés rutinas. Al terminar una sesión podés guardarla como rutina para repetirla con un toque.</p>`}
      ${last ? `<h2>Última sesión</h2><ul class="list"><li>${sessionRow(last)}</li></ul>` : ''}`;
  }
  return `<header class="top"><div><small class="muted">${esc(a.name || 'Sesión libre')}</small><h1 id="elapsed">${fmtDur((Date.now() - a.start) / 1000)}</h1></div>
      <div><button class="btn primary" data-a="finish">Terminar</button></div></header>
    ${a.items.length ? '' : '<p class="note">Agregá tu primer ejercicio. Al marcar una serie con ✓ arranca el timer de descanso.</p>'}
    ${a.items.map(exCard).join('')}
    <button class="btn block" data-a="pick">+ Agregar ejercicio</button>
    <button class="btn link block" data-a="discard">Descartar sesión</button>`;
}

function exCard(it, i) {
  const ex = exById(it.exId), last = lastFor(it.exId), img = imgFor(ex);
  const lastTxt = last ? `Última vez · ${fmtDate(last.date)}: ${last.sets.map(setTxt).join('  ')}` : 'Primera vez con este ejercicio';
  return `<section class="card ex">
    <div class="exhead">${img ? `<button class="thumb" data-a="showImg" data-id="${ex.id}" aria-label="Ver técnica"><img src="${img}" alt="" loading="lazy"></button>` : ''}
      <div class="exname"><b>${esc(ex.name)}</b><small class="muted">${lastTxt}</small></div>
      <button class="icon" data-a="rmEx" data-i="${i}" aria-label="Quitar ejercicio">×</button></div>
    <div class="setgrid">
      <span class="h" style="text-align:center">#</span><span class="h" style="text-align:center">kg</span><span class="h" style="text-align:center">reps</span><span></span>
      ${it.sets.map((s, j) => `
        <span class="n">${j + 1}</span>
        <input class="${s.done ? 'done' : ''}" inputmode="decimal" data-f="w" data-i="${i}" data-j="${j}" value="${esc(s.w)}" placeholder="${s.pw ?? ''}">
        <input class="${s.done ? 'done' : ''}" inputmode="numeric" data-f="r" data-i="${i}" data-j="${j}" value="${esc(s.r)}" placeholder="${s.pr ?? ''}">
        <button class="chk ${s.done ? 'on' : ''}" data-a="toggle" data-i="${i}" data-j="${j}" aria-label="Serie hecha">✓</button>
        ${s.rest ? `<span class="rest">descanso ${fmtDur(s.rest)}</span>` : ''}`).join('')}
    </div>
    <div class="setbtns"><button class="btn small" data-a="addSet" data-i="${i}">+ Serie</button>
      ${it.sets.length > 1 ? `<button class="btn small" data-a="rmSet" data-i="${i}">− Serie</button>` : ''}</div>
  </section>`;
}

function restBar() {
  const b = $('#restbar'), a = S.active;
  if (!a || !a.rest) { b.hidden = true; return; }
  b.hidden = false;
  const sec = (Date.now() - a.rest.t) / 1000, tgt = S.settings.rest || 90;
  b.classList.toggle('over', sec >= tgt);
  b.querySelector('.rb-fill').style.width = Math.min(100, (sec / tgt) * 100) + '%';
  b.querySelector('.rb-txt').innerHTML = `Descanso <b>${fmtDur(sec)}</b> / ${fmtDur(tgt)}`;
  if (sec >= tgt && !a.rest.beeped) { a.rest.beeped = true; save(); beep(); }
}

/* Historial */
function sessionRow(s) {
  const dur = ((s.end || s.start) - s.start) / 1000;
  return `<button class="row" data-a="session" data-id="${s.id}">
    <span><b>${esc(s.name || 'Sesión libre')}</b><small>${s.items.map((it) => esc(exById(it.exId).name)).join(' · ')}</small></span>
    <span class="right"><small class="muted">${fmtDate(s.start, { weekday: 'short', day: 'numeric', month: 'short' })}</small><br><small class="muted">${sessionSets(s)} series · ${fmtDur(dur)}</small></span></button>`;
}
function vHistory() {
  if (!S.sessions.length) return head('Historial') + empty('Todavía no registraste sesiones.<br>Cuando termines la primera aparece acá.');
  let h = head('Historial'), cur = '';
  [...S.sessions].reverse().forEach((s) => {
    const m = fmtDate(s.start, { month: 'long', year: 'numeric' });
    if (m !== cur) { if (cur) h += '</ul>'; h += `<h2>${m}</h2><ul class="list">`; cur = m; }
    h += `<li>${sessionRow(s)}</li>`;
  });
  return h + '</ul>';
}
function sessionDetail(id) {
  const s = S.sessions.find((x) => x.id === id); if (!s) return;
  const dur = ((s.end || s.start) - s.start) / 1000;
  sheet(`<div class="sheet-head"><h2>${esc(s.name || 'Sesión libre')}</h2><button class="icon" data-a="closeSheet">×</button></div>
    <p class="muted" style="margin-top:0">${fmtLong(s.start)} · ${fmtDur(dur)} · ${fmtNum(sessionVolume(s), 0)} kg de volumen</p>
    ${s.items.map((it) => `<div class="card"><b>${esc(exById(it.exId).name)}</b>
      ${it.sets.map((x, k) => `<div class="detail-set"><span>${k + 1}. ${x.w ? fmtNum(x.w, 2) + ' kg × ' : ''}${x.r} reps</span><span class="muted">${x.rest ? 'desc. ' + fmtDur(x.rest) : ''}</span></div>`).join('')}</div>`).join('')}
    <button class="btn block" data-a="saveRoutine" data-id="${s.id}">Guardar como rutina</button>
    <button class="btn danger block" data-a="delSession" data-id="${s.id}">Eliminar sesión</button>`);
}

/* Progreso */
function vProgress() {
  const now = Date.now();
  const last30 = S.sessions.filter((s) => s.start > now - 30 * DAY).length;
  const eightWk = addWeeks(weekStart(now), -8);
  const per = S.sessions.filter((s) => s.start >= eightWk && s.start < weekStart(now)).length / 8;
  let h = head('Progreso') + `
    <h2 style="margin-top:0">Constancia</h2>
    <div class="stats">
      <div><b>${streak()}</b><span>semanas seguidas activo</span></div>
      <div><b>${last30}</b><span>sesiones en 30 días</span></div>
      <div><b>${fmtNum(per, 1)}</b><span>sesiones / semana (prom. 8 sem.)</span></div>
    </div>
    ${heatmap()}
    <div class="legend"><span><i style="background:var(--fg)"></i>Gimnasio</span><span><i style="background:var(--mid)"></i>Correr</span></div>
    <h2>Por ejercicio</h2>`;

  const counts = {};
  S.sessions.forEach((s) => s.items.forEach((it) => (counts[it.exId] = (counts[it.exId] || 0) + 1)));
  const exIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  if (!exIds.length) return h + '<p class="note">Cuando registres sesiones vas a ver acá la evolución de cada ejercicio y tus récords.</p>';
  if (!ui.progEx || !counts[ui.progEx]) ui.progEx = exIds[0];

  const hist = historyFor(ui.progEx), lastP = hist[hist.length - 1];
  const metrics = { e1rm: ['1RM estimado', 'kg'], w: ['Peso máximo', 'kg'], vol: ['Volumen', 'kg'], reps: ['Reps totales', ''] };
  const M = ui.metric;
  // comparación vs ~4 semanas antes
  const ref = [...hist].reverse().find((p) => p.t <= lastP.t - 28 * DAY) || hist[0];
  const delta = ref && ref !== lastP && ref[M] > 0 ? ((lastP[M] - ref[M]) / ref[M]) * 100 : null;
  const bestW = hist.reduce((a, p) => (p.w > a.w ? p : a), hist[0]);
  const bestSet = bestW.sets.filter((x) => x.w === bestW.w).sort((a, b) => b.r - a.r)[0];

  h += `<select data-a="pickProg">${exIds.map((id) => `<option value="${id}" ${id === ui.progEx ? 'selected' : ''}>${esc(exById(id).name)} (${counts[id]})</option>`).join('')}</select>
    <div class="chips">${Object.entries(metrics).map(([k, [l]]) => `<button class="chip ${k === M ? 'on' : ''}" data-a="metric" data-m="${k}">${l}</button>`).join('')}</div>
    ${lineChart(hist.map((p) => ({ t: p.t, y: p[M] })))}
    <div class="stats">
      <div><b>${fmtNum(lastP[M], 1)}</b><span>${metrics[M][0]} última vez</span></div>
      <div><b>${delta === null ? '–' : (delta >= 0 ? '+' : '') + fmtNum(delta, 1) + '%'}</b><span>vs ${fmtDate(ref.t)}</span></div>
      <div><b>${fmtNum(Math.max(...hist.map((p) => p[M])), 1)}</b><span>mejor marca</span></div>
    </div>
    <div class="pr"><span>Mejor serie pesada: <b>${bestSet ? setTxt(bestSet) : '–'}</b> <span class="muted">(${fmtDate(bestW.t)})</span></span></div>
    <p class="note">1RM estimado = peso que podrías levantar 1 vez, calculado con la fórmula de Epley a partir de peso × reps. Sirve para comparar sesiones aunque cambies las repeticiones.</p>
    <h3>Últimas sesiones</h3>
    ${[...hist].reverse().slice(0, 6).map((p) => `<div class="detail-set"><span class="muted">${fmtDate(p.t)}</span><span>${p.sets.map(setTxt).join('  ')}</span></div>`).join('')}`;
  return h;
}

function heatmap() {
  const weeks = 16, start = addWeeks(weekStart(Date.now()), -(weeks - 1));
  const g = new Set(S.sessions.map((s) => dayKey(s.start))), r = new Set(S.runs.map((x) => dayKey(x.date)));
  let h = '<div class="heat">';
  for (let w = 0; w < weeks; w++) {
    h += '<div class="col">';
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start); dt.setDate(dt.getDate() + w * 7 + d); dt.setHours(12);
      const k = dayKey(dt), cls = [g.has(k) && 'g', r.has(k) && 'r', dt.getTime() > Date.now() + 12 * 3600e3 && 'f'].filter(Boolean).join(' ');
      h += `<i class="${cls}" title="${fmtDate(dt)}"></i>`;
    }
    h += '</div>';
  }
  return h + '</div>';
}

function lineChart(pts) {
  if (pts.length < 2) return '<p class="note">Con 2 o más sesiones de este ejercicio vas a ver la curva de progreso.</p>';
  const W = 340, H = 170, P = { l: 10, r: 10, t: 20, b: 24 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  let y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  if (y1 - y0 < 1) { y0 -= 1; y1 += 1; }
  const m = (y1 - y0) * 0.12; y0 -= m; y1 += m;
  const X = (t) => P.l + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - P.l - P.r);
  const Y = (y) => P.t + (1 - (y - y0) / (y1 - y0)) * (H - P.t - P.b);
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const max = pts.reduce((a, b) => (b.y >= a.y ? b : a));
  const lx = Math.min(W - 20, Math.max(20, X(max.t)));
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <line class="axis" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
    <path class="ln" d="${d}"/>
    ${pts.map((p) => `<circle class="dot" cx="${X(p.t).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.2"/>`).join('')}
    <text class="lbl" x="${lx}" y="${Y(max.y) - 8}" text-anchor="middle">${fmtNum(max.y, 1)}</text>
    <text class="lbl" x="${P.l}" y="${H - 6}">${fmtDate(t0)}</text>
    <text class="lbl" x="${W - P.r}" y="${H - 6}" text-anchor="end">${fmtDate(t1)}</text>
  </svg>`;
}

function barChart(vals, labels) {
  const W = 340, H = 140, n = vals.length, top = 18, bot = 20, gap = 8;
  const bw = (W - gap * (n - 1)) / n, mx = Math.max(1, ...vals);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <line class="axis" x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}"/>
    ${vals.map((v, k) => {
      const h = (v / mx) * (H - top - bot), x = k * (bw + gap);
      return `<rect class="bar ${k === n - 1 ? 'cur' : ''}" x="${x}" y="${H - bot - h}" width="${bw}" height="${Math.max(h, 0)}" rx="3"/>
        ${v ? `<text class="lbl" x="${x + bw / 2}" y="${H - bot - h - 5}" text-anchor="middle">${fmtNum(v, 1)}</text>` : ''}
        <text class="lbl" x="${x + bw / 2}" y="${H - 5}" text-anchor="middle">${labels[k]}</text>`;
    }).join('')}
  </svg>`;
}

/* Correr */
function vRun() {
  const now = Date.now(), ws = weekStart(now), ms = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const sum = (arr) => arr.reduce((a, r) => a + r.km, 0);
  const valid = S.runs.filter((r) => r.km >= 1 && r.sec > 0);
  const best = valid.reduce((a, r) => (!a || r.sec / r.km < a.sec / a.km ? r : a), null);
  const longest = S.runs.reduce((a, r) => (!a || r.km > a.km ? r : a), null);
  const weeks = [...Array(8)].map((_, k) => addWeeks(ws, k - 7));
  const vals = weeks.map((w) => sum(S.runs.filter((r) => r.date >= w && r.date < addWeeks(w, 1))));
  let h = head('Correr') + `
    <div class="stats two">
      <div><b>${fmtNum(sum(S.runs.filter((r) => r.date >= ws)), 1)} km</b><span>esta semana</span></div>
      <div><b>${fmtNum(sum(S.runs.filter((r) => r.date >= ms)), 1)} km</b><span>este mes</span></div>
      <div><b>${best ? pace(best.sec, best.km) : '–'}</b><span>mejor ritmo (min/km)</span></div>
      <div><b>${longest ? fmtNum(longest.km, 1) + ' km' : '–'}</b><span>carrera más larga</span></div>
    </div>
    <button class="btn primary block" data-a="runForm">+ Registrar carrera</button>
    <h2>Km por semana</h2>
    ${barChart(vals, weeks.map((w) => fmtDate(w, { day: 'numeric' }) + '/' + (new Date(w).getMonth() + 1)))}
    <h2>Carreras</h2>`;
  if (!S.runs.length) return h + '<p class="note">Registrá tus carreras con distancia y tiempo; el ritmo se calcula solo.</p>';
  return h + `<ul class="list">${[...S.runs].reverse().map((r) => `<li><button class="row" data-a="runForm" data-id="${r.id}">
    <span><b>${fmtNum(r.km, 2)} km</b><small>${fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}${r.notes ? ' · ' + esc(r.notes) : ''}</small></span>
    <span class="right">${fmtDur(r.sec)}<br><small class="muted">${pace(r.sec, r.km)} /km</small></span></button></li>`).join('')}</ul>`;
}

function runForm(id, pre = {}) {
  const r = S.runs.find((x) => x.id === id) || { date: pre.date || Date.now(), km: pre.km || '', sec: pre.sec || 0, notes: '' };
  const h = Math.floor(r.sec / 3600), m = Math.floor((r.sec % 3600) / 60), s = Math.round(r.sec % 60);
  sheet(`<div class="sheet-head"><h2>${id ? 'Editar carrera' : 'Nueva carrera'}</h2><button class="icon" data-a="closeSheet">×</button></div>
    <div class="field"><label>Fecha</label><input type="date" id="rDate" value="${toISO(r.date)}"></div>
    <div class="field"><label>Distancia (km)</label><input id="rKm" inputmode="decimal" value="${r.km ? String(r.km).replace('.', ',') : ''}" placeholder="5,0"></div>
    <div class="field"><label>Tiempo (h · min · seg)</label><div class="trio">
      <input id="rH" inputmode="numeric" value="${r.sec ? h : ''}" placeholder="0">
      <input id="rM" inputmode="numeric" value="${r.sec ? m : ''}" placeholder="min">
      <input id="rS" inputmode="numeric" value="${r.sec ? s : ''}" placeholder="seg"></div></div>
    <div class="field"><label>Notas (opcional)</label><input id="rN" value="${esc(r.notes)}" placeholder="Ej: cinta, fondo, intervalos…"></div>
    <p class="note" id="rPace"></p>
    <button class="btn primary block" data-a="saveRun" data-id="${id || ''}">Guardar</button>
    ${id ? `<button class="btn danger block" data-a="delRun" data-id="${id}">Eliminar</button>` : ''}`);
  const upd = () => {
    const km = num($('#rKm').value), sec = num($('#rH').value) * 3600 + num($('#rM').value) * 60 + num($('#rS').value);
    $('#rPace').textContent = km > 0 && sec > 0 ? `Ritmo: ${pace(sec, km)} min/km` : '';
  };
  ['#rKm', '#rH', '#rM', '#rS'].forEach((q) => $(q).addEventListener('input', upd)); upd();
}

/* Ajustes */
function vSettings() {
  const used = new Set(S.sessions.flatMap((s) => s.items.map((i) => i.exId)));
  const base = location.href.split('#')[0];
  return `<header class="top"><h1>Ajustes</h1><div><button class="icon" data-a="go" data-v="train" aria-label="Volver">×</button></div></header>
    <h2 style="margin-top:0">Descanso objetivo</h2>
    <div class="chips">${[60, 90, 120, 180].map((v) => `<button class="chip ${S.settings.rest === v ? 'on' : ''}" data-a="setRest" data-s="${v}">${fmtDur(v)}</button>`).join('')}</div>
    <p class="note">Al llegar a este tiempo el timer vibra/suena (si el teléfono lo permite) y parpadea.</p>

    <h2>Rutinas</h2>
    ${S.routines.length ? `<ul class="list">${S.routines.map((r) => `<li><div class="row"><span><b>${esc(r.name)}</b><small>${r.exIds.length} ejercicios</small></span>
      <span><button class="btn small" data-a="renRoutine" data-id="${r.id}">Renombrar</button> <button class="btn small" data-a="delRoutine" data-id="${r.id}">Borrar</button></span></div></li>`).join('')}</ul>`
      : '<p class="note">Sin rutinas. Se crean desde una sesión terminada (“Guardar como rutina”).</p>'}

    <h2>Ejercicios (${S.exercises.length})</h2>
    <button class="btn block" data-a="manageEx">Ver / editar ejercicios</button>

    <h2>Tus datos</h2>
    <p class="note">Todo se guarda solo en este dispositivo, sin cuentas ni internet. Exportá un backup cada tanto (por ejemplo a iCloud Drive) para no perder nada.</p>
    <button class="btn block" data-a="export">Exportar backup</button>
    <button class="btn block" data-a="import">Importar backup</button>
    <input type="file" id="importFile" accept="application/json,.json" hidden>

    <h2>Correr desde el iPhone</h2>
    <p class="note">Una web no puede leer Apple Salud directamente. Pero podés armar un Atajo (app Atajos) que abra esta URL con los datos de tu entrenamiento y se cargan solos en el formulario:<br>
    <code>${esc(base)}#run?km=5.2&amp;min=28.5</code><br>
    (opcional <code>&amp;date=2026-11-27</code>)</p>

    <p class="note" style="margin-top:32px">${S.sessions.length} sesiones · ${S.runs.length} carreras · ${used.size} ejercicios usados</p>`;
}

function manageEx() {
  const used = new Set(S.sessions.flatMap((s) => s.items.map((i) => i.exId)));
  sheet(`<div class="sheet-head"><h2>Ejercicios</h2><button class="icon" data-a="closeSheet">×</button></div>
    ${GROUPS.map((g) => {
      const xs = S.exercises.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name));
      return xs.length ? `<h3>${g}</h3>` + xs.map((e) => `<div class="row"><span>${esc(e.name)}</span>
        <span><button class="btn small" data-a="renEx" data-id="${e.id}">Renombrar</button>
        ${used.has(e.id) ? '' : ` <button class="btn small" data-a="delEx" data-id="${e.id}">Borrar</button>`}</span></div>`).join('') : '';
    }).join('')}
    <p class="note">Para crear uno nuevo, escribilo en el buscador al agregar un ejercicio durante una sesión.</p>`);
}

/* ---------- Hojas (modales) ---------- */
function sheet(html) {
  const s = $('#sheet');
  s.innerHTML = `<div class="sheet-bg" data-a="closeSheet"></div><div class="sheet-body">${html}</div>`;
  s.hidden = false; document.body.classList.add('noscroll');
}
function closeSheet() { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; document.body.classList.remove('noscroll'); }

function picker() {
  sheet(`<div class="sheet-head"><h2>Agregar ejercicio</h2><button class="icon" data-a="closeSheet">×</button></div>
    <input id="q" type="search" placeholder="Buscar o crear nuevo…" autocomplete="off" autocorrect="off"><div id="plist"></div>`);
  renderPick('');
  $('#q').addEventListener('input', (e) => renderPick(e.target.value));
}
function renderPick(q) {
  const n = norm(q), used = new Set((S.active?.items || []).map((i) => i.exId));
  const item = (e) => `<button class="row" data-a="addEx" data-id="${e.id}"><span>${esc(e.name)}</span>${used.has(e.id) ? '<small class="muted">ya agregado</small>' : ''}</button>`;
  let h = '';
  if (q.trim() && !S.exercises.some((e) => norm(e.name) === n)) {
    h += `<div class="card" style="margin-top:12px"><b>Crear “${esc(q.trim())}”</b><div class="note">Elegí el grupo muscular:</div>
      <div class="chips">${GROUPS.map((g) => `<button class="chip" data-a="createEx" data-g="${g}">${g}</button>`).join('')}</div></div>`;
  }
  if (!n) {
    const recent = [];
    for (let k = S.sessions.length - 1; k >= 0 && recent.length < 8; k--)
      S.sessions[k].items.forEach((it) => { if (!recent.includes(it.exId) && recent.length < 8) recent.push(it.exId); });
    if (recent.length) h += '<h3>Recientes</h3>' + recent.map((id) => item(exById(id))).join('');
  }
  const list = S.exercises.filter((e) => norm(e.name).includes(n));
  GROUPS.forEach((g) => {
    const xs = list.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name));
    if (xs.length) h += `<h3>${g}</h3>` + xs.map(item).join('');
  });
  $('#plist').innerHTML = h;
}

function newSet(prev) {
  return { w: '', r: '', pw: prev ? (prev.w !== '' && prev.w !== undefined ? prev.w : prev.pw) : undefined, pr: prev ? (prev.r !== '' && prev.r !== undefined ? prev.r : prev.pr) : undefined, done: false };
}
function addExercise(id) {
  const last = lastFor(id);
  const sets = last ? last.sets.map((s) => ({ w: '', r: '', pw: s.w || '', pr: s.r, done: false })) : [newSet(), newSet(), newSet()];
  S.active.items.push({ exId: id, sets });
}

function closeRest() {
  const a = S.active;
  if (!a || !a.rest) return;
  const s = a.items[a.rest.i]?.sets[a.rest.j];
  if (s && s.done) s.rest = Math.round((Date.now() - a.rest.t) / 1000);
  a.rest = null;
}

function finish() {
  const a = S.active;
  closeRest();
  const items = a.items.map((it) => ({
    exId: it.exId,
    sets: it.sets.filter((s) => s.done).map((s) => ({ w: num(s.w), r: Math.round(num(s.r)), rest: s.rest || 0 })),
  })).filter((it) => it.sets.length);
  if (!items.length) {
    if (confirm('No marcaste ninguna serie como hecha. ¿Descartar la sesión?')) { S.active = null; save(); render(); }
    return;
  }
  // comparar con la vez anterior y récords (antes de guardar)
  let improved = 0, compared = 0; const prs = [];
  items.forEach((it) => {
    const name = exById(it.exId).name, last = lastFor(it.exId), best = bestFor(it.exId);
    const e = Math.max(...it.sets.map((x) => e1rm(x.w, x.r))), w = Math.max(...it.sets.map((x) => x.w));
    const vol = it.sets.reduce((s, x) => s + x.w * x.r, 0), reps = it.sets.reduce((s, x) => s + x.r, 0);
    if (last) {
      compared++;
      const le = Math.max(...last.sets.map((x) => e1rm(x.w, x.r)));
      const lv = last.sets.reduce((s, x) => s + x.w * x.r, 0), lr = last.sets.reduce((s, x) => s + x.r, 0);
      if (e > le + 0.01 || vol > lv + 0.01 || (w === 0 && reps > lr)) improved++;
    }
    if (best.n) {
      if (w > best.w && w > 0) prs.push(`${name}: nuevo peso máximo, ${fmtNum(w, 2)} kg`);
      else if (e > best.e1rm + 0.01) prs.push(`${name}: nuevo 1RM estimado, ${fmtNum(e, 1)} kg`);
    }
  });
  const ses = { id: uid(), start: a.start, end: Date.now(), name: a.name || '', routineId: a.routineId || null, items };
  S.sessions.push(ses); S.active = null; save(); render();
  sheet(`<div class="sheet-head"><h2>Sesión terminada</h2><button class="icon" data-a="closeSheet">×</button></div>
    <div class="stats">
      <div><b>${fmtDur((ses.end - ses.start) / 1000)}</b><span>duración</span></div>
      <div><b>${sessionSets(ses)}</b><span>series</span></div>
      <div><b>${fmtNum(sessionVolume(ses), 0)}</b><span>kg de volumen</span></div>
    </div>
    ${!compared ? '<p>Primera vez registrando estos ejercicios: ya tenés tu punto de partida.</p>'
      : improved ? `<p><b>Mejoraste en ${improved} de ${compared}</b> ejercicios respecto a la vez anterior.</p>`
      : '<p>Una sesión más en la cuenta. No todos los días se mejora: la constancia es lo que más suma.</p>'}
    ${prs.map((p) => `<div class="pr">${esc(p)}</div>`).join('')}
    ${ses.routineId ? '' : `<button class="btn block" data-a="saveRoutine" data-id="${ses.id}">Guardar como rutina</button>`}
    <button class="btn primary block" data-a="closeSheet">Listo</button>`);
}

/* ---------- Acciones ---------- */
const ACT = {
  go(el) { view = el.dataset.v; closeSheet(); render(); window.scrollTo(0, 0); },
  closeSheet,
  start() { S.active = { start: Date.now(), name: '', items: [], rest: null }; save(); render(); picker(); },
  startRoutine(el) {
    const r = S.routines.find((x) => x.id === el.dataset.id); if (!r) return;
    S.active = { start: Date.now(), name: r.name, routineId: r.id, items: [], rest: null };
    r.exIds.forEach(addExercise); save(); render();
  },
  pick: picker,
  addEx(el) { addExercise(el.dataset.id); save(); closeSheet(); render(); window.scrollTo(0, document.body.scrollHeight); },
  createEx(el) {
    const name = $('#q').value.trim(); if (!name) return;
    const ex = { id: uid(), name, group: el.dataset.g }; S.exercises.push(ex);
    ACT.addEx({ dataset: { id: ex.id } });
  },
  rmEx(el) {
    const i = +el.dataset.i, it = S.active.items[i];
    if (it.sets.some((s) => s.done) && !confirm(`¿Quitar ${exById(it.exId).name} de la sesión?`)) return;
    if (S.active.rest && S.active.rest.i === i) S.active.rest = null;
    else if (S.active.rest && S.active.rest.i > i) S.active.rest.i--;
    S.active.items.splice(i, 1); save(); render();
  },
  addSet(el) { const sets = S.active.items[+el.dataset.i].sets; sets.push(newSet(sets[sets.length - 1])); save(); render(); },
  rmSet(el) {
    const i = +el.dataset.i, sets = S.active.items[i].sets;
    if (S.active.rest && S.active.rest.i === i && S.active.rest.j === sets.length - 1) S.active.rest = null;
    sets.pop(); save(); render();
  },
  toggle(el) {
    const a = S.active, i = +el.dataset.i, j = +el.dataset.j, s = a.items[i].sets[j];
    if (!s.done) {
      if (s.w === '' && s.pw !== undefined) s.w = String(s.pw);
      if (s.r === '' && s.pr !== undefined) s.r = String(s.pr);
      if (!(num(s.r) > 0)) { toast('Cargá las repeticiones'); return; }
      closeRest();
      s.done = true; s.t = Date.now();
      a.rest = { i, j, t: Date.now() };
      unlockAudio();
    } else {
      s.done = false; delete s.rest;
      if (a.rest && a.rest.i === i && a.rest.j === j) a.rest = null;
    }
    save(); render();
  },
  restDone() { closeRest(); save(); render(); },
  showImg(el) {
    const ex = exById(el.dataset.id), img = imgFor(ex); if (!img) return;
    sheet(`<div class="sheet-head"><h2>${esc(ex.name)}</h2><button class="icon" data-a="closeSheet">×</button></div>
      <div class="ximg"><img src="${img}" alt="Técnica de ${esc(ex.name)}"></div>
      <div class="ximg-cap"><span>Inicio</span><span>Final</span></div>
      <p class="note"><span class="reddot"></span>En rojo, el músculo que deberías sentir trabajar.</p>`);
  },
  finish,
  discard() { if (confirm('¿Descartar esta sesión? No se va a guardar.')) { S.active = null; save(); render(); } },
  session(el) { sessionDetail(el.dataset.id); },
  delSession(el) {
    if (!confirm('¿Eliminar esta sesión? No se puede deshacer.')) return;
    S.sessions = S.sessions.filter((s) => s.id !== el.dataset.id); save(); closeSheet(); render();
  },
  saveRoutine(el) {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    const name = prompt('Nombre de la rutina', s.name || ''); if (!name || !name.trim()) return;
    S.routines.push({ id: uid(), name: name.trim(), exIds: s.items.map((it) => it.exId) });
    save(); closeSheet(); render(); toast('Rutina guardada');
  },
  renRoutine(el) {
    const r = S.routines.find((x) => x.id === el.dataset.id);
    const name = prompt('Nuevo nombre', r.name); if (name && name.trim()) { r.name = name.trim(); save(); render(); }
  },
  delRoutine(el) {
    if (!confirm('¿Borrar esta rutina? Tus sesiones no se borran.')) return;
    S.routines = S.routines.filter((r) => r.id !== el.dataset.id); save(); render();
  },
  manageEx,
  renEx(el) {
    const e = S.exercises.find((x) => x.id === el.dataset.id);
    const name = prompt('Nuevo nombre', e.name); if (name && name.trim()) { e.name = name.trim(); save(); manageEx(); }
  },
  delEx(el) {
    S.exercises = S.exercises.filter((x) => x.id !== el.dataset.id);
    S.routines.forEach((r) => (r.exIds = r.exIds.filter((id) => id !== el.dataset.id)));
    save(); manageEx();
  },
  metric(el) { ui.metric = el.dataset.m; render(); },
  setRest(el) { S.settings.rest = +el.dataset.s; save(); render(); },
  runForm(el) { runForm(el.dataset.id || null); },
  saveRun(el) {
    const km = num($('#rKm').value), sec = num($('#rH').value) * 3600 + num($('#rM').value) * 60 + num($('#rS').value);
    if (!(km > 0)) return toast('Cargá la distancia');
    if (!(sec > 0)) return toast('Cargá el tiempo');
    const date = $('#rDate').value ? fromISO($('#rDate').value) : Date.now(), notes = $('#rN').value.trim();
    const id = el.dataset.id, r = S.runs.find((x) => x.id === id);
    if (r) Object.assign(r, { km, sec, date, notes }); else S.runs.push({ id: uid(), km, sec, date, notes });
    S.runs.sort((a, b) => a.date - b.date); save(); closeSheet(); view = 'run'; render(); toast('Carrera guardada');
  },
  delRun(el) {
    if (!confirm('¿Eliminar esta carrera?')) return;
    S.runs = S.runs.filter((r) => r.id !== el.dataset.id); save(); closeSheet(); render();
  },
  async export() {
    const json = JSON.stringify(S, null, 1), name = `gymlog-${toISO(Date.now())}.json`;
    const file = new File([json], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  import() { $('#importFile').click(); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.tagName === 'SELECT') return;
  const fn = ACT[el.dataset.a]; if (fn) fn(el);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.f && S.active) {
    const s = S.active.items[+el.dataset.i]?.sets[+el.dataset.j];
    if (s) { s[el.dataset.f] = el.value; save(); }
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.a === 'pickProg') { ui.progEx = el.value; render(); }
  if (el.id === 'importFile' && el.files[0]) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const d = JSON.parse(fr.result);
        if (!d || !d.v || !Array.isArray(d.sessions)) throw new Error();
        if (!confirm(`Backup con ${d.sessions.length} sesiones y ${(d.runs || []).length} carreras. Esto reemplaza los datos actuales. ¿Continuar?`)) return;
        S = normalize(d); save(); render(); toast('Backup importado');
      } catch (err) { toast('Archivo inválido'); }
    };
    fr.readAsText(el.files[0]); el.value = '';
  }
});

// Seleccionar el contenido al tocar un input numérico (más rápido para corregir)
document.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.f) setTimeout(() => e.target.select(), 0); });

/* ---------- Atajo desde iPhone: #run?km=5.2&min=28.5&date=2026-11-27 ---------- */
function handleHash() {
  if (!location.hash.startsWith('#run')) return;
  const p = new URLSearchParams(location.hash.split('?')[1] || '');
  const km = num(p.get('km')), sec = num(p.get('min')) * 60 + num(p.get('sec'));
  const date = p.get('date') && /^\d{4}-\d{2}-\d{2}/.test(p.get('date')) ? fromISO(p.get('date').slice(0, 10)) : Date.now();
  history.replaceState(null, '', location.pathname + location.search);
  view = 'run'; render();
  runForm(null, { km, sec, date });
}

/* ---------- Inicio ---------- */
setInterval(() => {
  if (!S.active) return;
  const el = document.getElementById('elapsed');
  if (el) el.textContent = fmtDur((Date.now() - S.active.start) / 1000);
  restBar();
}, 1000);

if (S.active) view = 'train';
render();
handleHash();
window.addEventListener('hashchange', handleHash);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
