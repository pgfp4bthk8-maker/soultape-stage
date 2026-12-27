// Blatt-Ansicht beim Ändern (seit 0.1.86): Akkorde direkt im Blatt antippen, tauschen, verschieben, löschen.
// Hier steht nur die reine Rechnung am Rohtext (keine Anzeige, kein Speichern); die Bedienung ist mountTap() in app.js.
//
// Adressen: src = Zeilennummer im Rohtext, k = wievielter Akkord der Zeile (wie data-c aus renderSheet({ edit })),
// pos = Stelle im Songtext der Zeile ohne die Akkord-Klammern (wie data-p).
// Jede Änderung läuft durch guard(): Ändert sich dabei irgendwo der Songtext oder die Art einer Zeile (aus
// „[Am]Solo“ würde ohne Akkord eine Überschrift), gibt es null zurück und das Blatt bleibt, wie es ist.
import { parseSheet, bracketKind, isChord, normalizeChord } from './chordpro.js';

const splitRaw = (raw) => String(raw).replace(/\r\n?/g, '\n').split('\n');

/** Akkord-Zeichen, die man wählen kann: echte Akkorde und unbekannte Kürzel, keine Hinweise und Füllzeichen. */
export const isTapChord = (c) => !!c.trim() && !['note', 'filler'].includes(bracketKind(c).kind);

/**
 * Zerlegt die Zeile src: { src, n, kind: 'text', text, chords: [{ pos, raw }] } für Zeilen mit Klammern (oder ohne
 * Akkorde) und für Akkordzeilen über Text (n = 2) – oder { kind: 'tokens', head, parts } für Zeilen wie „| Am | F |“.
 * null = nicht im Blatt zu ändern (Überschrift, Hinweis, Direktive, Tabulatur …).
 */
export function readLine(raw, src, rows = parseSheet(raw)) {
  const lines = splitRaw(raw), line = lines[src];
  const row = rows.find((r) => r.src === src && (r.type === 'lyric' || r.type === 'chords'));
  if (!row || line === undefined || line.trim().startsWith('{')) return null;
  if (row.type === 'chords') {
    // „INTRO | C | F |“: die Akkorde beginnen erst nach der Überschrift
    const cut = rows.some((r) => r.src === src && r.type === 'section') ? line.indexOf('|') : 0;
    return { src, n: 1, kind: 'tokens', head: line.slice(0, cut), parts: line.slice(cut).split(/(\s+)/).filter((x) => x !== '') };
  }
  if (row.span === 2) {
    const text = lines[src + 1].replace(/\t/g, '    ');
    const chords = [...line.matchAll(/\S+/g)].map((m) => ({ pos: Math.min(m.index, text.length), raw: m[0] }));
    return { src, n: 2, kind: 'text', text, chords };
  }
  const chords = [];
  let text = '', last = 0;
  for (const m of line.matchAll(/\[([^\]]*)\]/g)) {
    text += line.slice(last, m.index);
    chords.push({ pos: text.length, raw: m[1] });
    last = m.index + m[0].length;
  }
  return { src, n: 1, kind: 'text', text: text + line.slice(last), chords };
}

/** Zeile wieder zusammensetzen; [] = die Zeile ist leer geworden und entfällt. */
export function writeLine(m) {
  let out = '';
  if (m.kind === 'tokens') out = m.head + m.parts.join('');
  else {
    let last = 0;
    for (const c of m.chords) { out += m.text.slice(last, c.pos) + `[${c.raw}]`; last = c.pos; }
    out += m.text.slice(last);
  }
  return out.trim() ? [out] : [];
}

const slots = (m) => m.parts.reduce((a, t, i) => (/\S/.test(t) ? [...a, i] : a), []);   // k → Stelle in parts
const bare = (t) => t.replace(/^\[(.+)\]$/, '$1');
export function chordAt(m, k) {
  if (!m) return null;
  if (m.kind === 'text') return m.chords[k] ? m.chords[k].raw : null;
  const i = slots(m)[k];
  return i === undefined ? null : bare(m.parts[i]);
}
/** Akkordzeile ohne Text: ◀ ▶ tauscht die Reihenfolge, statt Buchstaben zu zählen. */
const wordless = (m) => m.kind === 'tokens' || !m.text.trim();

function take(m, k) {
  if (m.kind === 'text') return m.chords.splice(k, 1)[0].raw;
  const i = slots(m)[k], c = bare(m.parts[i]);
  m.parts.splice(i, /^\s+$/.test(m.parts[i + 1] || '') ? 2 : 1);
  return c;
}
/** Setzt den Akkord an die Stelle pos, hinter Akkorde, die dort schon stehen; gibt k zurück. */
function put(m, pos, chord) {
  if (m.kind === 'text') {
    const p = Math.max(0, Math.min(m.text.length, pos));
    let k = 0;
    while (k < m.chords.length && m.chords[k].pos <= p) k++;
    m.chords.splice(k, 0, { pos: p, raw: chord });
    return k;
  }
  if (m.parts.length && /\S/.test(m.parts[m.parts.length - 1])) m.parts.push(' ');
  m.parts.push(isChord(chord) ? normalizeChord(chord) : chord);   // ohne Klammern zählt nur „Am“, nicht „a“
  return slots(m).length - 1;
}

/** Was vom Blatt nie anders werden darf: Art und Text jeder Zeile, ohne Akkorde und Leerraum. */
function essence(rows) {
  const out = [];
  for (const r of rows) {
    let t = r.text || '';
    if (r.type === 'lyric') {
      t = r.segs.map((s) => (s.chord !== null && s.chord.trim() && !isTapChord(s.chord) ? `[${s.chord}]` : '') + s.text).join('');
    } else if (r.type === 'chords') t = r.tokens.filter((x) => /\S/.test(x) && !isTapChord(bare(x))).join(' ');
    t = t.replace(/\s+/g, ' ').trim();
    if (r.type === 'empty' || (!t && (r.type === 'lyric' || r.type === 'chords'))) continue;
    out.push(`${r.type}|${r.chorus ? 1 : 0}|${t}`);
  }
  return out.join('\n');
}
export const sameText = (a, b) => essence(parseSheet(a)) === essence(parseSheet(b));

/** Geänderte Zeilen zurückschreiben; sel = { src, k } wird auf die neuen Zeilennummern umgerechnet. */
function finish(raw, models, sel) {
  const lines = splitRaw(raw);
  let shift = 0;
  for (const m of [...models].sort((a, b) => b.src - a.src)) {
    const out = writeLine(m);
    lines.splice(m.src, m.n, ...out);
    if (sel && m.src < sel.src) shift += out.length - m.n;
  }
  const text = lines.join('\n');
  if (!sameText(raw, text)) return null;
  return { text, sel: sel ? { ...sel, src: sel.src + shift } : null };
}

/** Akkord k gegen einen anderen tauschen; „(x3)“ und runde Klammern um den Akkord bleiben. */
export function replaceChord(raw, { src, k }, chord) {
  const m = readLine(raw, src), old = chordAt(m, k);
  if (old === null) return null;
  const b = bracketKind(old);
  const neu = b.kind === 'repeat' ? `${chord}(${b.times})` : b.kind === 'paren' ? `(${chord})` : chord;
  if (m.kind === 'text') m.chords[k].raw = neu;
  else { const i = slots(m)[k]; m.parts[i] = /^\[/.test(m.parts[i]) ? `[${neu}]` : isChord(neu) ? normalizeChord(neu) : neu; }
  return finish(raw, [m], { src, k });
}

export function removeChord(raw, { src, k }) {
  const m = readLine(raw, src);
  if (chordAt(m, k) === null) return null;
  take(m, k);
  return finish(raw, [m], null);
}

export function insertAt(raw, { src, pos }, chord) {
  const m = readLine(raw, src);
  if (!m) return null;
  return finish(raw, [m], { src, k: put(m, pos, chord) });
}

/** Akkord an eine andere Stelle setzen, auch in eine andere Zeile. */
export function moveChord(raw, from, to) {
  const rows = parseSheet(raw);
  const a = readLine(raw, from.src, rows), b = to.src === from.src ? a : readLine(raw, to.src, rows);
  if (!b || chordAt(a, from.k) === null) return null;
  const k = put(b, to.pos, take(a, from.k));
  return finish(raw, a === b ? [a] : [a, b], { src: to.src, k });
}

/** ◀ ▶: im Text ein Zeichen weiter, in einer reinen Akkordzeile mit dem Nachbarn tauschen; null = geht nicht weiter. */
export function nudgeChord(raw, { src, k }, d) {
  const m = readLine(raw, src);
  if (chordAt(m, k) === null) return null;
  if (m.kind === 'tokens') {
    const at = slots(m);
    let j = k + d;
    while (at[j] !== undefined && !isTapChord(bare(m.parts[at[j]]))) j += d;   // Taktstriche überspringen
    if (at[j] === undefined) return null;
    [m.parts[at[k]], m.parts[at[j]]] = [m.parts[at[j]], m.parts[at[k]]];
    return finish(raw, [m], { src, k: j });
  }
  const c = m.chords, j = k + d;
  if (wordless(m)) {
    if (!c[j]) return null;
    [c[k].raw, c[j].raw] = [c[j].raw, c[k].raw];
    return finish(raw, [m], { src, k: j });
  }
  if (c[j] && c[j].pos === c[k].pos) {   // gleiche Stelle: erst am Nachbarn vorbei
    [c[k], c[j]] = [c[j], c[k]];
    return finish(raw, [m], { src, k: j });
  }
  const p = c[k].pos + d;
  if (p < 0 || p > m.text.length) return null;
  c[k].pos = p;
  return finish(raw, [m], { src, k });
}
