// Akkord-Knöpfe zum Einfügen (seit 0.1.37): Cursor ins Textfeld setzen, Knopf tippen → „[Am]“ steht an der Stelle.
// Oben die Akkorde aus dem Blatt (häufigste zuerst), darunter blasser die fehlenden Akkorde der Tonart.
// Die Knöpfe nehmen dem Textfeld nie den Fokus weg (pointerdown → preventDefault): Tastatur und Cursor bleiben.
import { chordPalette, isSectionLine } from './chordpro.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Abschnitts-Knöpfe (seit 0.1.47, Wunsch des Nutzers: einheitliche Namen statt Wildwuchs; am 30.11.2026 englisch
// gewählt). Jeder Name muss vom Parser als Überschrift erkannt werden (SECTION_WORDS in chordpro.js, KINDS in flow.js).
export const SECTION_BUTTONS = ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Bridge', 'Solo', 'Interlude', 'Outro'];

export function chordPadHtml(pal) {
  const chip = (c, cls) => `<button type="button" class="cpchip${cls}" data-ins="${esc(c)}">${esc(c)}</button>`;
  const secs = `<div class="cprow cpsec" title="Abschnitt: füllt eine leere Zeile, ersetzt eine Überschrift oder kommt als neue Zeile über die Zeile mit dem Cursor">${
    SECTION_BUTTONS.map((n) => `<button type="button" class="cpchip sec" data-sec="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
  if (!pal.song.length && !pal.key.length) return secs + '<div class="cprow"><span class="small muted">Noch keine Akkorde im Blatt und keine Tonart eingetragen.</span></div>';
  return secs + (pal.song.length ? `<div class="cprow">${pal.song.map((c) => chip(c, '')).join('')}</div>` : '')
    + (pal.key.length ? `<div class="cprow cpkey" title="Passend zur Tonart, im Blatt noch nicht verwendet">${pal.key.map((c) => chip(c, ' key')).join('')}</div>` : '');
}

/**
 * Setzt die Überschrift „Name:“ an der Cursorzeile: Eine leere Zeile wird gefüllt, eine vorhandene Überschrift
 * ersetzt (so wird aus „Refrain:“ mit einem Tipp „Chorus:“), sonst kommt sie als neue Zeile darüber – mit einer
 * Leerzeile davor, wie beim „Zeilen ordnen“. Der Cursor steht danach vor dem Doppelpunkt, damit man gleich eine
 * Nummer anhängen kann („Verse 2:“).
 */
// Auch eigene Überschriften, die der Parser nicht kennt („Vorspiel:“, „Nachspiel:“, „Zwischenteil:“), werden
// ersetzt: kurz (bis 3 Wörter), Doppelpunkt am Ende, keine Akkorde
const looksLikeHead = (line) => /^[^[\]{}:]{1,30}:$/.test(line.trim()) && line.trim().split(/\s+/).length <= 3;

export function insertSection(ta, name) {
  const v = ta.value, p = ta.selectionStart ?? v.length;
  const ls = lineStart(v, p);
  let le = v.indexOf('\n', ls); if (le === -1) le = v.length;
  const line = v.slice(ls, le);
  const head = `${name}:`;
  let text = head, a = ls, b = le, caret = ls + name.length;
  if (line.trim() && !isSectionLine(line) && !looksLikeHead(line)) {
    const prev = ls > 0 ? v.slice(lineStart(v, ls - 1), ls - 1) : '';
    const gap = ls > 0 && prev.trim() ? '\n' : '';
    text = `${gap}${head}\n`; b = ls; caret = ls + gap.length + name.length;
  }
  ta.setRangeText(text, a, b, 'end');
  ta.setSelectionRange(caret, caret);
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Fügt „[Akkord]“ an der Cursorstelle ein (ersetzt eine Markierung) und meldet die Änderung wie eine Eingabe.
 * Steht der Cursor in einem vorhandenen Akkord („[A|m]“), wird dieser ersetzt – so korrigiert ein Tipp einen
 * falschen Akkord, und es entsteht nie „[Am[Dm]]“.
 */
export function insertChord(ta, chord) {
  const v = ta.value;
  let a = ta.selectionStart ?? v.length, b = ta.selectionEnd ?? a;
  if (a === b) {
    const open = v.lastIndexOf('[', a - 1), shut = v.lastIndexOf(']', a - 1);
    const end = v.indexOf(']', a), next = v.indexOf('[', a);
    if (open > shut && end !== -1 && (next === -1 || end < next)) { a = open; b = end + 1; }
  }
  ta.setRangeText(`[${chord}]`, a, b, 'end');
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Knöpfe in box zeichnen und an das Textfeld ta binden. text()/key() liefern den aktuellen Stand fürs Neuberechnen. */
export function mountChordPad(box, ta, { text, key }) {
  const draw = () => { box.innerHTML = chordPadHtml(chordPalette(text(), key())); };
  draw();
  box.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-ins],[data-sec]')) e.preventDefault(); });
  box.addEventListener('mousedown', (e) => { if (e.target.closest('[data-ins],[data-sec]')) e.preventDefault(); });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ins],[data-sec]');
    if (!b) return;
    if (b.dataset.sec) insertSection(ta, b.dataset.sec);
    else insertChord(ta, b.dataset.ins);
    ta.focus();
  });
  return { redraw: draw };
}

/**
 * Für große Textfelder (Bearbeiten): Die Knopfreihe steht fest über der Tastatur, solange das Feld den Fokus hat.
 * iPad/iPhone schieben die Tastatur über die Seite – visualViewport sagt, wo der sichtbare Teil endet.
 */
// ---------- Steuerkreuz für den Cursor (seit 0.1.38) ----------
// ◀ ▶ schieben den Cursor um einen Buchstaben (gedrückt halten = weiterlaufen), ▲ ▼ eine Zeile im Feld;
// am oberen/unteren Rand des Felds rufen ▲ ▼ up()/down() auf (Ausschnitt im selben Feld weiterschieben).
// Mit dem Finger trifft man auf dem iPad selten genau die Stelle zwischen zwei Buchstaben.
export const cursorPadHtml = () => `<div class="cursorpad">
  <button type="button" class="cp-up" data-mv="up" title="Cursor eine Zeile hoch (am Rand: Ausschnitt weiterschieben)">▲</button>
  <button type="button" class="cp-left" data-mv="left" title="Cursor nach links">◀</button>
  <button type="button" class="cp-down" data-mv="down" title="Cursor eine Zeile runter (am Rand: Ausschnitt weiterschieben)">▼</button>
  <button type="button" class="cp-right" data-mv="right" title="Cursor nach rechts">▶</button></div>`;

/** Cursor um d Zeichen verschieben; eine Markierung klappt zuerst an ihrem Rand zusammen. */
export function moveCaret(ta, d) {
  const a = ta.selectionStart ?? 0, b = ta.selectionEnd ?? a;
  const p = a !== b ? (d < 0 ? a : b) : Math.max(0, Math.min(ta.value.length, a + d));
  ta.setSelectionRange(p, p);
}

/**
 * Anfang der Zeile, in der Position p liegt. Nicht einfach lastIndexOf('\n', p - 1): Bei p = 0 sucht das ab
 * Stelle 0 und findet einen Zeilenumbruch ganz vorne – begann das Feld mit einer Leerzeile und stand der Cursor
 * darin, hingen ▲ und ▼ fest (Fehler bis 0.1.45).
 */
export const lineStart = (v, p) => (p > 0 ? v.lastIndexOf('\n', p - 1) + 1 : 0);

/**
 * Cursor eine Zeile hoch (d = −1) oder runter (+1), möglichst an dieselbe Stelle in der Zeile.
 * Gibt false zurück, wenn es im Feld nicht weitergeht (erste bzw. letzte Zeile).
 */
export function moveLine(ta, d) {
  const v = ta.value, p = ta.selectionStart ?? 0;
  const ls = lineStart(v, p), col = p - ls;
  let q;
  if (d < 0) {
    if (ls === 0) return false;
    const ps = lineStart(v, ls - 1);
    q = ps + Math.min(col, ls - 1 - ps);
  } else {
    const le = v.indexOf('\n', p);
    if (le === -1) return false;
    let ne = v.indexOf('\n', le + 1); if (ne === -1) ne = v.length;
    q = le + 1 + Math.min(col, ne - le - 1);
  }
  ta.setSelectionRange(q, q);
  return true;
}

export function mountCursorPad(pad, ta, { up = null, down = null } = {}) {
  let wait = 0, rep = 0;
  const stop = () => { clearTimeout(wait); clearInterval(rep); wait = rep = 0; };
  pad.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-mv]');
    if (!b) return;
    e.preventDefault();   // Feld behält den Fokus, Tastatur bleibt offen
    if (document.activeElement !== ta) ta.focus();
    const d = b.dataset.mv === 'left' ? -1 : b.dataset.mv === 'right' ? 1 : 0;
    if (!d) return;
    stop();
    moveCaret(ta, d);
    wait = setTimeout(() => { rep = setInterval(() => moveCaret(ta, d), 70); }, 400);
  });
  pad.addEventListener('mousedown', (e) => { if (e.target.closest('[data-mv]')) e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => pad.addEventListener(ev, stop));
  pad.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mv]');
    if (!b) return;
    // Erst im Feld bewegen; nur am oberen/unteren Rand weiterschieben
    if (b.dataset.mv === 'up' && !moveLine(ta, -1) && up) up();
    if (b.dataset.mv === 'down' && !moveLine(ta, 1) && down) down();
  });
}

let placeNow = () => {};   // nur eine Leiste gleichzeitig; die Listener am visualViewport gibt es nur einmal
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => placeNow());
  window.visualViewport.addEventListener('scroll', () => placeNow());
}
let closePrev = () => {};
export function floatChordPad(ta, opts) {
  closePrev();   // ein vorher geöffnetes Textfeld (z. B. Editor neu geöffnet) gibt seine Leiste ab
  let bar = null, pad = null;
  const place = () => {
    if (!bar || !bar.isConnected) return;
    const vv = window.visualViewport;
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    bar.style.top = Math.max(0, bottom - bar.offsetHeight) + 'px';
  };
  const open = () => {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'chordbar';
      bar.innerHTML = '<div class="cpinner"></div>';
      document.body.appendChild(bar);
      pad = mountChordPad(bar.firstChild, ta, opts);
    } else pad.redraw();   // Akkorde im Feld können sich geändert haben
    placeNow = place;
    document.body.classList.add('cbar');   // Platz unter der Seite, damit die Leiste nichts verdeckt
    place();
  };
  const close = () => { document.body.classList.remove('cbar'); if (bar) { bar.remove(); bar = null; pad = null; } };
  closePrev = close;
  ta.addEventListener('focus', open);
  ta.addEventListener('click', () => { if (!bar) open(); });   // falls das Fokus-Ereignis ausbleibt
  // Kurz warten: Ein Tipp auf einen Knopf behält den Fokus, ein Tipp daneben schließt die Leiste
  ta.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ta || !ta.isConnected) close(); }, 150));
  window.addEventListener('hashchange', close, { once: true });
  if (document.activeElement === ta) open();
  // close: aufrufen, bevor das Textfeld verschwindet (Speichern, Abbrechen); focus: Feld aktivieren samt Leiste
  return { close, focus: () => { ta.focus(); if (document.activeElement === ta && !bar) open(); } };
}
