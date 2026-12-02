/* Health Log — all data is kept in this phone's browser storage (localStorage).
   Nothing is sent anywhere. Use Export regularly to keep a backup in iCloud Drive. */
'use strict';

/* ------------------------------------------------------------------ */
/* Settings you can change                                             */
/* ------------------------------------------------------------------ */
const STORE_KEY = 'healthlog.v1';
const EXPORT_REMINDER_DAYS = 7;
const DEFAULT_TRIGGERS = [
  'Poor sleep', 'Stress', 'Screen time', 'Long focus', 'Skipped meal', 'Dehydration',
  'Bright light', 'Loud noise', 'Weather', 'Caffeine', 'Alcohol', 'Exercise', 'Neck / posture'
];
const SYMPTOM_TAGS = [
  'Memory', 'Word-finding', 'Brain fog', 'Irritability', 'Fatigue', 'Short attention span', 'Other'
];

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */
let db = loadDb();

function emptyDb() {
  return { headaches: [], symptoms: [], checkins: [], settings: { customTriggers: [], lastExport: null } };
}
function loadDb() {
  const d = emptyDb();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved) {
      d.headaches = Array.isArray(saved.headaches) ? saved.headaches : [];
      d.symptoms = Array.isArray(saved.symptoms) ? saved.symptoms : [];
      d.checkins = Array.isArray(saved.checkins) ? saved.checkins : [];
      Object.assign(d.settings, saved.settings || {});
    }
  } catch (e) {
    alert('Could not read saved data: ' + e.message);
  }
  return d;
}
function saveDb() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    alert('Could not save! ' + e.message);
    return false;
  }
}
// Ask the browser not to clear our data when space is low.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Dates are stored as local-time text: "2026-12-01T14:30" or "2026-12-01".
function toLocalDT(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const today = () => toLocalDT().slice(0, 10);
function parseDT(s) {
  const [date, time = '00:00'] = String(s).split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h || 0, mi || 0);
}
function addDays(dateStr, n) {
  const d = parseDT(dateStr);
  d.setDate(d.getDate() + n);
  return toLocalDT(d).slice(0, 10);
}
const fmtTime = (s) => parseDT(s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDay = (s) => parseDT(s).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDayTime = (s) => (s.slice(0, 10) === today() ? 'Today' : fmtDay(s)) + ' ' + fmtTime(s);
function fmtDuration(startStr, endStr) {
  const mins = Math.round((parseDT(endStr) - parseDT(startStr)) / 60000);
  if (mins < 60) return mins + ' min';
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
const fmtHours = (n) => (Number(n) || 0).toString().replace(/\.0$/, '') + ' h';
const isDateTime = (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s || '');
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}
const sevColor = (n) => `hsl(${120 - n * 12}, 75%, 55%)`;

/* ------------------------------------------------------------------ */
/* Chip buttons (tap to select) and steppers                           */
/* ------------------------------------------------------------------ */
function renderChips(container, values, labels) {
  container.innerHTML = values.map((v, i) =>
    `<button type="button" class="chip" data-value="${esc(v)}" aria-pressed="false">${esc(labels ? labels[i] : v)}</button>`
  ).join('');
}
function getChips(container) {
  return $$(`#${container.id} .chip[aria-pressed="true"]`).map((b) => b.dataset.value);
}
function setChips(container, values) {
  const set = new Set((values || []).map(String));
  container.querySelectorAll('.chip[data-value]').forEach((b) => b.setAttribute('aria-pressed', set.has(b.dataset.value)));
}
document.addEventListener('click', (e) => {
  const chip = e.target.closest('.chips .chip[data-value]');
  if (!chip) return;
  const group = chip.parentElement;
  const on = chip.getAttribute('aria-pressed') !== 'true';
  if (group.hasAttribute('data-single')) group.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  chip.setAttribute('aria-pressed', on);
});

function initStepper(el) {
  el.innerHTML = '<button type="button" aria-label="Less">−</button><output></output><button type="button" aria-label="More">+</button>';
  const [minus, plus] = el.querySelectorAll('button');
  const step = Number(el.dataset.step), min = Number(el.dataset.min), max = Number(el.dataset.max);
  minus.onclick = () => setStepper(el, Math.max(min, getStepper(el) - step));
  plus.onclick = () => setStepper(el, Math.min(max, getStepper(el) + step));
  setStepper(el, 0);
}
const getStepper = (el) => Number(el.dataset.value) || 0;
function setStepper(el, v) {
  el.dataset.value = v;
  el.querySelector('output').textContent = fmtHours(v);
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */
const TITLES = {
  home: 'Health Log', calendar: 'Calendar', report: 'Doctor report', backup: 'Backup',
  headache: 'Headache', symptom: 'Symptom note', checkin: 'Evening check-in'
};
const FORMS = ['headache', 'symptom', 'checkin'];
let currentView = 'home';
let lastTab = 'home';

function go(view, opts = {}) {
  if (FORMS.includes(view)) {
    if (!FORMS.includes(currentView)) lastTab = currentView;
    if (view === 'headache') openHeadache(opts.id);
    if (view === 'symptom') openSymptom(opts.id);
    if (view === 'checkin') openCheckin(opts.date);
  }
  currentView = view;
  $$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + view));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.go === view));
  document.body.classList.toggle('in-form', FORMS.includes(view));
  $('#back-btn').hidden = !FORMS.includes(view);
  $('#title').textContent = TITLES[view];
  if (view === 'home') renderHome();
  if (view === 'calendar') renderCalendar();
  if (view === 'report') renderReport();
  if (view === 'backup') renderBackup();
  window.scrollTo(0, 0);
}
function goBack() { go(lastTab); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) go(b.dataset.go);
});
$('#back-btn').onclick = goBack;

/* ------------------------------------------------------------------ */
/* Headache form                                                       */
/* ------------------------------------------------------------------ */
let editingHeadache = null;

function allTriggers() {
  const set = new Set([...DEFAULT_TRIGGERS, ...db.settings.customTriggers]);
  return Array.from(set);
}
function renderTriggerChips(selected) {
  const box = $('#h-triggers');
  const list = allTriggers();
  (selected || []).forEach((t) => { if (!list.includes(t)) list.push(t); });
  renderChips(box, list);
  box.insertAdjacentHTML('beforeend', '<button type="button" class="chip add" id="h-add-trigger">+ Add</button>');
  setChips(box, selected);
  $('#h-add-trigger').onclick = () => {
    const name = (prompt('New trigger (e.g. "Long drive")') || '').trim();
    if (!name) return;
    const current = getChips(box);
    if (!allTriggers().includes(name)) {
      db.settings.customTriggers.push(name);
      saveDb();
    }
    renderTriggerChips([...current, name]);
  };
}

function openHeadache(id) {
  const h = db.headaches.find((x) => x.id === id);
  editingHeadache = h ? h.id : null;
  $('#h-start').value = h ? h.start : toLocalDT();
  $('#h-end').value = h ? (h.end || '') : '';
  $('#h-note').value = h ? h.note || '' : '';
  setChips($('#h-severity'), h ? [String(h.severity)] : []);
  renderTriggerChips(h ? h.triggers : []);
  $('#h-delete').hidden = !h;
  $('#h-save').textContent = h ? 'Save changes' : 'Save headache';
}

$$('[data-start-ago]').forEach((b) => (b.onclick = () => {
  const d = new Date(Date.now() - Number(b.dataset.startAgo) * 60000);
  $('#h-start').value = toLocalDT(d);
}));
$('#h-end-now').onclick = () => ($('#h-end').value = toLocalDT());
$('#h-end-clear').onclick = () => ($('#h-end').value = '');

$('#h-save').onclick = () => {
  const start = $('#h-start').value;
  const end = $('#h-end').value;
  const sev = getChips($('#h-severity'))[0];
  if (!isDateTime(start)) return alert('Please set when it started.');
  if (sev === undefined) return alert('Please tap a severity (0–10).');
  if (end && parseDT(end) < parseDT(start)) return alert('The end time is before the start time.');
  const entry = {
    id: editingHeadache || uid(), start, end: end || '', severity: Number(sev),
    triggers: getChips($('#h-triggers')), note: $('#h-note').value.trim()
  };
  upsert(db.headaches, entry);
  if (saveDb()) { toast(end ? 'Headache saved ✓' : 'Saved — add the end time later from the Log screen'); goBack(); }
};
$('#h-delete').onclick = () => {
  if (!confirm('Delete this headache entry?')) return;
  db.headaches = db.headaches.filter((x) => x.id !== editingHeadache);
  saveDb(); toast('Deleted'); goBack();
};

function endHeadacheNow(id) {
  const h = db.headaches.find((x) => x.id === id);
  if (!h) return;
  h.end = toLocalDT();
  saveDb();
  toast('Ended — lasted ' + fmtDuration(h.start, h.end));
  renderHome();
}

/* ------------------------------------------------------------------ */
/* Symptom form                                                        */
/* ------------------------------------------------------------------ */
let editingSymptom = null;

function openSymptom(id) {
  const s = db.symptoms.find((x) => x.id === id);
  editingSymptom = s ? s.id : null;
  $('#s-time').value = s ? s.time : toLocalDT();
  $('#s-note').value = s ? s.note || '' : '';
  setChips($('#s-tags'), s ? s.tags : []);
  $('#s-delete').hidden = !s;
  $('#s-save').textContent = s ? 'Save changes' : 'Save note';
}
$('#s-save').onclick = () => {
  const time = $('#s-time').value;
  const tags = getChips($('#s-tags'));
  const note = $('#s-note').value.trim();
  if (!isDateTime(time)) return alert('Please set the time.');
  if (!tags.length && !note) return alert('Tap at least one symptom or write a note.');
  upsert(db.symptoms, { id: editingSymptom || uid(), time, tags, note });
  if (saveDb()) { toast('Note saved ✓'); goBack(); }
};
$('#s-delete').onclick = () => {
  if (!confirm('Delete this note?')) return;
  db.symptoms = db.symptoms.filter((x) => x.id !== editingSymptom);
  saveDb(); toast('Deleted'); goBack();
};

/* ------------------------------------------------------------------ */
/* Evening check-in (one per day)                                      */
/* ------------------------------------------------------------------ */
const RATINGS = ['energy', 'focus', 'mood', 'recovery'];
const TIMES = { paracosm: 'c-paracosm', games: 'c-games', football: 'c-football', hobbies: 'c-hobbies' };

function openCheckin(date) {
  // After midnight but before 5am, assume you're logging "yesterday evening".
  const now = new Date();
  const defaultDate = now.getHours() < 5 ? addDays(today(), -1) : today();
  fillCheckin(date || defaultDate);
}
function fillCheckin(date) {
  const c = db.checkins.find((x) => x.date === date);
  $('#c-date').value = date;
  // For a new check-in, start sleep at your last value so you only nudge it.
  const last = [...db.checkins].sort((a, b) => b.date.localeCompare(a.date))[0];
  setStepper($('#c-sleep'), c ? c.sleep : last ? last.sleep : 7);
  RATINGS.forEach((r) => setChips($('#c-' + r), c ? [String(c[r])] : []));
  setChips($('#c-workout'), c ? [c.workout ? 'yes' : 'no'] : []);
  Object.entries(TIMES).forEach(([k, elId]) => setStepper($('#' + elId), c ? c[k] || 0 : 0));
  $('#c-note').value = c ? c.note || '' : '';
  $('#c-delete').hidden = !c;
  $('#c-save').textContent = c ? 'Save changes' : 'Save check-in';
}
$('#c-date').onchange = () => { if (isDate($('#c-date').value)) fillCheckin($('#c-date').value); };

$('#c-save').onclick = () => {
  const date = $('#c-date').value;
  if (!isDate(date)) return alert('Please pick the day.');
  const entry = { date, sleep: getStepper($('#c-sleep')) };
  for (const r of RATINGS) {
    const v = getChips($('#c-' + r))[0];
    entry[r] = v === undefined ? '' : Number(v);
  }
  const missing = RATINGS.filter((r) => entry[r] === '');
  if (missing.length && !confirm(`You skipped: ${missing.join(', ')}. Save anyway?`)) return;
  const w = getChips($('#c-workout'))[0];
  entry.workout = w === 'yes';
  Object.entries(TIMES).forEach(([k, elId]) => (entry[k] = getStepper($('#' + elId))));
  entry.note = $('#c-note').value.trim();
  const existing = db.checkins.find((x) => x.date === date);
  entry.id = existing ? existing.id : uid();
  upsert(db.checkins, entry);
  if (saveDb()) { toast('Check-in saved ✓'); goBack(); }
};
$('#c-delete').onclick = () => {
  const date = $('#c-date').value;
  if (!confirm('Delete the check-in for ' + fmtDay(date) + '?')) return;
  db.checkins = db.checkins.filter((x) => x.date !== date);
  saveDb(); toast('Deleted'); goBack();
};

function upsert(list, entry) {
  const i = list.findIndex((x) => x.id === entry.id);
  if (i >= 0) list[i] = entry; else list.push(entry);
}

/* ------------------------------------------------------------------ */
/* Entry list (used by Home and Calendar)                              */
/* ------------------------------------------------------------------ */
function entriesForDay(date) {
  const items = [];
  db.headaches.forEach((h) => { if (headacheDays(h).includes(date)) items.push({ type: 'headache', sort: h.start, h }); });
  db.symptoms.forEach((s) => { if (s.time.slice(0, 10) === date) items.push({ type: 'symptom', sort: s.time, s }); });
  db.checkins.forEach((c) => { if (c.date === date) items.push({ type: 'checkin', sort: date + 'T23:59', c }); });
  return items.sort((a, b) => a.sort.localeCompare(b.sort));
}
function entryHtml(it) {
  if (it.type === 'headache') {
    const h = it.h;
    const endText = h.end && h.end.slice(0, 10) !== h.start.slice(0, 10) ? fmtDayTime(h.end) : h.end ? fmtTime(h.end) : '';
    const when = h.end ? `${fmtDayTime(h.start)} → ${endText} (${fmtDuration(h.start, h.end)})` : `${fmtDayTime(h.start)} → still going`;
    const sub = [h.triggers.join(', '), h.note].filter(Boolean).join(' · ');
    return `<button type="button" class="entry headache" data-edit-h="${esc(h.id)}">
      <div class="e-top"><span>Headache · severity ${h.severity}</span></div>
      <div class="e-sub">${esc(when)}</div>${sub ? `<div class="e-sub">${esc(sub)}</div>` : ''}</button>`;
  }
  if (it.type === 'symptom') {
    const s = it.s;
    return `<button type="button" class="entry symptom" data-edit-s="${esc(s.id)}">
      <div class="e-top"><span>${esc(s.tags.join(', ') || 'Note')}</span><span class="muted">${esc(fmtTime(s.time))}</span></div>
      ${s.note ? `<div class="e-sub">${esc(s.note)}</div>` : ''}</button>`;
  }
  const c = it.c;
  const r = RATINGS.map((k) => `${k[0].toUpperCase() + k.slice(1)} ${c[k] === '' ? '–' : c[k]}`).join(' · ');
  const hobbies = [['Paracosm', c.paracosm], ['Games', c.games], ['Football', c.football], ['Hobbies', c.hobbies]]
    .filter(([, v]) => v > 0).map(([k, v]) => `${k} ${fmtHours(v)}`).join(' · ');
  return `<button type="button" class="entry checkin" data-edit-c="${esc(c.date)}">
    <div class="e-top"><span>Check-in · slept ${fmtHours(c.sleep)}</span><span class="muted">${c.workout ? 'Worked out' : ''}</span></div>
    <div class="e-sub">${esc(r)}</div>${hobbies ? `<div class="e-sub">${esc(hobbies)}</div>` : ''}</button>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-edit-h],[data-edit-s],[data-edit-c],[data-end-h]');
  if (!b) return;
  if (b.dataset.endH) return endHeadacheNow(b.dataset.endH);
  if (b.dataset.editH) go('headache', { id: b.dataset.editH });
  if (b.dataset.editS) go('symptom', { id: b.dataset.editS });
  if (b.dataset.editC) go('checkin', { date: b.dataset.editC });
});

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */
function renderHome() {
  // Ongoing headaches (no end time yet)
  const ongoing = db.headaches.filter((h) => !h.end).sort((a, b) => b.start.localeCompare(a.start));
  $('#ongoing').innerHTML = ongoing.map((h) => `
    <div class="ongoing">
      <p><b>Headache still going</b><br>Since ${esc(fmtDayTime(h.start))} · severity ${h.severity}</p>
      <div class="row">
        <button type="button" class="btn primary" data-end-h="${esc(h.id)}">It ended now</button>
        <button type="button" class="btn" data-edit-h="${esc(h.id)}">Edit</button>
      </div>
    </div>`).join('');

  const items = entriesForDay(today());
  $('#today-list').innerHTML = items.length ? items.map(entryHtml).join('') : '<div class="empty">Nothing logged today yet.</div>';

  const doneToday = db.checkins.some((c) => c.date === today());
  $('#checkin-btn-label').textContent = doneToday ? 'Evening check-in ✓' : 'Evening check-in';

  // Backup reminder
  const hasData = db.headaches.length + db.symptoms.length + db.checkins.length > 0;
  const last = db.settings.lastExport;
  const days = last ? Math.floor((Date.now() - new Date(last)) / 86400000) : null;
  const show = hasData && (days === null || days >= EXPORT_REMINDER_DAYS);
  $('#export-reminder').hidden = !show;
  if (show) $('#export-reminder-text').textContent = days === null ? "You haven't backed up yet." : `Last backup was ${days} days ago.`;
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */
let calMonth = today().slice(0, 7); // "YYYY-MM"
let calSelected = today();

// Every calendar day a headache touched (a headache past midnight counts for both days).
function headacheDays(h) {
  const first = h.start.slice(0, 10);
  let last = h.end ? h.end.slice(0, 10) : today();
  if (last < first) last = first;
  const days = [];
  for (let d = first; d <= last && days.length < 31; d = addDays(d, 1)) days.push(d);
  return days;
}
function headacheDayMap() {
  const map = {}; // date -> max severity
  db.headaches.forEach((h) => headacheDays(h).forEach((d) => { map[d] = Math.max(map[d] ?? -1, h.severity); }));
  return map;
}

function renderCalendar() {
  const [y, m] = calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  $('#cal-month').textContent = first.toLocaleDateString([], { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(y, m, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday first
  const hd = headacheDayMap();
  const sym = new Set(db.symptoms.map((s) => s.time.slice(0, 10)));
  const chk = new Set(db.checkins.map((c) => c.date));
  const t = today();
  let html = '<div class="cal-day blank"></div>'.repeat(offset);
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${calMonth}-${pad(d)}`;
    const sev = hd[date];
    let style = '';
    if (sev !== undefined) {
      count++;
      const alpha = 0.3 + (sev / 10) * 0.7;
      style = `style="background: rgba(255, 75, 75, ${alpha.toFixed(2)})"`;
    }
    const cls = ['cal-day', sev !== undefined ? 'hd' : '', date === t ? 'today' : '', date === calSelected ? 'selected' : '', date > t ? 'future' : ''].join(' ');
    html += `<button type="button" class="${cls}" data-day="${date}" ${style} aria-label="${date}${sev !== undefined ? ', headache severity ' + sev : ''}">
      <span>${d}</span><span class="dots">${sym.has(date) ? '<i class="dot-s"></i>' : ''}${chk.has(date) ? '<i class="dot-c"></i>' : ''}</span></button>`;
  }
  $('#cal-grid').innerHTML = html;
  $('#cal-summary').textContent = `${count} headache day${count === 1 ? '' : 's'} this month`;
  renderDayList();
}
function renderDayList() {
  $('#day-title').textContent = fmtDay(calSelected);
  const items = entriesForDay(calSelected);
  $('#day-list').innerHTML = items.length ? items.map(entryHtml).join('') : '<div class="empty">Nothing logged this day.</div>';
}
$('#cal-grid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]');
  if (!b) return;
  calSelected = b.dataset.day;
  renderCalendar();
});
function shiftMonth(n) {
  const [y, m] = calMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  calMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  renderCalendar();
}
$('#cal-prev').onclick = () => shiftMonth(-1);
$('#cal-next').onclick = () => shiftMonth(1);

/* ------------------------------------------------------------------ */
/* Doctor report                                                       */
/* ------------------------------------------------------------------ */
function stats(days) {
  const end = today();
  const start = addDays(end, -(days - 1));
  const inRange = (d) => d >= start && d <= end;

  const hdDays = new Set();
  db.headaches.forEach((h) => headacheDays(h).forEach((d) => { if (inRange(d)) hdDays.add(d); }));
  const eps = db.headaches.filter((h) => inRange(h.start.slice(0, 10)));
  const sevs = eps.map((h) => h.severity);
  const finished = eps.filter((h) => h.end);
  const avgDurH = finished.length ? finished.reduce((a, h) => a + (parseDT(h.end) - parseDT(h.start)) / 3600000, 0) / finished.length : null;

  const triggers = {};
  eps.forEach((h) => h.triggers.forEach((t) => (triggers[t] = (triggers[t] || 0) + 1)));
  const tags = {};
  db.symptoms.filter((s) => inRange(s.time.slice(0, 10))).forEach((s) => s.tags.forEach((t) => (tags[t] = (tags[t] || 0) + 1)));

  const cks = db.checkins.filter((c) => inRange(c.date));
  const avg = (key) => {
    const vals = cks.map((c) => c[key]).filter((v) => v !== '' && v != null);
    return vals.length ? vals.reduce((a, b) => a + Number(b), 0) / vals.length : null;
  };
  return {
    start, end, days, hdDays: hdDays.size, episodes: eps.length,
    avgSev: sevs.length ? sevs.reduce((a, b) => a + b, 0) / sevs.length : null,
    maxSev: sevs.length ? Math.max(...sevs) : null,
    avgDurH, unfinished: eps.length - finished.length, triggers, tags,
    checkins: cks.length, sleep: avg('sleep'), energy: avg('energy'), focus: avg('focus'),
    mood: avg('mood'), recovery: avg('recovery'), workouts: cks.filter((c) => c.workout).length
  };
}
const f1 = (n) => (n === null ? '–' : (Math.round(n * 10) / 10).toString());

function renderReport() {
  const a = stats(30), b = stats(90);
  const row = (label, x, y, big) => `<tr><td>${label}</td><td class="${big ? 'big' : ''}">${x}</td><td class="${big ? 'big' : ''}">${y}</td></tr>`;
  const countTable = (title, objA, objB, denomA, denomB, denomLabel) => {
    const keys = Array.from(new Set([...Object.keys(objB), ...Object.keys(objA)]))
      .sort((k1, k2) => (objB[k2] || 0) - (objB[k1] || 0) || (objA[k2] || 0) - (objA[k1] || 0));
    if (!keys.length) return `<h3>${title}</h3><p class="muted">None recorded.</p>`;
    const cell = (n, d) => (n ? `${n}${d ? ` <span class="muted">(${Math.round((n / d) * 100)}%)</span>` : ''}` : '–');
    return `<h3>${title}</h3><table class="rtable"><thead><tr><th></th><th>30 days</th><th>90 days</th></tr></thead><tbody>
      ${keys.map((k) => `<tr><td>${esc(k)}</td><td>${cell(objA[k], denomA)}</td><td>${cell(objB[k], denomB)}</td></tr>`).join('')}
      </tbody></table>${denomLabel ? `<p class="muted small">${denomLabel}</p>` : ''}`;
  };
  $('#report').innerHTML = `<div class="report">
    <h2>Headache summary</h2>
    <div class="sub">Generated ${esc(new Date().toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }))} ·
      last 30 days = ${esc(fmtDay(a.start))} – ${esc(fmtDay(a.end))}; last 90 days from ${esc(fmtDay(b.start))}</div>
    <table class="rtable"><thead><tr><th></th><th>30 days</th><th>90 days</th></tr></thead><tbody>
      ${row('Headache days', `${a.hdDays} / 30`, `${b.hdDays} / 90`, true)}
      ${row('Headache days per month', f1(a.hdDays), f1(b.hdDays / 3))}
      ${row('Headache episodes', a.episodes, b.episodes)}
      ${row('Average severity (0–10)', f1(a.avgSev), f1(b.avgSev), true)}
      ${row('Worst severity', a.maxSev ?? '–', b.maxSev ?? '–')}
      ${row('Average duration', a.avgDurH === null ? '–' : f1(a.avgDurH) + ' h', b.avgDurH === null ? '–' : f1(b.avgDurH) + ' h')}
    </tbody></table>
    ${countTable('Triggers', a.triggers, b.triggers, a.episodes, b.episodes, '% = share of headache episodes with this trigger.')}
    ${countTable('Symptom notes', a.tags, b.tags)}
    <h3>Daily check-ins (averages)</h3>
    <table class="rtable"><thead><tr><th></th><th>30 days</th><th>90 days</th></tr></thead><tbody>
      ${row('Check-ins logged', a.checkins, b.checkins)}
      ${row('Sleep (hours)', f1(a.sleep), f1(b.sleep))}
      ${row('Energy (1–10)', f1(a.energy), f1(b.energy))}
      ${row('Focus (1–10)', f1(a.focus), f1(b.focus))}
      ${row('Mood (1–10)', f1(a.mood), f1(b.mood))}
      ${row('Physical recovery (1–10)', f1(a.recovery), f1(b.recovery))}
      ${row('Days worked out', a.workouts, b.workouts)}
    </tbody></table>
    ${b.unfinished ? `<p class="muted small">${b.unfinished} headache(s) have no end time, so they're left out of the average duration.</p>` : ''}
  </div>`;
}
$('#print-btn').onclick = () => window.print();

/* ------------------------------------------------------------------ */
/* Backup: export to CSV / import from CSV                             */
/* ------------------------------------------------------------------ */
const CSV_COLUMNS = {
  headaches: ['id', 'start', 'end', 'severity', 'triggers', 'note', 'duration_hours'],
  symptoms: ['id', 'time', 'tags', 'note'],
  checkins: ['id', 'date', 'sleep_hours', 'energy', 'focus', 'mood', 'recovery', 'worked_out',
    'paracosm_hours', 'video_games_hours', 'football_hours', 'other_hobbies_hours', 'note']
};
function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(cols, rows) {
  return [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function buildCsvFiles() {
  const byKey = (k) => (a, b) => String(a[k]).localeCompare(String(b[k]));
  return {
    headaches: toCsv(CSV_COLUMNS.headaches, [...db.headaches].sort(byKey('start')).map((h) => [
      h.id, h.start, h.end, h.severity, h.triggers.join('; '), h.note,
      h.end ? f1((parseDT(h.end) - parseDT(h.start)) / 3600000) : ''])),
    symptoms: toCsv(CSV_COLUMNS.symptoms, [...db.symptoms].sort(byKey('time')).map((s) => [s.id, s.time, s.tags.join('; '), s.note])),
    checkins: toCsv(CSV_COLUMNS.checkins, [...db.checkins].sort(byKey('date')).map((c) => [
      c.id, c.date, c.sleep, c.energy, c.focus, c.mood, c.recovery, c.workout ? 'yes' : 'no',
      c.paracosm, c.games, c.football, c.hobbies, c.note]))
  };
}

function markExported() {
  db.settings.lastExport = new Date().toISOString();
  saveDb();
  renderBackup();
  toast('Backup saved ✓');
}

$('#export-btn').onclick = async () => {
  const csv = buildCsvFiles();
  const stamp = today();
  const files = Object.entries(csv).map(([name, text]) =>
    new File(['﻿' + text], `healthlog-${name}-${stamp}.csv`, { type: 'text/csv' }));

  // iPhone: open the Share sheet so you can "Save to Files" → iCloud Drive.
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      markExported();
    } catch (e) {
      if (e.name !== 'AbortError') { downloadFiles(files); markExported(); }
    }
    return;
  }
  // Computer: normal downloads.
  downloadFiles(files);
  markExported();
};
function downloadFiles(files) {
  files.forEach((file, i) => setTimeout(() => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, i * 400));
}

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!nonEmpty.length) return [];
  const head = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
const splitList = (s) => (s || '').split(';').map((x) => x.trim()).filter(Boolean);
const numOr = (s, fallback) => (s === '' || s == null || isNaN(Number(s)) ? fallback : Number(s));

$('#import-file').onchange = async (e) => {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  const found = { headaches: [], symptoms: [], checkins: [] };
  let skipped = 0;
  for (const file of files) {
    let rows;
    try { rows = parseCsv(await file.text()); } catch (err) { alert(`Could not read ${file.name}`); continue; }
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]);
    if (cols.includes('severity')) {
      rows.forEach((r) => {
        if (!isDateTime(r.start)) return skipped++;
        found.headaches.push({
          id: r.id || uid(), start: r.start, end: isDateTime(r.end) ? r.end : '',
          severity: Math.min(10, Math.max(0, numOr(r.severity, 0))), triggers: splitList(r.triggers), note: r.note || ''
        });
      });
    } else if (cols.includes('tags')) {
      rows.forEach((r) => {
        if (!isDateTime(r.time)) return skipped++;
        found.symptoms.push({ id: r.id || uid(), time: r.time, tags: splitList(r.tags), note: r.note || '' });
      });
    } else if (cols.includes('sleep_hours')) {
      rows.forEach((r) => {
        if (!isDate(r.date)) return skipped++;
        found.checkins.push({
          id: r.id || uid(), date: r.date, sleep: numOr(r.sleep_hours, 0),
          energy: numOr(r.energy, ''), focus: numOr(r.focus, ''), mood: numOr(r.mood, ''), recovery: numOr(r.recovery, ''),
          workout: /^(yes|true|1)$/i.test(r.worked_out), paracosm: numOr(r.paracosm_hours, 0), games: numOr(r.video_games_hours, 0),
          football: numOr(r.football_hours, 0), hobbies: numOr(r.other_hobbies_hours, 0), note: r.note || ''
        });
      });
    } else {
      alert(`${file.name} doesn't look like a Health Log export — skipped.`);
    }
  }
  const total = found.headaches.length + found.symptoms.length + found.checkins.length;
  if (!total) return alert('No entries found in those files.');
  const ok = confirm(`Import ${found.headaches.length} headaches, ${found.symptoms.length} symptom notes and ${found.checkins.length} check-ins?` +
    `\n\nYour current entries are kept. Entries with the same ID (or check-ins for the same day) are replaced by the imported version.` +
    (skipped ? `\n\n${skipped} row(s) had a bad date and will be skipped.` : ''));
  if (!ok) return;
  found.headaches.forEach((h) => upsert(db.headaches, h));
  found.symptoms.forEach((s) => upsert(db.symptoms, s));
  found.checkins.forEach((c) => {
    db.checkins = db.checkins.filter((x) => x.date !== c.date || x.id === c.id);
    upsert(db.checkins, c);
  });
  found.headaches.forEach((h) => h.triggers.forEach((t) => {
    if (!allTriggers().includes(t)) db.settings.customTriggers.push(t);
  }));
  if (saveDb()) { toast(`Imported ${total} entries ✓`); renderBackup(); }
};

function renderBackup() {
  const last = db.settings.lastExport;
  const n = db.headaches.length + db.symptoms.length + db.checkins.length;
  let status = `<b>${n}</b> entries on this phone. `;
  if (!last) status += 'Never backed up.';
  else {
    const days = Math.floor((Date.now() - new Date(last)) / 86400000);
    status += `Last backup: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago'}.`;
  }
  $('#backup-status').innerHTML = status;
  const box = $('#custom-triggers');
  box.innerHTML = db.settings.customTriggers.length
    ? db.settings.customTriggers.map((t) => `<button type="button" class="chip" data-remove-trigger="${esc(t)}">${esc(t)} ✕</button>`).join('')
    : '<span class="muted small">None yet. Add them with “+ Add” on the headache screen.</span>';
}
$('#custom-triggers').addEventListener('click', (e) => {
  const b = e.target.closest('[data-remove-trigger]');
  if (!b) return;
  db.settings.customTriggers = db.settings.customTriggers.filter((t) => t !== b.dataset.removeTrigger);
  saveDb(); renderBackup();
});
$('#wipe-btn').onclick = () => {
  if (!confirm('Delete ALL your entries from this phone? Make sure you have exported a backup first.')) return;
  if (prompt('Type DELETE to confirm') !== 'DELETE') return toast('Nothing was deleted');
  db = emptyDb();
  saveDb(); toast('All data deleted'); renderBackup();
};

/* ------------------------------------------------------------------ */
/* Start up                                                            */
/* ------------------------------------------------------------------ */
renderChips($('#h-severity'), Array.from({ length: 11 }, (_, i) => String(i)));
$$('#h-severity .chip').forEach((b) => b.style.setProperty('--sev', sevColor(Number(b.dataset.value))));
renderChips($('#s-tags'), SYMPTOM_TAGS);
RATINGS.forEach((r) => renderChips($('#c-' + r), Array.from({ length: 10 }, (_, i) => String(i + 1))));
renderChips($('#c-workout'), ['yes', 'no'], ['Yes 💪', 'No']);
$$('.stepper').forEach(initStepper);
go('home');

// Refresh "Today" if the app is reopened on a new day.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !FORMS.includes(currentView)) go(currentView);
});

// Offline support (only works from a real web address, not when opening the file directly).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
