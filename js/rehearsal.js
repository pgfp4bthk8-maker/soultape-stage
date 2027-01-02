// Proben-Begleiter (seit 0.1.89, Plan: docs/plan-proben-begleiter.md): Übe-Stand und Punkte pro Song.
// Reine Logik, dazu die Anzeige im Song. Seit 0.1.90 auch das Zusammenführen mit dem Stand der Band. Alles steckt in song.reh:
//   band: { st, at, by }   Stand der Band ('neu' | 'ueben' | 'sitzt' | ''), wann und von wem zuletzt geändert
//   own:  { st, at }       eigener Stand – persönlich, nie in Paketen
//   points: [{ id, scope: 'band' | 'own', text, by, created, at, done }]   Punkte zum Abhaken
//   pin:  ID des Punkts, der auch auf der Bühne steht (nur dieses Gerät / die eigene Sicherung)
// at = letzte Änderung (ISO). Damit führt mergeShared() die Stände mehrerer Leute zusammen (der neuere Eintrag gewinnt).
// Deshalb bleibt von einem gelöschten Band-Punkt ein leerer Merker { id, scope, gone: true, at } und ein geleerter
// Band-Stand behält sein Datum. Eigenes wird wirklich gelöscht.
import { I } from './icons.js';

export const STANDS = { neu: 'neu', ueben: 'üben', sitzt: 'sitzt' };
export const POINT_MAX = 200;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const str = (v) => (typeof v === 'string' ? v : '');
const now = () => new Date().toISOString();
/**
 * Zeitpunkt einer Änderung: jetzt, aber immer nach dem bisherigen Eintrag. Geht die Uhr eines Geräts vor, würde sein
 * Eintrag sonst jede spätere Änderung der anderen schlagen.
 */
function stamp(prev) {
  const t = now(), p = Date.parse(prev);
  return prev >= t && p < 8.64e15 ? new Date(p + 1).toISOString() : t;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cleanText = (t) => str(t).replace(/\s+/g, ' ').trim().slice(0, POINT_MAX);
const cleanStand = (x) => ({ st: x && Object.keys(STANDS).includes(x.st) ? x.st : '', at: str(x && x.at), by: str(x && x.by) });

/** Tolerant gelesen: fehlt etwas oder ist es unbrauchbar, kommt leer zurück. Das Original bleibt unberührt. */
export function cleanReh(r) {
  const o = r && typeof r === 'object' ? r : {};
  const points = (Array.isArray(o.points) ? o.points : [])
    .filter((p) => p && typeof p === 'object' && str(p.id) && (p.gone || cleanText(p.text)))
    .map((p) => {
      const scope = p.scope === 'own' ? 'own' : 'band';
      if (p.gone) return { id: p.id, scope, gone: true, at: str(p.at) };
      return { id: p.id, scope, text: cleanText(p.text), by: str(p.by), created: str(p.created), at: str(p.at), done: !!p.done };
    });
  const pin = points.some((p) => p.id === o.pin && !p.gone && !p.done) ? o.pin : '';
  return { band: cleanStand(o.band), own: cleanStand(o.own), points, pin };
}
export const openPoints = (r, scope = '') => cleanReh(r).points.filter((p) => !p.gone && !p.done && (!scope || p.scope === scope));
export const donePoints = (r) => cleanReh(r).points.filter((p) => !p.gone && p.done).sort((a, b) => b.at.localeCompare(a.at));
export const pinned = (r) => { const c = cleanReh(r); return c.points.find((p) => p.id === c.pin) || null; };
/** Ist etwas zu sehen (Stand oder Punkt)? */
export const hasReh = (r) => { const c = cleanReh(r); return !!(c.band.st || c.own.st || c.points.some((p) => !p.gone)); };

const toDo = (st) => st === 'neu' || st === 'ueben';
/** Muss der Song in die Probe? 'band' = ja, für alle · 'own' = nur bei dir offen · '' = nein */
export function rehNeed(r) {
  const c = cleanReh(r), open = (scope) => c.points.some((p) => !p.gone && !p.done && p.scope === scope);
  if (toDo(c.band.st) || open('band')) return 'band';
  return toDo(c.own.st) || open('own') ? 'own' : '';
}
export const ownToDo = (r) => toDo(cleanReh(r).own.st) || openPoints(r, 'own').length > 0;

/** Vorschlag für die nächste Probe: { band: [Songs], own: [Songs] } – neue zuerst, dann „üben“, dann nur Punkte. */
export function rehPlan(songs) {
  const rank = (s, who) => ({ neu: 0, ueben: 1 })[cleanReh(s.reh)[who].st] ?? 2;
  const pick = (who) => songs.filter((s) => rehNeed(s.reh) === who)
    .sort((a, b) => rank(a, who) - rank(b, who) || a.title.localeCompare(b.title, 'de'));
  return { band: pick('band'), own: pick('own') };
}

// ---------- Ändern (schreibt in song.reh; Speichern macht der Aufrufer) ----------
function put(s, r) {
  if (r.band.at || r.band.st || r.own.st || r.points.length) s.reh = r; else delete s.reh;
}
/** Setzt den Stand; derselbe noch einmal = leeren. */
export function setStand(s, who, st, by = '') {
  const r = cleanReh(s.reh);
  const next = r[who].st === st ? '' : st;
  const at = stamp(r[who].at);
  r[who] = who === 'band' ? { st: next, at, by } : { st: next, at };
  put(s, r);
  return next;
}
export function addPoint(s, { text, scope, by = '' }) {
  const t = cleanText(text);
  if (!t) return null;
  const r = cleanReh(s.reh), at = now();
  const p = { id: newId(), scope: scope === 'own' ? 'own' : 'band', text: t, by, created: at, at, done: false };
  r.points.push(p);
  put(s, r);
  return p;
}
/** change: { text } oder { done }. Leerer Text ändert nichts. */
export function changePoint(s, id, change) {
  const r = cleanReh(s.reh), p = r.points.find((x) => x.id === id && !x.gone);
  if (!p) return false;
  if ('text' in change) { const t = cleanText(change.text); if (!t || t === p.text) return false; p.text = t; }
  if ('done' in change) { p.done = !!change.done; if (p.done && r.pin === id) r.pin = ''; }
  p.at = stamp(p.at);
  put(s, r);
  return true;
}
export function removePoint(s, id) {
  const r = cleanReh(s.reh), i = r.points.findIndex((x) => x.id === id);
  if (i < 0) return;
  if (r.points[i].scope === 'band') r.points[i] = { id, scope: 'band', gone: true, at: stamp(r.points[i].at) }; else r.points.splice(i, 1);
  if (r.pin === id) r.pin = '';
  put(s, r);
}
/** Ein Punkt pro Song; noch einmal = lösen. */
export function pinPoint(s, id) {
  const r = cleanReh(s.reh);
  r.pin = r.pin === id ? '' : id;
  put(s, r);
}

// ---------- Mit der Band abgleichen (seit 0.1.90) ----------
/** Was die anderen bekommen: Band-Stand und Band-Punkte (auch die Merker gelöschter). null = nichts eingetragen. */
export function shareReh(r) {
  const c = cleanReh(r), o = {}, points = c.points.filter((p) => p.scope === 'band');
  if (c.band.st || c.band.at) o.band = c.band;
  if (points.length) o.points = points;
  return o.band || o.points ? o : null;
}
const isoAt = (x) => ({ ...x, at: /^\d{4}-\d\d-\d\dT/.test(x.at) ? x.at : '' });
// Gleicher Zeitpunkt, anderer Inhalt: auf allen Geräten muss derselbe gewinnen, egal wer wessen Stand einspielt
const newer = (mine, theirs) => theirs.at > mine.at || (theirs.at === mine.at && JSON.stringify(theirs) > JSON.stringify(mine));
/**
 * Führt den Stand eines anderen (shareReh) mit meinem zusammen: pro Stand und Punkt gewinnt der neuere Eintrag.
 * Eigenes (own, private Punkte) bleibt unberührt. Ändert nichts, sondern liefert { reh, changes } –
 * changes: [{ type: 'stand', from, to, by } | { type: 'new' | 'text' | 'done' | 'open' | 'gone', text, old, by }]
 */
export function mergeShared(mine, theirs) {
  const a = cleanReh(mine), b = cleanReh(theirs), changes = [];
  const band = isoAt(b.band);
  if (newer(a.band, band)) {
    if (a.band.st !== band.st) changes.push({ type: 'stand', from: a.band.st, to: band.st, by: band.by });
    a.band = band;
  }
  for (const p of b.points.map(isoAt)) {
    if (p.scope !== 'band') continue;   // Privates hat in einem Paket nichts verloren
    const i = a.points.findIndex((x) => x.id === p.id), old = a.points[i];
    if (!old) {
      a.points.push(p);
      if (!p.gone) changes.push({ type: 'new', text: p.text, by: p.by, done: p.done });
      continue;
    }
    if (old.scope !== 'band' || !newer(old, p)) continue;
    a.points[i] = p;
    if (p.gone) { if (!old.gone) changes.push({ type: 'gone', text: old.text }); continue; }
    if (old.gone) { changes.push({ type: 'new', text: p.text, by: p.by, done: p.done }); continue; }
    if (old.text !== p.text) changes.push({ type: 'text', text: p.text, old: old.text });
    if (old.done !== p.done) changes.push({ type: p.done ? 'done' : 'open', text: p.text });
  }
  a.points.sort((x, y) => (x.created || '').localeCompare(y.created || ''));
  const x = {};
  put(x, cleanReh(a));   // löst auch die Stecknadel, wenn ihr Punkt erledigt oder gelöscht ist
  return { reh: x.reh, changes };
}

// ---------- Persönlicher Teil (beim Einspielen einer fremden Sicherung, siehe js/store.js) ----------
export const hasOwnReh = (r) => { const c = cleanReh(r); return !!(c.own.st || c.pin || c.points.some((p) => p.scope === 'own')); };
/** Gemeinsamer Teil aus r, persönlicher aus mine (ohne mine: nur der gemeinsame). undefined, wenn nichts übrig ist. */
export function mergeOwn(r, mine) {
  const a = cleanReh(r), b = cleanReh(mine), x = {};
  const points = [...a.points.filter((p) => p.scope === 'band'), ...b.points.filter((p) => p.scope === 'own')];
  put(x, cleanReh({ band: a.band, own: b.own, points, pin: b.pin }));
  return x.reh;
}

// ---------- Anzeige ----------
/** Kleine Schilder für Songliste, Setliste und den Knopf im Song. */
export function rehBadges(r) {
  const c = cleanReh(r), n = openPoints(r).length;
  return [
    c.band.st ? `<span class="rst r-${c.band.st}" title="Übe-Stand der Band">${STANDS[c.band.st]}</span>` : '',
    c.own.st ? `<span class="rst own r-${c.own.st}" title="Dein eigener Übe-Stand">ich: ${STANDS[c.own.st]}</span>` : '',
    n ? `<span class="rst pts" title="Offene Punkte">${I.todo} ${n}</span>` : '',
  ].join('');
}
/** Drei Knöpfe neu · üben · sitzt. who = 'band' | 'own' */
export const standHtml = (r, who, label) => {
  const st = cleanReh(r)[who].st;
  return `<div class="stand" role="group" aria-label="${label}">${Object.entries(STANDS).map(([k, name]) =>
    `<button type="button" class="r-${k}${st === k ? ' on' : ''}" data-stand="${who}:${k}" aria-pressed="${st === k}">${name}</button>`).join('')}</div>`;
};
/** Nach einem Tipp nur die Knöpfe auffrischen (kein Neuzeichnen). */
export function paintStand(el, st) {
  el.querySelectorAll('[data-stand]').forEach((b) => { const on = b.dataset.stand.split(':')[1] === st; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
/** Der angepinnte Punkt als ruhige Zeile über dem Blatt (Bühne und Vorbereitung). */
export const pinHtml = (r) => { const p = pinned(r); return p ? `<div class="pinline">${I.pin}<span>${esc(p.text)}</span></div>` : ''; };

/** Liste der Änderungen für die Vorschau beim Einspielen (changes aus mergeShared). */
export const rehChanges = (changes) => `<ul class="rehch">${changes.map((c) => {
  const by = c.by ? ` <small>${esc(c.by)}</small>` : '';
  const badge = (st) => (st ? `<span class="rst r-${st}">${STANDS[st]}</span>` : '<span class="rst">offen gelassen</span>');
  if (c.type === 'stand') return `<li>Band: ${c.from ? `${badge(c.from)} → ` : ''}${badge(c.to)}${by}</li>`;
  const label = { new: c.done ? 'Neu, schon erledigt' : 'Neuer Punkt', text: 'Geändert', done: 'Erledigt', open: 'Wieder offen', gone: 'Gelöscht' }[c.type];
  return `<li>${label}: <b>${esc(c.text)}</b>${c.old ? ` <small>vorher: ${esc(c.old)}</small>` : ''}${by}</li>`;
}).join('')}</ul>`;

const day = (iso) => { const d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : ''; };
const from = (p) => [p.scope === 'own' ? 'nur ich' : ['Band', esc(p.by)].filter(Boolean).join(' · '), day(p.created)].filter(Boolean).join(' · ');

/**
 * Kasten „Probe“ im Song (nur Vorbereitung). Zeichnet nur sich selbst neu, das Blatt bleibt stehen.
 * mem: { scope, draft: { [songId]: Text } } – überlebt das Neuzeichnen der Ansicht · changed(): speichern und Knopf auffrischen
 */
export function mountReh(box, s, { name = '', mem, changed }) {
  let edit = '', doneOpen = false, saveT = 0;
  const draw = () => {
    const r = cleanReh(s.reh), open = openPoints(s.reh), done = donePoints(s.reh);
    const scope = mem.scope === 'own' ? 'own' : 'band';
    box.innerHTML = `
      <div class="rehstands"><div><span class="lbl">Band</span>${standHtml(r, 'band', 'Übe-Stand der Band')}</div>
        <div><span class="lbl">Nur ich</span>${standHtml(r, 'own', 'Dein eigener Übe-Stand')}</div></div>
      <ul class="points">${open.map((p) => `<li data-pt="${esc(p.id)}">
        <button type="button" class="tick" data-tick title="Erledigt" aria-label="Erledigt: ${esc(p.text)}"></button>
        ${edit === p.id ? `<input type="text" data-ptedit value="${esc(p.text)}" maxlength="${POINT_MAX}" aria-label="Punkt ändern">`
    : `<button type="button" class="pt" data-ptopen title="Antippen zum Ändern"><span>${esc(p.text)}</span><small>${from(p)}</small></button>`}
        <button type="button" class="btn ghost pinbtn${r.pin === p.id ? ' on' : ''}" data-pin aria-pressed="${r.pin === p.id}" title="${r.pin === p.id ? 'Steht auch auf der Bühne – antippen zum Lösen' : 'Auch auf der Bühne zeigen'}" aria-label="Auch auf der Bühne zeigen">${I.pin}</button></li>`).join('')}</ul>
      <form class="newpt">
        <input type="text" data-new value="${esc((mem.draft || {})[s.id] || '')}" maxlength="${POINT_MAX}" placeholder="Neuer Punkt, z. B. Schluss unsauber" aria-label="Neuer Punkt" enterkeyhint="done">
        <div class="modesw" role="group" aria-label="Für wen">${[['band', 'Band'], ['own', 'Nur ich']].map(([k, l]) => `<button type="button" class="seg prep${scope === k ? ' on' : ''}" data-scope="${k}" aria-pressed="${scope === k}">${l}</button>`).join('')}</div>
        <button type="submit" class="btn">${I.plus} Eintragen</button>
      </form>
      ${done.length ? `<details class="donepts"${doneOpen ? ' open' : ''}><summary>Erledigt (${done.length})</summary><ul class="points">${done.map((p) => `<li data-pt="${esc(p.id)}">
        <button type="button" class="tick on" data-untick title="Wieder öffnen" aria-label="Wieder öffnen: ${esc(p.text)}">${I.check}</button>
        <span class="pt"><span>${esc(p.text)}</span><small>${from(p)}${day(p.at) ? ` · erledigt ${day(p.at)}` : ''}</small></span>
        <button type="button" class="btn ghost danger" data-rm title="Endgültig löschen" aria-label="Endgültig löschen: ${esc(p.text)}">${I.trash}</button></li>`).join('')}</ul></details>` : ''}`;
    bind();
  };
  const act = (fn) => { edit = ''; fn(); changed(); draw(); };
  const bind = () => {
    const all = (sel, fn) => box.querySelectorAll(sel).forEach((el) => fn(el, (el.closest('[data-pt]') || { dataset: {} }).dataset.pt));
    all('[data-stand]', (b) => { b.onclick = () => { const [who, st] = b.dataset.stand.split(':'); act(() => setStand(s, who, st, name)); }; });
    all('[data-tick]', (b, id) => { b.onclick = () => act(() => changePoint(s, id, { done: true })); });
    all('[data-untick]', (b, id) => { b.onclick = () => act(() => changePoint(s, id, { done: false })); });
    all('[data-rm]', (b, id) => { b.onclick = () => act(() => removePoint(s, id)); });
    all('[data-pin]', (b, id) => { b.onclick = () => act(() => pinPoint(s, id)); });
    all('[data-ptopen]', (b, id) => { b.onclick = () => { edit = id; draw(); const f = box.querySelector('[data-ptedit]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }; });
    all('[data-ptedit]', (f, id) => {
      // Gespeichert wird schon beim Tippen: Auf dem iPad verliert das Feld den Fokus nicht immer, bevor etwas anderes
      // angetippt wird – der Text ginge sonst verloren. Leeres Feld oder Escape = alter Text.
      const old = cleanReh(s.reh).points.find((p) => p.id === id).text;
      const store = (t) => { clearTimeout(saveT); changePoint(s, id, { text: t.trim() ? t : old }); };
      f.oninput = () => { store(f.value); saveT = setTimeout(changed, 400); };
      const end = () => { clearTimeout(saveT); changed(); edit = ''; };
      // Ein Tipp auf einen anderen Knopf des Kastens soll noch ankommen: erst danach neu zeichnen
      f.onblur = () => { if (edit !== id) return; end(); setTimeout(() => { if (f.isConnected) draw(); }, 200); };
      f.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); if (e.key === 'Escape') store(old); end(); draw(); } };
    });
    const det = box.querySelector('.donepts'); if (det) det.ontoggle = () => { doneOpen = det.open; };
    const inp = box.querySelector('[data-new]');
    inp.oninput = () => { mem.draft = { ...(mem.draft || {}), [s.id]: inp.value }; };
    all('[data-scope]', (b) => {
      b.onpointerdown = (e) => e.preventDefault();   // die Tastatur bleibt offen
      b.onclick = () => { mem.scope = b.dataset.scope; box.querySelectorAll('[data-scope]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); };
    });
    box.querySelector('.newpt').onsubmit = (e) => {
      e.preventDefault();
      if (!inp.value.trim()) { inp.focus(); return; }
      addPoint(s, { text: inp.value, scope: mem.scope, by: name });
      if (mem.draft) delete mem.draft[s.id];
      changed(); draw();
      box.querySelector('[data-new]').focus();   // gleich der nächste Punkt
    };
  };
  draw();
}
