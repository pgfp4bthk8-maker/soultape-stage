// Merkmale pro Song (seit 0.1.48): Stimmung, Lead-Gesang, Besetzung.
// Besetzung: Einmal die Stamm-Besetzung der Band (settings.lineup = [{ who, plays }]),
// pro Song nur die Abweichungen (song.cast = [{ who, plays, off? }], z. B. „Keyboard“ oder „Akustik, Drop D“).
// off = spielt bei diesem Song nicht mit (reduzierte Besetzung, seit 0.1.49).
// Alles gehört zur Band, nicht zur Person: Es geht im Band-Paket mit. Namen stehen nie im Code.

import { I } from './icons.js';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const key = (w) => String(w || '').trim().toLowerCase();
const same = (a, b) => key(a) === key(b);

/** Stimmung 1–5. Index = Stufe. */
export const MOODS = ['', 'Ballade', 'ruhig', 'mittel', 'flott', 'Vollgas'];
export const cleanMood = (v) => { const n = Math.round(+v); return n >= 1 && n <= 5 ? n : null; };

/** Vorschläge für „spielt“ – nur Instrumente und Stimmungen, keine Namen. */
export const PLAYS_HINTS = ['Keyboard', 'Gitarre', 'E-Gitarre', 'Akustikgitarre', 'Bass', 'Gesang', 'Percussion', 'Drop D', 'Halbton tiefer', 'Kapo 2'];

// Vor 0.1.49 gab es nur Text: „spielt nicht“, „Pause“ usw. zählt weiter als „spielt nicht mit“
const OFF_RE = /^\s*(spielt\s+nicht(\s+mit)?|nicht\s+dabei|pause|pausiert|aus)\s*$/i;
/** Spielt die Person bei diesem Song nicht mit? */
export const isOff = (r) => !!(r && (r.off || OFF_RE.test(r.plays || '')));
/** Steht „spielt“ nur als alter Text für „spielt nicht mit“ da? */
export const offText = (plays) => OFF_RE.test(plays || '');

/** Bereinigt eine Besetzungsliste: ohne leere Namen, jeder Name nur einmal (der erste zählt). */
export function cleanCast(a) {
  if (!Array.isArray(a)) return [];
  const seen = new Set(), out = [];
  for (const r of a) {
    if (!r || typeof r !== 'object') continue;
    const who = String(r.who || '').trim(), plays = String(r.plays || '').trim();
    if (!who || seen.has(key(who))) continue;
    seen.add(key(who));
    const o = { who, plays };
    if (r.off) o.off = true;
    out.push(o);
  }
  return out;
}

/** Kurztext: „ohne Anna, Ben · Carl: Keyboard“ (Stamm-Besetzung: „Anna: Gitarre · Ben: Keyboard“) */
export function castText(a) {
  const c = cleanCast(a);
  const off = c.filter(isOff).map((r) => r.who);
  const rest = c.filter((r) => !isOff(r)).map((r) => `${r.who}: ${r.plays || '–'}`);
  return [off.length ? `ohne ${off.join(', ')}` : '', ...rest].filter(Boolean).join(' · ');
}

const OFF = '\u0000off';   // Vergleichswert für „spielt nicht mit“

/**
 * Besetzung entlang einer Setliste.
 * songs: je Listenplatz der Song, null bei Pause oder fehlendem Song. lineup: Stamm-Besetzung.
 * → Map(Platz → { dev: [{ who, plays, off? }], changes: [{ who, to, back, off, wasOff }] })
 *   dev     = Abweichungen dieses Songs (Zeilen ohne Angabe zählen nicht)
 *   changes = was sich gegenüber dem vorigen Song ändert (vor dem ersten Song: gegenüber der Stamm-Besetzung)
 *   back    = die Person spielt wieder wie in der Stamm-Besetzung
 *   off     = spielt jetzt nicht mit · wasOff = hat beim vorigen Song nicht mitgespielt
 * Pausen zählen nicht: Wer vor der Pause Keyboard spielt und danach auch, wechselt nicht.
 */
export function castPlan(songs, lineup) {
  const stamm = new Map(cleanCast(lineup).map((r) => [key(r.who), r.plays]));
  const names = new Map(cleanCast(lineup).map((r) => [key(r.who), r.who]));
  const out = new Map();
  let prev = null;   // Map(Name → Vergleichswert) beim vorigen Song
  songs.forEach((s, i) => {
    if (!s) return;
    const dev = cleanCast(s.cast).filter((r) => isOff(r) || r.plays);
    const devMap = new Map(dev.map((r) => [key(r.who), isOff(r) ? OFF : r.plays]));
    for (const r of dev) if (!names.has(key(r.who))) names.set(key(r.who), r.who);
    const now = new Map();
    const changes = [];
    for (const [k, who] of names) {
      const cur = devMap.has(k) ? devMap.get(k) : (stamm.get(k) || '');
      const before = prev && prev.has(k) ? prev.get(k) : (stamm.get(k) || '');
      now.set(k, cur);
      if (same(cur, before)) continue;
      const off = cur === OFF;
      changes.push({ who, to: off ? '' : cur, off, wasOff: before === OFF, back: !off && (!devMap.has(k) || same(cur, stamm.get(k) || '')) });
    }
    out.set(i, { dev, changes });
    prev = now;
  });
  return out;
}

function changeHtml(c) {
  const who = `<b>${esc(c.who)}</b>`;
  if (c.off) return `<span class="bto boff">${who} spielt nicht mit</span>`;
  // Instrument nur nennen, wenn es nicht das übliche ist
  if (c.wasOff) return `<span class="bto">${who} kommt wieder dazu${c.to && !c.back ? `: <b>${esc(c.to)}</b>` : ''}</span>`;
  return `<span class="bto">${who} ${c.back ? (c.to ? `zurück auf <b>${esc(c.to)}</b>` : 'wieder wie immer') : `→ <b>${esc(c.to)}</b>`}</span>`;
}
// „Umbau“ nur, wenn jemand das Instrument wechselt; geht nur jemand von der Bühne oder kommt dazu: „Besetzung“
const rebuild = (changes) => changes.some((c) => !c.off && !c.wasOff);
/** Hinweiszeile vor einem Song, bei dem sich die Besetzung ändert. Keine .lrow (Ziehen zählt nur Songs und Pausen). */
export const castSwitchHtml = (changes) => (changes && changes.length
  ? `<div class="bswitch"><span>${I.swap} ${rebuild(changes) ? 'Umbau' : 'Besetzung'}</span>${changes.map(changeHtml).join('')}</div>` : '');
/** Im Song: vor dem nächsten Song der Liste ändert sich die Besetzung. */
export const castNextHtml = (changes) => (changes && changes.length
  ? `<div class="bswitch bnext"><span>${I.swap} ${rebuild(changes) ? 'Danach umbauen' : 'Danach'}</span>${changes.map(changeHtml).join('')}</div>` : '');

/** Stimmung als fünf kleine Balken. */
export function moodHtml(n) {
  n = cleanMood(n);
  if (!n) return '';
  return `<span class="mood m${n}" title="Stimmung: ${MOODS[n]}">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
}

/** Stimmungskurve eines Sets: ein Balken pro Song (ohne Stimmung: flacher Strich). */
export function moodCurve(songs) {
  if (!songs.some((s) => cleanMood(s.mood))) return '';
  return `<span class="mcurve" title="Stimmung im Set (1 = Ballade … 5 = Vollgas)">${songs.map((s) => {
    const n = cleanMood(s.mood);
    return `<i class="${n ? `m${n}` : 'none'}" style="height:${n ? n * 20 : 8}%" title="${esc(s.title)}${n ? ` – ${MOODS[n]}` : ''}"></i>`;
  }).join('')}</span>`;
}
