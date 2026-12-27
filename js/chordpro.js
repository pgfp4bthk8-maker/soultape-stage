// ChordPro: Einlesen, Analysieren, Transponieren, Darstellen.
// Bewusst tolerant, weil echte Dateien aus dem Proberaum selten sauber sind.

import { I } from './icons.js';
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
// Tonarten (nach Halbton 0=C … 11=B), die üblicherweise mit b statt # geschrieben werden
const FLAT_MAJOR = new Set([1, 3, 5, 8, 10]);        // Db Eb F Ab Bb
const FLAT_MINOR = new Set([0, 2, 3, 5, 7, 10]);     // Cm Dm Ebm Fm Gm Bbm

const CHORD_RE = /^([A-H])(#|b)?([^/\s]*)(?:\/([A-H])(#|b)?)?$/;
const SUFFIX_OK = /^(m|min|maj|M|dim|aug|sus|add|no|°|ø|\+|-|\(|\)|,|#|b|\d)*$/;

// Eigene Kürzel des Nutzers für Umkehrungen (am 08.11.2026 gemeinsam geklärt):
//   C-2 (auch „C 2“)  = 2. Umkehrung, Quinte unten  → C/G
//   D1  (auch „D-1“)  = 1. Umkehrung, Terz unten    → D/F#   (bei Moll kleine Terz: Am1 → Am/C)
//   G 0 (auch „G0“)   = Grundstellung               → G
// Achtung: D2, A2 OHNE Strich bedeuten „add2“ (D-Dur mit e) – keine Umkehrung.
const INV_RE = /^([A-H])(#|b)?(m?)(?:(?:-|\s+)([012])|([01]))$/;
const semiOf = (root, acc) => (BASE[root] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;

// Deutsche Notennamen: Cis/Fis/Gis = C#/F#/G#, Es/As/Des/Ges = Eb/Ab/Db/Gb (aber Asus4 bleibt Asus4)
const GER_ACC_RE = /^([A-H])(is|es|s)(?=$|[m\d/(]|maj|dim|aug|sus|add)/;
function germanNote(s) {
  const g = GER_ACC_RE.exec(s);
  if (!g || (g[2] === 's' && !/[AE]/.test(g[1]))) return s;
  return g[1] + (g[2] === 'is' ? '#' : 'b') + s.slice(g[0].length);
}

/**
 * Bringt Akkorde in die übliche englische Form, bevor sie gelesen werden:
 *  - Kleinbuchstabe = Moll (deutsche Liederbuch-Schreibweise): a → Am, em → Em, bm7 → Bm7
 *  - deutsche Namen: Cism → C#m, Gis → G#, D/Fis → D/F#
 */
export function normalizeChord(raw) {
  let s = raw.trim();
  const minor = /^[a-h]/.test(s);
  if (minor) s = s[0].toUpperCase() + s.slice(1);
  s = germanNote(s);
  s = s.replace(/\/([A-Ha-h])(is|es|s)?$/, (all, n, a) => {
    const N = n.toUpperCase();
    if (!a || (a === 's' && !/[AE]/.test(N))) return '/' + N + (a || '');
    return '/' + N + (a === 'is' ? '#' : 'b');
  });
  if (minor) {
    const m = /^([A-H][#b]?)(.*)$/.exec(s);
    if (m && !/^m(?!aj)/.test(m[2])) s = m[1] + 'm' + m[2];
  }
  return s;
}

/** Zerlegt einen Akkord. Gibt null zurück, wenn es kein Akkord ist. */
export function parseChord(raw) {
  const s = normalizeChord(raw);
  const inv = INV_RE.exec(s);
  if (inv) {
    const [, root, acc = '', minor, withSep, noSep] = inv;
    const semi = semiOf(root, acc);
    const n = Number(withSep !== undefined ? withSep : noSep);
    const bassSemi = n === 0 ? null : (semi + (n === 1 ? (minor ? 3 : 4) : 7)) % 12;
    return { semi, suffix: minor, bassSemi, review: false, inversion: n };
  }
  const m = CHORD_RE.exec(s);
  if (!m) return null;
  const [, root, acc = '', suffix, bass, bassAcc = ''] = m;
  if (!SUFFIX_OK.test(suffix)) return null;
  const semi = semiOf(root, acc);
  const bassSemi = bass ? semiOf(bass, bassAcc) : null;
  // Unbekannte eigene Kürzel mit Strich (z. B. C-5) lieber gemeinsam prüfen
  const review = /^-\d/.test(suffix);
  return { semi, suffix, bassSemi, review };
}

/** Prüft, ob ein Token ein (gültiger oder prüfbedürftiger) Akkord ist. */
export const isChord = (tok) => parseChord(tok) !== null;

/**
 * Ordnet den Inhalt einer eckigen Klammer ein (Internet-Vorlagen schreiben dort nicht nur Akkorde hinein):
 *  chord   – [Am], [C-2]
 *  multi   – mehrere Akkorde: [Eb-Bb-Eb]
 *  paren   – Akkord in runden Klammern: [(E5)]
 *  repeat  – Akkord mit Wiederholung: [C#m(x3)]
 *  filler  – Füllzeichen/Wiederholung ohne Akkord: [-], [~], [#], [(x2)]
 *  note    – Text-Hinweis: [guitar stops], [Chorus]
 *  odd     – unbekannt → blau „bitte prüfen“
 */
export function bracketKind(raw) {
  const s = raw.trim();
  if (parseChord(s)) return { kind: 'chord' };
  let m = /^\((.+)\)$/.exec(s);
  if (m && parseChord(m[1])) return { kind: 'paren', chord: m[1] };
  m = /^(.+?)\s*\(\s*(x\s*\d+|\d+\s*x)\s*\)$/i.exec(s);
  if (m && parseChord(m[1])) return { kind: 'repeat', chord: m[1], times: m[2] };
  const parts = s.split('-');
  if (parts.length > 1 && parts.every((p) => p && parseChord(p))) return { kind: 'multi', parts };
  if (/^[-~/%|#*.\s]*$/.test(s) || /^\(?\s*(x\s*\d+|\d+\s*x)\s*\)?$/i.test(s)) return { kind: 'filler' };
  if (/\s/.test(s) || /^[A-Za-zÄÖÜäöüß]{4,}$/.test(s)) return { kind: 'note' };
  return { kind: 'odd' };
}

// Eigene Schreibweise der schwarzen Tasten (seit 0.1.79, Wunsch des Nutzers: „Fis statt Ges, aber B statt Ais“).
// settings.spell = ['C#'|'Db', 'D#'|'Eb', 'F#'|'Gb', 'G#'|'Ab', 'A#'|'Bb'] oder fehlt = automatisch nach Tonart.
// Gilt nur für die Anzeige (auch ohne Transponieren, auch Bassnoten); der Rohtext des Blatts bleibt unverändert.
export const BLACK_KEYS = [1, 3, 6, 8, 10];
export const SPELL_DEFAULT = ['C#', 'Eb', 'F#', 'G#', 'Bb'];
let SPELL = null;   // Halbton → Name, null = automatisch
export function cleanSpell(x) {
  if (!Array.isArray(x) || x.length !== BLACK_KEYS.length) return null;
  return BLACK_KEYS.map((semi, i) => (x[i] === FLAT[semi] || x[i] === SHARP[semi] ? x[i] : SPELL_DEFAULT[i]));
}
export function setSpelling(x) {
  const c = cleanSpell(x);
  SPELL = c ? new Map(BLACK_KEYS.map((semi, i) => [semi, c[i]])) : null;
}

function noteName(semi, useFlats, notation) {
  const s12 = ((semi % 12) + 12) % 12;
  let n = (SPELL && SPELL.get(s12)) || (useFlats ? FLAT : SHARP)[s12];
  if (notation === 'de') {
    if (n === 'B') n = 'H';
    else if (n === 'Bb' || n === 'A#') n = 'B';
  }
  return n;
}

/** Bestimmt, ob die Zieltonart eher mit b geschrieben wird. */
export function prefersFlats(key, steps) {
  if (!key) return false;
  const k = parseChord(key);
  if (!k) return false;
  const minor = /^m(?!aj)/.test(k.suffix);
  const t = (k.semi + steps + 120) % 12;
  return minor ? FLAT_MINOR.has(t) : FLAT_MAJOR.has(t);
}

/** Transponiert einen Akkord und schreibt ihn in deutscher (H) oder englischer (B) Schreibweise. */
export function formatChord(raw, steps = 0, notation = 'de', useFlats = false) {
  const c = parseChord(raw);
  if (!c) return raw;
  // Ohne Transposition die Schreibweise der Vorlage beibehalten (Bb bleibt Bb, F# bleibt F#)
  if (steps === 0) {
    const n = normalizeChord(raw);
    if (/^[A-H]b/.test(n)) useFlats = true;
    else if (/^[A-H]#/.test(n)) useFlats = false;
  }
  let out = noteName(c.semi + steps, useFlats, notation) + c.suffix;
  if (c.bassSemi !== null) out += '/' + noteName(c.bassSemi + steps, useFlats, notation);
  return out;
}

export function transposeKey(key, steps, notation) {
  if (!key) return '';
  return formatChord(key, steps, notation, prefersFlats(key, steps));
}

// ---------- Einlesen ----------

const SECTION_RE = /^\(?\s*((?:pre-?|post-?)?chorus|verse|strophe|str\.?|\d\.\s*str\.?|refrain|ref\.?\d*|bridge|intro|outro|solo|guitar solo|instrumental|interlude|zwischenspiel|coda|ending|ende|break)\b[^()]*\)?\s*:?\s*$/i;
// Seit 0.1.33 zusätzlich: jede Abschnittsart, die KINDS in flow.js kennt („Vers 2“, „2. Strophe“, „Schluss“, „Git-Solo“).
// Bewusst streng – nur Wort, Nummer, Wiederholung, Doppelpunkt, Klammern –, damit keine Textzeile
// wie „Schluss mit lustig“ oder „Vers für Vers“ zur Überschrift wird. Neue Art in flow.js → auch hier eintragen!
const SECTION_WORDS = ['pre(?:-?\\s*chorus)?', 'chorus', 'vor-?refrain', 'refrain', 'ref\\.?', 'verse?', 'strophe', 'str\\.?',
  'bridge', 'intro', 'einleitung', 'outro', 'coda', 'ending', 'ende', 'schluss',
  '(?:(?:guitar|gitarren|git|keys?|piano|orgel|sax|bass|drum)\\s*-?)?solo', 'instrumental', 'interlude', 'zwischenspiel', 'break'].join('|');
const REPEAT = '(?:\\d{1,2}\\s*x|x\\s*\\d{1,2})';
const SECTION_HEAD = `(?:\\d{1,2}(?:\\s*\\.\\s*|\\s+))?(?:${SECTION_WORDS})(?:\\s*\\.?\\s*\\d{1,2}\\.?)?(?:\\s*${REPEAT}|\\s*\\(\\s*${REPEAT}\\s*\\))?\\s*:?`;
const SECTION_STRICT_RE = new RegExp(`^(?:${SECTION_HEAD}|\\(\\s*${SECTION_HEAD}\\s*\\)\\s*:?)$`, 'i');
const isSection = (t) => SECTION_RE.test(t) || SECTION_STRICT_RE.test(t.trim());
/** Ist diese Rohzeile eine Abschnitts-Überschrift? (für die Abschnitts-Knöpfe, seit 0.1.47; auch „[Intro]“) */
export function isSectionLine(line) {
  const t = String(line).trim().replace(/^\[([^\]]*)\]$/, '$1').trim();
  return !!t && t.length <= 40 && !/[[\]{}]/.test(t) && isSection(t);
}
/** Anzeigename einer Überschrift. Eine Klammer am Ende („Chorus (2x)“) bleibt vollständig. */
const sectionTitle = (s) => (!s.startsWith('(') && s.includes('(') ? s.replace(/\s*:$/, '') : s.replace(/^\(|\)\s*:?$|:$/g, '')).trim();
const KAWAI_RE = /^\(?\s*\d{2}[A-C](?:[\s+]|$|\)|EFF)/;
const MEDLEY_RE = /^[-—–_]{3,}\s*([^-—–_].*?)\s*[-—–_]{3,}\s*$/;
// Abschnittsname, der einen Refrain meint (Pre-Chorus zählt nicht dazu)
const isChorusName = (t) => {
  const n = t.replace(/^\(?\s*(?:\d{1,2}(?:\s*\.\s*|\s+))?/, '');   // „2. Refrain“ → „Refrain“
  return /chorus|refrain|^ref(\.|\d|\b)/i.test(n) && !/^(?:pre|vor-?refrain)/i.test(n);
};
// Besetzungs-Hinweise ohne Klammern, z. B. „Bass & Drums In“, „Guitar Only“, „nur Git“
const INSTR = '(?:guitars?|gitarren?|git|bass|drums|schlagzeug|keys|keyboards?|piano|klavier|orgel|organ|synth|vocals?|gesang|band|alle|all)';
const INSTR_LIST = `${INSTR}(?:\\s*(?:&|\\+|/|,|und|and)\\s*${INSTR})*`;
const HINT_RE = new RegExp(`^(?:(?:nur|only)\\s+${INSTR_LIST}|${INSTR_LIST}\\s+(?:in|out|only|solo|raus|rein|allein|dazu|ab|weg|einsatz|stop|tacet))\\s*!*$`, 'i');
const normText = (s) => (s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
// Klammer-Inhalt bis 4 Wörter = Spielhinweis wie „(Lauf)“ oder „(bis Gesang einsetzt)“;
// länger = Backing-Vocals oder gesprochener Einwurf
const isHint = (t) => t.trim().split(/\s+/).length <= 4;

// Eigene Direktive für Soundwechsel am Nord (andere Programme ignorieren unbekannte Direktiven)
const SWITCH_NAMES = ['wechsel', 'soundwechsel', 'x_wechsel'];
const SLOT_RE = /^([A-T])\s?(\d{2})(?=$|[\s,;:·–-])/;

/** Baut die Rohtext-Zeile für einen Soundwechsel. */
export const switchLine = (text) => `{wechsel: ${String(text).replace(/[{}\n\r]/g, ' ').trim()}}`;
/** Liest den Text eines Soundwechsels aus einer Rohtext-Zeile (oder null). */
export function switchText(line) {
  const d = directive(line || '');
  return d && SWITCH_NAMES.includes(d.name) ? d.value : null;
}

function directive(line) {
  const m = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(line.trim());
  return m ? { name: m[1].toLowerCase(), value: (m[2] || '').trim() } : null;
}

/** Teilt eine ChordPro-Datei mit {new_song} in einzelne Songtexte. */
export function splitSongs(text) {
  const t = text.replace(/\r\n?/g, '\n');
  const chunks = t.split(/^\s*\{\s*(?:new_song|ns)\s*\}\s*$/im).map((c) => c.trim()).filter(Boolean);
  return chunks.map((raw) => ({ raw, meta: readMeta(raw) }));
}

/** Tempo in Schlägen pro Minute (30–300) aus Text wie „120“, „120 BPM“ oder „96.5“; sonst null. */
export function readBpm(v) {
  const m = /(\d{2,3}(?:[.,]\d+)?)/.exec(String(v ?? ''));
  const n = m ? Math.round(parseFloat(m[1].replace(',', '.'))) : 0;
  return n >= 30 && n <= 300 ? n : null;
}
/** Schläge pro Takt (1–16) aus einer Taktart wie „3/4“, „6/8“ oder „4“; sonst null. */
export function readBeats(v) {
  const m = /^\s*(\d{1,2})\s*(?:\/\s*\d{1,2})?\s*$/.exec(String(v ?? ''));
  const n = m ? +m[1] : 0;
  return n >= 1 && n <= 16 ? n : null;
}

/** Liest Titel, Interpret, Tonart, Tempo, Taktart und alte Kawai-Codes aus einem Songtext. */
export function readMeta(raw) {
  const meta = { title: '', artist: '', key: '', kawai: [], bpm: null, beats: null };
  for (const line of raw.split('\n')) {
    const d = directive(line);
    if (d) {
      if (['title', 't'].includes(d.name)) meta.title = d.value;
      else if (['subtitle', 'st', 'artist'].includes(d.name)) meta.artist = meta.artist || d.value;
      else if (d.name === 'key') meta.key = d.value;
      else if (d.name === 'tempo') meta.bpm = meta.bpm || readBpm(d.value);
      else if (d.name === 'time') meta.beats = meta.beats || readBeats(d.value);
      continue;
    }
    const s = line.trim();
    if (KAWAI_RE.test(s)) meta.kawai.push(s.replace(/^\(|\)$/g, ''));
  }
  // Interpret ohne Direktive direkt unter dem Titel (z. B. „Bryan Adams“)
  if (!meta.artist) {
    const lines = raw.split('\n').map((l) => l.trim());
    const ti = lines.findIndex((l) => /^\{\s*(title|t)\s*:/i.test(l));
    const next = ti >= 0 ? lines[ti + 1] : '';
    if (isArtistLine(next)) meta.artist = next;
  }
  return meta;
}

/** Kurze Textzeile direkt unter dem Titel, die wie ein Interpret aussieht (z. B. „Bryan Adams“). */
function isArtistLine(s) {
  return !!s && !s.startsWith('{') && !s.startsWith('#') && !/[[\]]/.test(s) && s.split(/\s+/).length <= 4
    && !KAWAI_RE.test(s) && !isSection(s) && !isChordLine(s) && !/^\(/.test(s);
}

/** Schlägt eine Tonart aus den Akkorden vor (erster Akkord, gegengeprüft mit dem letzten). */
export function guessKey(raw) {
  const chords = [];
  for (const r of parseSheet(raw)) {
    if (r.type === 'chords') chords.push(...r.tokens.map((t) => t.replace(/^\[|\]$/g, '')).filter(isChord));
    if (r.type === 'lyric') chords.push(...r.segs.map((x) => (x.chord || '').trim()).filter(isChord));
    if (chords.length) break;
  }
  if (!chords.length) return '';
  const first = parseChord(chords[0]);
  const minor = /^m(?!aj)/.test(first.suffix);
  return FLAT[first.semi].replace('Db', 'C#').replace('Gb', 'F#') + (minor ? 'm' : '');
}

// ---------- Akkord-Knöpfe zum Einfügen (seit 0.1.37) ----------
// Stufen der Tonart: Dur I ii iii IV V vi; Moll i iv v VI VII III und V (Dur, z. B. E in Am)
const DEGREES = {
  major: [[0, ''], [5, ''], [7, ''], [9, 'm'], [2, 'm'], [4, 'm']],
  minor: [[0, 'm'], [5, 'm'], [7, 'm'], [8, ''], [10, ''], [3, ''], [7, '']],
};
const chordId = (c) => `${c.semi}|${c.suffix}|${c.bassSemi}`;

/**
 * Akkorde zum schnellen Einfügen – immer in der Schreibweise des Rohtexts (nicht transponiert):
 *  song: alle Akkorde des Blatts, häufigste zuerst, je Akkord die meistbenutzte Schreibweise des Nutzers
 *  key:  typische Akkorde der Tonart (key, sonst aus dem Blatt geraten), die im Blatt noch fehlen
 * Englische Namen (so liest der Parser), H statt B nur, wenn das Blatt selbst H schreibt.
 */
export function chordPalette(raw, key = '') {
  const seen = new Map();   // chordId → { n, spell: Map(Schreibweise → Anzahl) }
  const add = (t) => {
    const s = t.trim();
    const b = bracketKind(s);
    const list = b.kind === 'chord' ? [s] : b.kind === 'multi' ? b.parts : (b.kind === 'paren' || b.kind === 'repeat') ? [b.chord] : [];
    for (const x of list) {
      const c = parseChord(x);
      if (!c) continue;
      const id = chordId(c);
      const e = seen.get(id) || { n: 0, spell: new Map() };
      e.n++; e.spell.set(x.trim(), (e.spell.get(x.trim()) || 0) + 1);
      seen.set(id, e);
    }
  };
  for (const r of parseSheet(raw || '')) {
    if (r.type === 'chords') r.tokens.forEach((t) => { if (/\S/.test(t)) add(t.replace(/^\[|\]$/g, '')); });
    if (r.type === 'lyric') r.segs.forEach((x) => { if (x.chord && x.chord.trim()) add(x.chord); });
  }
  const best = (m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const song = [...seen.values()].sort((a, b) => b.n - a.n).map((e) => best(e.spell));
  const usesH = song.some((c) => /^H|\/H/.test(c));
  const k = parseChord(key || guessKey(raw || ''));
  const out = { song, key: [] };
  if (!k) return out;
  const minor = /^m(?!aj)/.test(k.suffix);
  const flats = prefersFlats(formatChord(key || guessKey(raw), 0, 'en'), 0);
  for (const [step, suf] of DEGREES[minor ? 'minor' : 'major']) {
    const semi = (k.semi + step) % 12;
    if (seen.has(`${semi}|${suf}|null`)) continue;
    let name = noteName(semi, flats, 'en') + suf;
    if (usesH) name = name.replace(/^B(?!b)/, 'H');
    if (!out.key.includes(name)) out.key.push(name);
  }
  return out;
}

function isChordLine(s) {
  const toks = s.replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
  if (!toks.length) return false;
  let chords = 0;
  for (const t of toks) {
    // ohne eckige Klammern nur Großbuchstaben als Akkord werten („a“ oder „am“ sind hier eher Text)
    if (/^[A-H]/.test(t) && isChord(t)) { chords++; continue; }
    if (/^(x\s*\d+|\d+\s*x|x|\d+x?)$/i.test(t)) continue;
    if (/^[-~/%*.]+$/.test(t)) continue;   // Füllzeichen wie in „G   F -   D ~ ~“
    if (/^\[[^\]]+\]$/.test(t) && isChord(t.slice(1, -1))) { chords++; continue; }
    return false;
  }
  return chords > 0;
}

/**
 * Wandelt einen Songtext in eine Liste von Zeilen-Objekten um:
 *  { type: 'section'|'medley'|'trigger'|'comment'|'kawai'|'chords'|'lyric'|'empty', ... }
 * Kopfdaten (title, subtitle, key) werden übersprungen – die zeigt die App selbst.
 */
export function parseSheet(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  // Refrain-Balken: beginnt mit {soc} oder einer Überschrift wie „Chorus“/„(Ref)“.
  // Ein per Überschrift begonnener Refrain endet an der nächsten Leerzeile,
  // ein {soc}-Refrain an {eoc} oder spätestens nach zwei Leerzeilen
  // (in echten Dateien fehlt {eoc} manchmal, oder es steht ohne passendes {soc}).
  let chorus = null;          // null | 'soc' | 'head'
  let chorusFilled = false;   // hat der Refrain schon Inhalt?
  let blanks = 0;
  const push = (row) => {
    if (row.type === 'empty') {
      blanks++;
      if (chorus && chorusFilled && (chorus === 'head' || blanks >= 2)) chorus = null;
    } else if (row.type !== 'kawai') {
      blanks = 0;
      if (chorus) { chorusFilled = true; row.chorus = true; }
    }
    out.push(row);
  };
  const section = (text) => {
    const isCh = isChorusName(text);
    chorus = isCh ? 'head' : null;
    chorusFilled = false;
    out.push({ type: 'section', text, chorus: isCh });
  };
  let title = '', artist = '', titleLine = -2, inTab = false;
  // Jede Zeile merkt sich ihre Zeilennummer im Rohtext (src) – damit lässt sich in der
  // Song-Ansicht genau vor einer angetippten Zeile ein Soundwechsel einfügen.
  const srcOf = lines.map((_, k) => k);
  let tagged = 0, prevSrc = 0;
  const tag = () => { for (; tagged < out.length; tagged++) out[tagged].src = prevSrc; };
  for (let i = 0; i < lines.length; i++) {
    tag(); prevSrc = srcOf[i];
    const line = lines[i];
    const s = line.trim();
    const d = directive(s);
    // Soundwechsel: {wechsel: M 24 – Orgel} oder {wechsel: Synth AN} → auffälliger Balken
    if (d && SWITCH_NAMES.includes(d.name)) {
      if (d.value) out.push({ type: 'switch', text: d.value });
      continue;
    }
    // Tabulatur-Block {sot} … {eot}: Zeilen unverändert in Festbreiten-Schrift
    if (inTab) {
      if (d && ['eot', 'end_of_tab'].includes(d.name)) { inTab = false; continue; }
      if (s) out.push({ type: 'tab', text: line.replace(/\t/g, '    ').replace(/\s+$/, '') });
      continue;
    }
    if (d) {
      const n = d.name;
      if (['sot', 'start_of_tab'].includes(n)) { inTab = true; continue; }
      // {inline: [F#] [E] [D]} → Inhalt wie eine normale Zeile behandeln
      if (n === 'inline') { if (d.value) { lines.splice(i + 1, 0, d.value); srcOf.splice(i + 1, 0, srcOf[i]); } continue; }
      if (['title', 't'].includes(n)) { title = d.value; titleLine = i; continue; }
      if (['subtitle', 'st', 'artist'].includes(n)) { artist = artist || d.value; continue; }
      if (['key', 'tempo', 'time', 'capo', 'duration', 'album', 'year'].includes(n)) continue;
      if (['soc', 'start_of_chorus'].includes(n)) {
        out.push({ type: 'section', text: d.value || 'Refrain', chorus: true });
        chorus = 'soc'; chorusFilled = false; blanks = 0;
        continue;
      }
      if (['eoc', 'end_of_chorus', 'end_of_part', 'eov', 'end_of_verse', 'eob', 'end_of_bridge'].includes(n)) { chorus = null; continue; }
      if (['start_of_part', 'sov', 'start_of_verse', 'sob', 'start_of_bridge'].includes(n)) {
        section(d.value || (n.includes('bridge') || n === 'sob' ? 'Bridge' : 'Strophe'));
        continue;
      }
      if (['comment', 'c', 'ci', 'comment_italic', 'cb'].includes(n)) {
        const v = d.value;
        if (/https?:|tabbed by|source:/i.test(v)) continue;
        // Kommentar, der nur Titel (und Interpret) wiederholt, z. B. „Use Somebody - Kings of Leon“
        const nv = normText(v);
        if (nv && title && (nv === normText(title) || nv === normText(title + artist))) continue;
        if (isSection(v)) section(v.replace(/[()]/g, '').trim());
        else push({ type: 'trigger', text: v });
        continue;
      }
      continue; // unbekannte Direktive ignorieren
    }
    if (s.startsWith('#')) continue;
    if (!s) { push({ type: 'empty' }); continue; }
    // Interpret ohne Direktive direkt unter dem Titel (z. B. „Bryan Adams“) überspringen
    if (i === titleLine + 1 && !artist && isArtistLine(s)) { artist = s; continue; }
    if (KAWAI_RE.test(s)) { push({ type: 'kawai', text: s.replace(/^\(|\)$/g, '') }); continue; }
    const md = MEDLEY_RE.exec(s);
    if (md) { chorus = null; push({ type: 'medley', text: md[1] }); continue; }
    // „INTRO | C | C/E | F |“ → Abschnitt + Akkordzeile
    const bar = /^([A-Za-z][A-Za-z\s.\d-]{1,20}?)\s*\|(.*)$/.exec(s);
    if (bar && isSection(bar[1].trim())) {
      section(bar[1].trim());
      const rest = ('|' + bar[2]).replace(/\}\s*$/, '');
      push({ type: 'chords', tokens: rest.split(/(\s+)/).filter((x) => x !== '') });
      continue;
    }
    if (!/\[/.test(s) && s.length <= 40 && isSection(s)) {
      section(sectionTitle(s));
      continue;
    }
    // „... Chorus ...“ = hier den Refrain wiederholen (eigener Hinweis, öffnet keinen Refrain-Block)
    const bare = s.replace(/^[.…\s]+|[.…\s]+$/g, '');
    if (bare !== s && bare && !/\[/.test(s) && isSection(bare)) {
      chorus = null;
      out.push({ type: 'section', text: bare, chorus: isChorusName(bare), repeat: true });
      continue;
    }
    if (/^\(.*\)$/.test(s) && !/\[/.test(s)) {
      // Kurz = Spielhinweis (orange), lang = gesungene/gesprochene Zeile (grau-kursiv)
      const inner = s.slice(1, -1).trim();
      push({ type: isHint(inner) ? 'trigger' : 'vocal', text: inner });
      continue;
    }
    if (!/\[/.test(s) && HINT_RE.test(s)) { push({ type: 'trigger', text: s }); continue; }
    // Ganze Zeile in eckigen Klammern, aber kein Akkord: [Intro], [Chorus 2x], [guitar stops]
    const whole = /^\[([^\]]+)\]$/.exec(s);
    const wk = whole ? bracketKind(whole[1]).kind : '';
    if (wk === 'note' || (wk === 'odd' && isSection(whole[1]))) {
      const t = whole[1].trim();
      if (isSection(t)) section(t);
      else push({ type: isHint(t) ? 'trigger' : 'vocal', text: t });
      continue;
    }
    if (!/\[/.test(s) && isChordLine(s)) {
      // Akkordzeile über einer Textzeile → in Inline-Akkorde umwandeln
      const nxt = lines[i + 1];
      const ns = (nxt || '').trim();
      if (ns && !/\|/.test(s) && !/[[\]{}]/.test(ns) && !isChordLine(ns) && !isSection(ns) && !KAWAI_RE.test(ns) && !/^\(.*\)$/.test(ns) && !MEDLEY_RE.test(ns)) {
        const pos = [];
        const cre = /\S+/g; let cm;
        while ((cm = cre.exec(line)) !== null) pos.push({ col: cm.index, chord: cm[0] });
        const lyr = nxt.replace(/\t/g, '    ');
        const segs = [];
        if (pos[0].col > 0) segs.push({ chord: null, text: lyr.slice(0, pos[0].col) });
        pos.forEach((p, k) => segs.push({ chord: p.chord, text: lyr.slice(p.col, k + 1 < pos.length ? pos[k + 1].col : undefined) }));
        push({ type: 'lyric', segs, span: 2 });   // Akkordzeile + Textzeile = zwei Zeilen im Rohtext
        i++;
        continue;
      }
      push({ type: 'chords', tokens: s.split(/(\s+)/).filter((x) => x !== '') });
      continue;
    }
    // Zeile mit Inline-Akkorden: [C]Text [G]mehr Text
    const segs = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0, m, pending = null;
    while ((m = re.exec(line)) !== null) {
      const before = line.slice(last, m.index);
      if (pending !== null || before) segs.push({ chord: pending, text: before });
      pending = m[1];
      last = re.lastIndex;
    }
    const rest = line.slice(last);
    if (pending !== null || rest) segs.push({ chord: pending, text: rest });
    // Hinweise in Klammern innerhalb der Zeile hervorheben, z. B. „(Lauf)“ oder „(2T)“
    push({ type: 'lyric', segs });
  }
  tag();
  // Leerzeilen zwischen zwei Tabulatur-Zeilen entfernen (manche Vorlagen setzen jede Saite in einen eigenen Block)
  const noTabGaps = out.filter((l, i, a) => !(l.type === 'empty' && a[i - 1] && a[i - 1].type === 'tab'
    && (a.slice(i + 1).find((x) => x.type !== 'empty') || {}).type === 'tab'));
  // Mehrfache Leerzeilen zusammenfassen
  return noTabGaps.filter((l, i, a) => !(l.type === 'empty' && (i === 0 || a[i - 1].type === 'empty')));
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function oneChordHtml(raw, opt) {
  const c = parseChord(raw);
  const txt = formatChord(raw, opt.steps, opt.notation, opt.flats);
  return `<span class="ch${c.review ? ' review' : ''}"${c.review ? ' title="Eigenes Kürzel – gemeinsam prüfen"' : ''}>${esc(txt)}</span>`;
}

function chordHtml(raw, opt) {
  const b = bracketKind(raw);
  switch (b.kind) {
    case 'chord': return oneChordHtml(raw, opt);
    case 'paren': return `<span class="bar">(</span>${oneChordHtml(b.chord, opt)}<span class="bar">)</span>`;
    case 'repeat': return `${oneChordHtml(b.chord, opt)}<span class="bar"> (${esc(b.times)})</span>`;
    case 'multi': return b.parts.map((p) => oneChordHtml(p, opt)).join('<span class="bar">-</span>');
    case 'filler': return `<span class="bar">${esc(raw)}</span>`;
    case 'note': return isHint(raw) ? `<span class="trig-in">${esc(raw)}</span>` : `<span class="vocal">${esc(raw)}</span>`;
    default: return `<span class="ch odd" title="Kein bekannter Akkord – bitte prüfen">${esc(raw)}</span>`;
  }
}

// Ein Wort samt umgebenden Leerzeichen; Klammer-Hinweise wie „(bis Gesang einsetzt)“ bleiben zusammen
const WORD_RE = /\s*(?:\([^)]{0,40}\)|[^\s(]|\()+\s*/g;

function textHtml(t) {
  // (Hinweise) in Lyrik-Zeilen als Trigger markieren, lange Klammern grau-kursiv
  return esc(t).replace(/\(([^)]{1,40})\)/g, (all, inner) =>
    isHint(inner) ? `<span class="trig-in">${inner}</span>` : `<span class="vocal">${all}</span>`);
}

// ---------- Wiederholungen ausschreiben (seit 0.1.61) ----------
// Am 05.12.2026 mit dem Nutzer entschieden: automatisch, nur in der Anzeige (Rohtext bleibt).
// In den echten Dateien steht an rund jeder zehnten Stelle nur „… Chorus …“ oder eine leere Überschrift („Ref:“).
// Dort wird der Inhalt des letzten gleichartigen Abschnitts noch einmal gezeigt – blass und ohne data-src,
// damit „Im Blatt ändern“ nie eine Kopie trifft. Strophen werden nie kopiert (jede Strophe hat eigenen Text).
const NEVER_COPY = /^(verse|vers|strophe|str|v)$/;
const COPY_KINDS = /^(chorus|refrain|ref|prechorus|bridge|intro|outro|solo|instrumental|interlude|zwischenspiel|coda|ende)$/;
/** Art eines Abschnitts für den Vergleich: Wort ohne Nummern, „2x“, Satzzeichen. „Outro=Intro“ → intro. */
function repeatKey(text, isCh) {
  const t = String(text).split('=').pop();
  if (isCh) return 'chorus';
  const w = t.toLowerCase().replace(/\d+\s*x\b|\bx\s*\d+|\(.*?\)/g, ' ').replace(/[^a-zäöü\s-]/g, ' ').replace(/[\s-]+/g, '').replace(/\d+/g, '');
  return w;
}
export function expandRepeats(rows) {
  const out = [];
  const last = {};   // Art → Zeilen des letzten Abschnitts dieser Art mit Inhalt
  const isBreak = (r) => r.type === 'section' || r.type === 'medley';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    out.push(r);
    if (r.type !== 'section') continue;
    const key = repeatKey(r.text, r.chorus || /=\s*(chorus|refrain|ref)\b/i.test(r.text));
    // Inhalt dieses Abschnitts: Refrain = Zeilen mit Refrain-Markierung, sonst bis zur ersten Leerzeile nach Inhalt
    const body = [];
    for (let j = i + 1; j < rows.length && !isBreak(rows[j]); j++) {
      const x = rows[j];
      if (x.type === 'empty') { if (body.length && !r.chorus) break; continue; }
      if (r.chorus && !x.chorus && body.length) break;
      if (x.type === 'switch' || x.type === 'kawai') continue;
      body.push(x);
    }
    const empty = !body.length;
    if (!empty && !r.repeat) { last[key] = body; continue; }
    // Doppelte Überschrift („Chorus – part 1:“ direkt über „{soc} Refrain“): keine Wiederholung, der Inhalt folgt gleich
    if (!r.repeat) {
      const nx = rows.slice(i + 1).find((x) => x.type !== 'empty');
      if (nx && nx.type === 'section' && repeatKey(nx.text, nx.chorus) === key) continue;
    }
    // Wiederholung: „… Chorus …“ oder leere Überschrift – nur bei passenden Arten und wenn es eine Vorlage gibt
    if (NEVER_COPY.test(key) || !(COPY_KINDS.test(key) || key === 'chorus') || !last[key]) continue;
    r.expanded = true;
    for (const x of last[key]) out.push({ ...x, src: undefined, span: undefined, copy: true });
  }
  return out;
}

/** Rendert einen Songtext als HTML für die Bühnenansicht. expand = Wiederholungen ausschreiben (nicht im Ändern-Modus). */
export function renderSheet(raw, { steps = 0, notation = 'de', key = '', secExtra = null, markExtra = null, expand = true, edit = false } = {}) {
  // edit (seit 0.1.86, Blatt-Ansicht beim Ändern): Akkorde tragen data-c (wievielter der Zeile), Wörter data-p
  // (Stelle im Songtext ohne Klammern) – Adressen für js/chordtap.js
  const tapC = (h, k) => (edit ? `<span data-c="${k}">${h}</span>` : h);
  const opt = { steps, notation, flats: prefersFlats(key, steps) };
  const rows = expand ? expandRepeats(parseSheet(raw)) : parseSheet(raw);
  // Leerzeilen am Blattende nicht zeigen – das Lied endet mit der letzten echten Zeile (seit 0.1.42; Rohtext bleibt)
  while (rows.length && rows[rows.length - 1].type === 'empty') rows.pop();
  const html = [];
  let markNo = 0;  // Zähler der Marken (Abschnitte + Medley-Trenner) – markExtra(i) hängt „Mein Sound“ an (siehe markerNames)
  let secNo = 0;   // Zähler der Abschnitte – secExtra(i) hängt z. B. die Ablauf-Schilder an (siehe sectionNames)
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const ch = r.chorus ? ' chorus' : '';
    const before = html.length;
    switch (r.type) {
      case 'switch': {
        // Programmplatz am Anfang („M 24 …“) groß hervorheben, Rest als Text
        const m = SLOT_RE.exec(r.text);
        const rest = m ? r.text.slice(m[0].length).replace(/^[\s,;:·–-]+/, '') : r.text;
        html.push(`<div class="ln switch"><span class="sw-ico">${I.swap}</span><span class="sw-lbl">Wechsel</span>${m ? `<span class="sw-slot">${m[1]} ${m[2]}</span>` : ''}${rest ? `<span class="sw-txt">${esc(rest)}</span>` : ''}</div>`);
        break;
      }
      case 'tab': {
        // aufeinanderfolgende Tab-Zeilen in einen Block; zu breite Tabs nur im Block seitlich verschiebbar
        const block = [];
        while (i < rows.length && rows[i].type === 'tab') block.push(esc(rows[i++].text));
        i--;
        r.span = rows[i].src - r.src + 1;
        html.push(`<pre class="ln tab">${block.join('\n')}</pre>`);
        break;
      }
      case 'empty': html.push('<div class="ln empty"></div>'); break;
      case 'section': {
        const extra = (markExtra ? markExtra(markNo) || '' : '') + (secExtra ? secExtra(secNo) || '' : '');
        secNo++; markNo++;
        html.push(`<div class="ln sec${r.chorus ? ' sec-chorus' : ''}">${r.repeat || r.expanded ? I.repeat + ' ' : ''}${esc(r.text)}${r.expanded ? '<span class="rep-note">Wiederholung</span>' : ''}${extra}</div>`);
        break;
      }
      case 'medley': {
        const extra = markExtra ? markExtra(markNo) || '' : '';
        markNo++;
        html.push(`<div class="ln medley">${esc(r.text)}${extra}</div>`);
        break;
      }
      case 'trigger': html.push(`<div class="ln trig${ch}"><span>${esc(r.text)}</span></div>`); break;
      case 'vocal': html.push(`<div class="ln vocal${ch}">(${esc(r.text)})</div>`); break;
      case 'kawai': html.push(`<div class="ln kawai">Kawai: ${esc(r.text)}</div>`); break;
      case 'chords': {
        let tk = -1;
        html.push(`<div class="ln chords${ch}">` + r.tokens.map((t) => {
          if (/^\s+$/.test(t)) return ' ';
          tk++;
          if (/^\[.+\]$/.test(t)) return tapC(chordHtml(t.slice(1, -1), opt), tk);
          return isChord(t) ? tapC(chordHtml(t, opt), tk) : `<span class="bar">${esc(t)}</span>`;
        }).join('') + '</div>');
        break;
      }
      case 'lyric': {
        const hasChord = r.segs.some((s) => s.chord !== null);
        if (!hasChord) {
          const t = r.segs.map((s) => s.text).join('');
          let h = esc(t);
          if (edit) { let p = 0; h = t.split(/(\s+)/).map((w) => { const x = /\S/.test(w) ? `<span data-p="${p}">${esc(w)}</span>` : esc(w); p += w.length; return x; }).join(''); }
          html.push(`<div class="ln lyr${ch}">${h || '&nbsp;'}</div>`);
          break;
        }
        // Nur Akkorde, kein Text ([Am][F][C][G]): wie eine Akkordzeile zeigen – ohne leere Textzeile darunter
        if (r.segs.every((s) => !s.text.trim())) {
          const cs = r.segs.filter((s) => s.chord !== null).map((s, k) => (s.chord.trim() ? tapC(chordHtml(s.chord.trim(), opt), k) : '')).filter(Boolean);
          if (cs.length) { html.push(`<div class="ln chords${ch}">${cs.join(' ')}</div>`); break; }
        }
        // Jedes Wort wird ein eigener Baustein, damit lange Zeilen auf dem iPad umbrechen
        // statt rechts aus dem Bild zu laufen. Der Akkord sitzt über dem ersten Wort seines Abschnitts.
        // Steht ein Akkord mitten im Wort („trou[D5]ble“), bleiben beide Teile zusammen (.glue).
        const units = [];
        let ck = -1, off = 0;
        for (const s of r.segs) {
          if (s.chord !== null) ck++;
          const c = s.chord === null ? '' : (s.chord.trim() ? tapC(chordHtml(s.chord.trim(), opt), ck) : '');
          (s.text.match(WORD_RE) || [s.text]).forEach((w, k) => { units.push({ c: k === 0 ? c : '', t: w, p: off + w.search(/\S|$/) }); off += w.length; });
        }
        // .e = Akkord ohne eigenes Wort (z. B. mehrere Akkorde am Zeilenende): etwas mehr Abstand zum nächsten
        const seg = (u) => `<span class="seg${u.t.trim() ? '' : ' e'}"${edit ? ` data-p="${u.p}"` : ''}><span class="sc">${u.c || '&nbsp;'}</span><span class="st">${u.t ? textHtml(u.t) : '&nbsp;'}</span></span>`;
        const out = [];
        let group = [];
        const flush = () => {
          if (group.length > 1) out.push(`<span class="glue">${group.map(seg).join('')}</span>`);
          else if (group.length) out.push(seg(group[0]));
          group = [];
        };
        units.forEach((u, k) => {
          const prev = units[k - 1];
          const glued = prev && ((/\S$/.test(prev.t) && /^\S/.test(u.t)) || u.t === '');
          if (!glued) flush();
          group.push(u);
        });
        flush();
        html.push(`<div class="ln pair${ch}">${out.join('')}</div>`);
        break;
      }
    }
    // Ausgeschriebene Wiederholung: blass, ohne data-src (nicht antippbar zum Ändern)
    if (r.copy) for (let k = before; k < html.length; k++) html[k] = html[k].replace(/^<(div|pre) class="ln /, '<$1 class="ln copy ');
    if (html.length > before && r.src !== undefined) html[before] = html[before].replace(/^<(div|pre) /, `<$1 data-src="${r.src}" data-n="${r.span || 1}" `);
  }
  shadeChorus(html);
  return html.join('');
}

/** Refrain hinterlegen (seit 0.1.83): Überschrift und Zeilen eines Refrains bilden eine Fläche.
 *  .cb = gehört dazu, .cb1/.cbz = erste/letzte Zeile (Ecken). Leerzeilen mitten im Refrain gehören dazu, am Ende nicht;
 *  ein Soundwechsel unterbricht die Fläche nur. Nur Klassen, kein eigenes Element darum – die Zeilen bleiben direkte Kinder des Blatts. */
function shadeChorus(html) {
  const cls = (h) => (/^<\w+ [^>]*?class="([^"]*)"/.exec(h) || ['', ''])[1].split(' ');
  const add = (k, c) => { html[k] = html[k].replace('class="ln', `class="ln ${c}`); };
  const kinds = html.map((h) => { const c = cls(h); return c.includes('sec-chorus') ? 'head' : c.includes('chorus') ? 'in' : c.includes('sec') || c.includes('medley') ? 'stop' : c.includes('empty') || c.includes('switch') ? 'soft' : 'out'; });
  for (let i = 0; i < html.length; i++) {
    if (kinds[i] !== 'head' && kinds[i] !== 'in') continue;
    let end = i;
    for (let k = i + 1; k < html.length && (kinds[k] === 'in' || kinds[k] === 'soft'); k++) if (kinds[k] === 'in') end = k;
    for (let k = i; k <= end; k++) if (!cls(html[k]).includes('switch')) add(k, 'cb');   // Soundwechsel behält seine eigene Farbe
    add(i, 'cb1'); add(end, 'cbz');
    i = end;
  }
}

/** Abschnittsnamen eines Blatts in Reihenfolge – dieselbe Zählung wie secExtra in renderSheet. */
export function sectionNames(raw) {
  return parseSheet(raw).filter((r) => r.type === 'section').map((r) => r.text);
}
/** Abschnitte und Medley-Trenner in der Reihenfolge von markExtra(i). */
export function markerNames(raw) {
  return parseSheet(raw).filter((r) => r.type === 'section' || r.type === 'medley').map((r) => ({ text: r.text, medley: r.type === 'medley' }));
}

/** Zählt Dinge, die beim Import auffallen (für die Vorschau). */
export function analyze(raw) {
  const rows = parseSheet(raw);
  // Überschriften in Klammern („[Post-Chorus]“, z. B. aus Tabs & Chords) sind keine Akkorde (seit 0.1.69)
  const body = raw.split(/\r?\n/).filter((l) => !isSectionLine(l)).join('\n');
  const chords = [...body.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim());
  const review = [...new Set(chords.filter((c) => {
    const k = bracketKind(c).kind;
    return k === 'odd' || (k === 'chord' && parseChord(c).review);
  }))];
  return {
    sections: rows.filter((r) => r.type === 'section').length,
    triggers: rows.filter((r) => r.type === 'trigger').length,
    review,
    usesH: /\[H/.test(raw) || /(^|\s)H(m|7|\s|$)/m.test(raw),
    // nur Titel, kein Inhalt – z. B. „Pause 😃“ oder „Zugabe“ in einer Setliste
    empty: rows.every((r) => r.type === 'empty'),
  };
}

// ---------- Zeilen ordnen ----------
// Bringt den Rohtext in eine Form, die man beim Spielen gut erfasst – ohne Inhalt zu ändern:
//  1. vor jeder Abschnitts-Überschrift (Strophe, Refrain, Medley-Teil …) eine Leerzeile,
//  2. reine Akkordzeilen, in denen sich die Folge wiederholt: eine Runde pro Zeile
//     (mindestens 4 Akkorde bzw. Takte pro Zeile; ohne Wiederholung nur an großen Lücken),
//  3. sehr lange Textzeilen an einem Satzzeichen nahe der Mitte teilen.
// Das Ergebnis wird immer als neue Fassung gespeichert – das Original bleibt unberührt.

const TIDY_MIN = 4;        // so viele Akkorde/Takte stehen mindestens in einer Zeile
const TIDY_LONG = 56;      // ab so vielen sichtbaren Zeichen wird eine Textzeile geteilt
const TIDY_GAP = 6;        // so viele Leerzeichen gelten als bewusste Lücke in einer Akkordzeile
const END_DIRS = ['eoc', 'end_of_chorus', 'eov', 'end_of_verse', 'eob', 'end_of_bridge', 'end_of_part', 'eot', 'end_of_tab'];

/** Bausteine einer reinen Akkordzeile mit Position – oder null, wenn noch etwas anderes darin steht. */
function chordUnits(line) {
  const toks = [];
  const re = /\[([^\]]*)\]|[|:]+|[^\s[|]+/g;
  let m, brackets = 0, plain = 0;
  while ((m = re.exec(line)) !== null) {
    const t = m[0], start = m.index, end = re.lastIndex;
    if (m[1] !== undefined) {
      const k = bracketKind(m[1]).kind;
      if (!['chord', 'paren', 'multi', 'repeat'].includes(k)) return null;
      brackets++; toks.push({ bar: false, key: m[1].trim(), start, end });
    } else if (/^[|:]+$/.test(t)) {
      if (!t.includes('|')) return null;
      toks.push({ bar: true, start, end });
    } else {
      if (!isChord(t)) return null;
      plain++; toks.push({ bar: false, key: t, start, end });
    }
  }
  if (brackets && plain) return null;     // gemischt – lieber nicht anfassen
  const chords = toks.filter((t) => !t.bar);
  if (!chords.length) return null;
  if (!toks.some((t) => t.bar)) return { bars: false, units: chords };
  // Mit Taktstrichen: ein Takt = alles zwischen zwei Strichen, die Striche gehören zum Takt dazu
  const units = [];
  let cur = null, lastBar = null;
  for (const t of toks) {
    if (t.bar) {
      if (cur) { cur.end = t.end; units.push(cur); cur = null; }
      lastBar = t;
    } else {
      if (!cur) cur = { keys: [], start: lastBar ? lastBar.start : t.start, end: t.end };
      cur.keys.push(t.key); cur.end = t.end;
    }
  }
  if (cur) units.push(cur);
  return { bars: true, units: units.map((u) => ({ key: u.keys.join(' '), start: u.start, end: u.end })) };
}

/** Kleinste Länge einer Runde, die sich mindestens zweimal wiederholt (letzte Runde darf unvollständig sein). */
function chordPeriod(keys) {
  for (let p = 1; p * 2 <= keys.length; p++) {
    if (keys.every((k, i) => k === keys[i % p])) return p;
  }
  return 0;
}

/** Teilt eine reine Akkordzeile; gibt die neuen Zeilen zurück oder null. */
function splitChordLine(line) {
  const cu = chordUnits(line);
  if (!cu) return null;
  const u = cu.units;
  const n = u.length;
  const cut = (groups) => groups.map((g) => line.slice(u[g[0]].start, u[g[1]].end).trim());
  const p = chordPeriod(u.map((x) => x.key));
  if (p) {
    const per = p * Math.ceil(TIDY_MIN / p);
    const lines = Math.floor(n / per);
    if (lines < 2) return null;
    const groups = [];
    for (let k = 0; k < lines; k++) groups.push([k * per, k === lines - 1 ? n - 1 : (k + 1) * per - 1]);
    return cut(groups);
  }
  // Ohne Wiederholung nur an deutlich großen Lücken teilen (die hat der Schreiber bewusst gesetzt)
  if (cu.bars || n < 6) return null;
  const gaps = u.slice(1).map((x, i) => x.start - u[i].end);
  const small = Math.max(0, ...gaps.filter((g) => g < TIDY_GAP));
  const at = gaps.map((g, i) => (g >= TIDY_GAP && g >= 2 * small ? i : -1)).filter((i) => i >= 0);
  if (!at.length) return null;
  const groups = [];
  let from = 0;
  for (const i of at) { groups.push([from, i]); from = i + 1; }
  groups.push([from, n - 1]);
  if (groups.some((g) => g[1] - g[0] < 1)) return null;   // mindestens zwei Akkorde pro Zeile
  return cut(groups);
}

const visible = (s) => s.replace(/\[[^\]]*\]/g, '');
// Ein Teilstück muss eine normale Zeile bleiben – z. B. nicht plötzlich als Überschrift („Guitar solo, …“) gelten
const staysLyric = (s) => { const r = parseSheet(s); return r.length === 1 && (r[0].type === 'lyric' || r[0].type === 'chords') && !r[0].span; };

/** Teilt eine lange Textzeile mit Inline-Akkorden an einem Satzzeichen nahe der Mitte (auch mehrfach). */
function splitLyricLine(line) {
  const total = visible(line).trim().length;
  if (total < TIDY_LONG) return null;
  const first = (/\[([^\]]+)\]/.exec(line) || [])[1];
  let best = null, depthB = 0, depthP = 0;
  for (let j = 0; j < line.length; j++) {
    const ch = line[j];
    if (ch === '[') { depthB++; continue; }
    if (ch === ']') { depthB = Math.max(0, depthB - 1); continue; }
    if (depthB) continue;
    if (ch === '(') depthP++;
    if (ch === ')') depthP = Math.max(0, depthP - 1);
    if (depthP || !/[,;.!?]/.test(ch) || !/\s/.test(line[j + 1] || '') || line[j - 1] === '.') continue;
    const left = line.slice(0, j + 1).trimEnd();
    const right = line.slice(j + 1).trim();
    const vl = visible(left).trim().length, vr = visible(right).trim().length;
    if (vl < 15 || vr < 15 || !staysLyric(left) || !staysLyric(right)) continue;
    const frac = vl / total;
    if (frac < 0.3 || frac > 0.7) continue;
    // Beginnt danach die Akkordfolge von vorn, ist das die natürliche Stelle
    const restart = first && (/^\[([^\]]+)\]/.exec(right) || [])[1] === first;
    const score = Math.abs(frac - 0.5) - (restart ? 0.15 : 0);
    if (!best || score < best.score) best = { score, left, right };
  }
  if (!best) return null;
  return [best.left, best.right].flatMap((x) => splitLyricLine(x) || [x]);
}

/**
 * Ordnet die Zeilen eines Blatts. Ergebnis: { text, blanks, splits, marks }
 * – marks = Zeilennummern im neuen Text, die sich geändert haben (für die Vorschau).
 */
export function tidyLines(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const rows = parseSheet(raw);
  const bySrc = new Map();
  for (const r of rows) {
    if (r.src === undefined) continue;
    if (!bySrc.has(r.src)) bySrc.set(r.src, []);
    bySrc.get(r.src).push(r);
    if (r.span === 2) bySrc.set(r.src + 1, [{ type: 'span' }]);
  }
  const types = (k) => (bySrc.get(k) || []).map((r) => r.type);
  const isHead = (k) => types(k).some((t) => t === 'section' || t === 'medley');
  const isSwitch = (k) => types(k).includes('switch');
  const endDir = (k) => { const d = directive(lines[k].trim()); return !!d && END_DIRS.includes(d.name); };
  // Vor welchen Zeilen kommt eine Leerzeile? (Soundwechsel direkt vor der Überschrift wandern mit)
  const blankBefore = new Set();
  for (let i = 0; i < lines.length; i++) {
    if (!isHead(i)) continue;
    let j = i;
    while (j > 0 && isSwitch(j - 1)) j--;
    const k = j - 1;
    if (k < 0 || !lines[k].trim() || isHead(k)) continue;
    if (endDir(k) || types(k).some((t) => !['section', 'medley', 'empty'].includes(t))) blankBefore.add(j);
  }
  const out = [], marks = [];
  let blanks = 0, splits = 0;
  lines.forEach((line, i) => {
    if (blankBefore.has(i)) { marks.push(out.length); out.push(''); blanks++; }
    const rs = bySrc.get(i) || [];
    let parts = null;
    if (rs.length && rs.every((r) => (r.type === 'lyric' || r.type === 'chords') && !r.span) && !/[{}]/.test(line)) {
      parts = splitChordLine(line);
      if (parts && !parts.every(staysLyric)) parts = null;
      if (!parts && !/\|/.test(line) && visible(line).trim()) parts = splitLyricLine(line);
    }
    if (parts && parts.length > 1) {
      splits++;
      for (const p of parts) { marks.push(out.length); out.push(p); }
    } else out.push(line);
  });
  return { text: out.join('\n'), blanks, splits, marks };
}
