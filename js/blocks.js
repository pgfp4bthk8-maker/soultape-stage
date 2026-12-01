// Blöcke in der Setliste (seit 0.1.50): Die Band denkt in Blöcken – ruhig, Party, Mitsingen, Block einer Stimme.
// Listeneintrag { type: 'block', name, kind, who }. Ein Block reicht bis zum nächsten Block oder zur nächsten Pause.
// Innerhalb eines Blocks sollen wenige Wechsel sein (Gesang, Besetzung); zwischen Blöcken sind Wechsel eingeplant.
// Ältere App-Versionen kennen den Eintrag nicht und überspringen ihn (Liste, Pakete, Bühne).

import { cleanMood, MOODS } from './cast.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Charakter eines Blocks. '' = frei (nur Wechsel zählen). */
export const BLOCK_KINDS = { '': 'frei', ruhig: 'ruhig', party: 'Party', mitsingen: 'Mitsingen', stimme: 'ein Lead-Gesang' };
// Name eines Blocks ohne eigenen Namen (seit 0.1.52 – vorher z. B. „ruhig-Block“, „eine Stimme-Block“)
const KIND_BLOCK = { ruhig: 'Ruhiger Block', party: 'Party-Block', mitsingen: 'Mitsing-Block', stimme: 'Lead-Block' };
export const cleanKind = (k) => (Object.prototype.hasOwnProperty.call(BLOCK_KINDS, k) ? k : '');
/** Vorgabe für den Namen, wenn keiner eingetragen ist. */
export const blockName = (b) => (b.name || '').trim() || (b.kind === 'stimme' && b.who ? `Block ${b.who}` : (KIND_BLOCK[b.kind] || 'Block'));

/** Bereinigter Listeneintrag (für Pakete). */
export const cleanBlock = (it) => ({ type: 'block', name: String(it.name || '').trim(), kind: cleanKind(it.kind), who: String(it.who || '').trim() });

// Namen aus „A & B“, „A, B“, „A + B“, „A und B“, „A/B“
const people = (t) => String(t || '').split(/\s*(?:&|,|\+|\/|\bund\b|\band\b)\s*/i).map((x) => x.trim().toLowerCase()).filter(Boolean);
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
/** Gesang eines Songs: Lead und Chor als Namenslisten. null = nichts eingetragen. */
export function voices(s) {
  const lead = people(s.lead), choir = people(s.choir);
  return lead.length || choir.length ? { lead, choir } : null;
}

/**
 * Zerlegt eine Liste in Blöcke.
 * items: Listeneinträge, songOf(it) → Song oder null.
 * → [{ at: Platz des Block-Eintrags, block, songs: [{ pos, song }] }]
 */
export function blocksOf(items, songOf) {
  const out = [];
  let cur = null;
  items.forEach((it, i) => {
    if (it.type === 'block') { cur = { at: i, block: it, songs: [] }; out.push(cur); return; }
    if (it.type === 'break') { cur = null; return; }
    const s = songOf(it);
    if (cur && s) cur.songs.push({ pos: i, song: s });
  });
  return out;
}

const hasTag = (s, t) => (s.tags || []).some((x) => x.toLowerCase() === t.toLowerCase());

/**
 * Wertet einen Block aus. cast: Ergebnis von castPlan (Platz → { changes }).
 * → { sec, noDur, voc: Anzahl Gesangswechsel, vocAt: Set(Platz), castN: Anzahl Besetzungswechsel, notes: [Text] }
 * Gezählt wird nur innerhalb des Blocks: Der Wechsel zum ersten Song gehört zur Blockgrenze.
 * Songs ohne Gesangsangabe zählen nicht (verglichen wird mit dem letzten bekannten Song).
 */
export function blockCheck(b, cast) {
  const notes = [], vocAt = new Set();
  let voc = 0, castN = 0, last = null;
  b.songs.forEach(({ pos, song }, k) => {
    const v = voices(song);
    if (v && last && (!sameSet(v.lead, last.lead) || !sameSet(v.choir, last.choir))) { voc++; vocAt.add(pos); }
    if (v) last = v;
    const c = cast && cast.get(pos);
    if (k > 0 && c && c.changes.length) castN++;
    const mood = cleanMood(song.mood), t = `„${song.title}“`;
    const kind = b.block.kind;
    if (kind === 'ruhig' && mood >= 4) notes.push(`${t} ist ${MOODS[mood]}`);
    if (kind === 'party' && mood && mood <= 2) notes.push(`${t} ist ${MOODS[mood]}`);
    if (kind === 'mitsingen' && !hasTag(song, 'Mitsingen')) notes.push(`${t} hat kein Schlagwort „Mitsingen“`);
    if (kind === 'stimme' && b.block.who) {
      const who = b.block.who.trim().toLowerCase();
      if (!v) notes.push(`${t}: Lead-Gesang fehlt`);
      else if (!v.lead.includes(who)) notes.push(`${t} singt ${song.lead ? song.lead : 'jemand anderes'}`);
    }
  });
  return {
    sec: b.songs.reduce((n, x) => n + (x.song.durationSec || 0), 0), noDur: b.songs.filter((x) => !x.song.durationSec).length,
    guess: b.songs.filter((x) => x.song.durationSec && x.song.durGuess).length,
    voc, vocAt, castN, notes,
  };
}

/** Zeile „Wechsel im Block“: ruhig grau bei 0, sonst hervorgehoben. */
export function changesHtml(r) {
  const part = (n, one, many) => `<span class="${n ? 'bwarn' : 'bok'}">${n} ${n === 1 ? one : many}</span>`;
  return `<span class="bchg">Wechsel im Block: ${part(r.voc, 'Gesang', 'Gesang')} · ${part(r.castN, 'Besetzung', 'Besetzung')}</span>`;
}
export const notesHtml = (notes) => (notes.length ? `<ul class="bnotes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '');
