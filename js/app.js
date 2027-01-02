// SoulTape Stage – Hauptlogik der Oberfläche
import { I } from './icons.js';
import { state, save, getSong, sortedSongs, newSong, deleteSong, addSheet, activeSheet, deleteSheet,
  matchSong, exportBackup, importBackup, refreshSeeds, lastSaveOk,
  getList, newList, deleteList, snapshotList, restoreSnapshot,
  backupStatus, markBackupDone, BACKUP_DUE_DAYS, previousInfo, restorePrevious,
  exportStands, songsWithStand, standChanges, standsAhead, applyStands,
  exportPackage, readPackage, packagePlan, applyPackage, listPlan, lineupPlan, techPlan, SHARED_FIELDS,
  songByNo, nextNo, setSongNo, numberAllSongs,
  checkStored, adoptStored, storageProblem, canSave, whenSaveChanges, rescueText, hasRescue, deleteRescue, startOver,
  standNow, restoreStand, afterSave, uid } from './store.js';
import { putStand, listStaende, getStand, KEEP_DAYS } from './history.js';
import { CH_FIELDS, PLOT_ROWS, PLOT_COLS, hasTech, techText } from './tech.js';
import { REPORT_KINDS, cleanReportKind, deviceInfo, reportText } from './report.js';
import { MANUAL } from './manual.js';
import { LEXICON } from './data.js';
import { SECTIONS, renderPanel, controlsOf } from './panel.js';
import { soundPlan, soundBadges, soundBarHtml, soundBoxHtml, hasMine, cleanMine, instPlan, instBadge, instSwitchHtml, instNextHtml, instSwitchMark } from './mine.js';
import { mountRig, mountSong } from './mine-edit.js';
import { MOODS, PLAYS_HINTS, cleanMood, cleanCast, isOff, offText, castText, castPlan, castSwitchHtml, castNextHtml, moodHtml, moodCurve } from './cast.js';
import { BLOCK_KINDS, cleanKind, blockName, blocksOf, blockCheck, changesHtml, notesHtml } from './blocks.js';
import { cleanUrl, cleanListen, listenKind, listenLabel, listenMenuHtml, LISTEN_MAX } from './listen.js';
import { splitSongs, renderSheet, sectionNames, markerNames, tidyLines, analyze, guessKey, transposeKey, switchLine, switchText, readBpm, readBeats, parseChord, setSpelling, cleanSpell, BLACK_KEYS, SPELL_DEFAULT, chordPalette, prefersFlats, formatChord } from './chordpro.js';
import { readLine, chordAt, isTapChord, replaceChord, removeChord, insertAt, moveChord, nudgeChord } from './chordtap.js';
import { cleanFlow, matchFlow, matchRows, flowBadges, flowBarHtml, flowText, sectionKey, KIND_NAMES } from './flow.js';
import { metroHtml, startMetro, stopMetro } from './metronome.js';
import { startAuto, stopAuto, autoRunning, setAutoRate, setAutoSec, setAutoStop, cleanRate, stepRate, rateText, AUTO_DEFAULT_SEC } from './autoscroll.js';
import { LIST_TEXT, cleanListText, listText } from './listtext.js';
import { PRINT_SIZES, PAPER_W, cleanPrint, printName, fitSong, tidyRows } from './print.js';
import { STANDS, cleanReh, hasReh, rehNeed, ownToDo, openPoints, rehPlan, rehBadges, setStand, standHtml, paintStand, pinHtml, mountReh, rehChanges } from './rehearsal.js';
import { mountChordPad, mountLineChords, floatChordPad, cursorPadHtml, mountCursorPad, lineStart } from './chordpad.js';

export const APP_VERSION = '0.1.91';

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
// Menge mit Einzahl/Mehrzahl: plural(1, 'Song', 'Songs') → „1 Song“
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Seit 0.1.52 ohne Ballade/Langsam/Schnell/Party – das sagt jetzt die Stimmung (1–5). Schon gesetzte
// Schlagworte bleiben am Song und erscheinen weiter (als eigene Schlagworte).
const TAGS = ['Opener', 'Abschluss', 'Zugabe', 'Mitsingen', 'Tanzflächenfüller', 'Hintergrund', 'Deutsch'];

let ui = { part: 0, step: 0, guide: false, importItems: null };

// ---------- Hilfen ----------
let warnUntil = 0;   // solange eine Speicher-Warnung steht, darf keine Erfolgsmeldung sie überdecken
function toast(msg, ms = 2200, error = false) {
  if (!error && Date.now() < warnUntil) return;
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
const persist = save;   // Fehler meldet saveWarning(), auch bei save()-Aufrufen aus store.js

// ---------- Automatische Stände (seit 0.1.60, Ablage in js/history.js) ----------
// Nach dem Speichern wird gewartet, bis eine Weile Ruhe ist; dann wird der Tages-Stand aufgefrischt
// (nur wenn sich Songs/Listen geändert haben). Auf der Bühne nie – da soll nichts nebenher arbeiten.
let standT = 0;
function scheduleStand(ms = 20000) {
  clearTimeout(standT);
  standT = setTimeout(() => { if (!isStage()) putStand(standNow(), 'tag').catch(() => {}); }, ms);
}
afterSave(() => scheduleStand());
/** Stand direkt vor einer großen Aktion. Der Inhalt wird sofort festgehalten, das Ablegen läuft im Hintergrund. */
const standBefore = (reason) => putStand(standNow(), 'vor', reason).catch(() => false);

// ---------- Speicherschutz: Hinweise ----------
// Nur im Vorbereitungsmodus. Auf der Bühne erscheint nichts, die App bleibt benutzbar.
const SAVE_PROBLEM = {
  broken: 'Nicht gespeichert: Die Daten auf diesem Gerät sind unlesbar.',
  access: 'Nicht gespeichert: Der Speicher ist nicht erreichbar.',
  stale: 'Nicht gespeichert: In einem anderen Fenster wurde etwas geändert.',
  failed: 'Speichern fehlgeschlagen – bitte Sicherung speichern.',
};
function saveWarning() {
  showProblem();
  if (isStage()) return;
  toast(SAVE_PROBLEM[storageProblem()] || SAVE_PROBLEM.failed, 5000);   // kommt mehrfach hintereinander nur einmal
  warnUntil = Date.now() + 5000;
}
/** Leiste oben auf der Seite (kein Pop-up): was ist los, was ist zu tun? */
function showProblem() {
  const old = $('#storeBar'), main = $('main'), p = storageProblem();
  if (old) old.remove();
  if (!p || !main) return;
  const text = {
    broken: '<b>Deine Daten konnten nicht gelesen werden.</b> Du siehst nur Startdaten. Der alte Stand bleibt unangetastet, und solange wird nichts gespeichert. <a href="#/einstellungen" id="storeFix">Zur Rettung in den Einstellungen</a>',
    access: '<b>Der Speicher ist nicht erreichbar.</b> Es wird nichts gespeichert. Bitte die App schließen und neu öffnen.',
    stale: '<b>In einem anderen Fenster wurde etwas geändert.</b> Hier wird erst wieder gespeichert, wenn du aktualisierst. Was du hier seitdem eingegeben hast, musst du danach wiederholen. <button class="btn" id="storeSync">Aktualisieren</button>',
    failed: '<b>Das letzte Speichern ist fehlgeschlagen.</b> Bitte gleich unter <a href="#/einstellungen">Einstellungen</a> die Sicherung speichern und die App so lange offen lassen.',
  };
  main.insertAdjacentHTML('afterbegin', `<div class="notice storebar prep-only" id="storeBar" role="status">${text[p]}</div>`);
  const b = $('#storeSync');
  if (b) b.onclick = () => keepY(route);
  const fix = $('#storeFix');
  // Die Rettung steht weit unten in den Einstellungen – direkt dorthin springen
  if (fix) fix.onclick = (e) => {
    e.preventDefault();
    if (location.hash !== '#/einstellungen') { history.pushState(null, '', '#/einstellungen'); route(); }
    const card = $('.card.rescue');
    if (card) card.scrollIntoView({ block: 'center' });
  };
}
/** Für Aktionen, die viel ändern: vorher prüfen, damit bei einem Problem nichts verloren geht. */
function readyToSave() {
  if (canSave()) return true;
  saveWarning();
  return false;
}
/** Ein anderes Fenster hat gespeichert. Übersichten zeichnen sich neu, offene Songs und Eingaben bleiben stehen. */
function otherWindow() {
  const before = storageProblem();
  checkStored();
  const p = storageProblem();
  if (p === before) return;
  const view = (location.hash || '#/').split('/')[1] || '';
  const el = document.activeElement;
  const typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && document.hasFocus();
  if (p === 'stale' && !typing && ['', 'listen', 'lexikon', 'einstellungen'].includes(view)) keepY(route);
  else showProblem();
}
const fmtDate = (iso) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtDur = (sec) => sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
function parseDur(s) {
  const m = /^(\d+):(\d{1,2})$/.exec((s || '').trim());
  return m ? +m[1] * 60 + +m[2] : null;
}
// ---------- Teilen-Menü des Geräts (seit 0.1.55) ----------
// iPad/iPhone: AirDrop, WhatsApp, Mail, „In Dateien sichern“ … Die Knöpfe erscheinen nur, wenn das Gerät die Datei
// teilen kann (Android-Chrome z. B. teilt keine .json-Dateien – dort bleibt nur Speichern). Nur in der Vorbereitung.
/** Kann dieses Gerät eine Datei mit diesem Namen/Typ über sein Teilen-Menü weitergeben? */
function canShareFile(name, type) {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [new File([''], name, { type })] })); } catch (e) { return false; }
}
/**
 * Öffnet das Teilen-Menü mit der Datei → 'shared' | 'cancel' (abgebrochen) | 'failed'.
 * Muss direkt im Klick aufgerufen werden (vorher kein await), sonst lehnt Safari ab.
 */
async function shareFile(name, text, type = 'text/plain') {
  try { await navigator.share({ files: [new File([text], name, { type })] }); return 'shared'; } catch (e) { return e && e.name === 'AbortError' ? 'cancel' : 'failed'; }
}
/** Speichern oder teilen; klappt das Teilen nicht, wird gespeichert. → 'shared' | 'saved' | '' (abgebrochen) */
async function deliver(share, name, text, type = 'text/plain') {
  if (share) {
    const r = await shareFile(name, text, type);
    if (r === 'shared') return 'shared';
    if (r === 'cancel') return '';
    toast('Teilen hat nicht geklappt – die Datei wird stattdessen gespeichert', 3500);
    download(name, text, type);
    return 'saved';
  }
  download(name, text, type);
  return 'saved';
}
/** Text in die Zwischenablage. Direkt im Klick aufrufen; ältere Browser kopieren über ein unsichtbares Feld. */
function copyText(t, failed) {
  const ok = () => toast('Text kopiert – jetzt z. B. in WhatsApp einfügen', 3000);
  const old = () => {
    const x = document.createElement('textarea');
    x.value = t; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(x); x.focus(); x.select(); x.setSelectionRange(0, t.length);   // iOS braucht die Auswahl über setSelectionRange
    let r = false;
    try { r = document.execCommand('copy'); } catch (e) { r = false; }
    x.remove();
    if (r) ok(); else toast(failed, 3500, true);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, old); else old();
}
const shareBtn = (id, name, type) => (canShareFile(name, type) ? `<button class="btn" id="${id}" title="Über das Teilen-Menü des Geräts: AirDrop, WhatsApp, Mail, In Dateien sichern …">${I.share} Teilen …</button>` : '');

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
/** Zusatz für den Dateinamen: Leerzeichen → „-“, nur Buchstaben (auch Umlaute), Ziffern, „-“ und „_“. */
const cleanTag = (t) => String(t || '').trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
/**
 * Dateiname der Sicherung (seit 0.1.53): soultape-backup-JJJJ-MM-TT-HHMM[-Zusatz].json, Datum und Uhrzeit des Geräts.
 * Den Speicherort bestimmt der Browser (iPad: Einstellungen → Safari → Downloads) – eine Web-App kann ihn nicht vorgeben.
 */
function backupFileName(tag, d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const t = cleanTag(tag);
  return `soultape-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${t ? '-' + t : ''}.json`;
}
// Setzt nebenbei die eigene Schreibweise der schwarzen Tasten – notation() läuft vor jedem Zeichnen von Akkorden
const notation = () => { setSpelling(state.settings.spell); return state.settings.notation || 'de'; };
const isStage = () => state.settings.mode === 'stage';

// ---------- Profil: wer nutzt die App auf diesem Gerät, und was wird angezeigt ----------
// Die Rolle ist nur eine Voreinstellung für die Anzeige-Schalter; jeder Schalter bleibt einzeln änderbar.
const ROLES = {
  keyboard: { name: 'Keyboard', show: { chords: true, nord: true, metro: false } },
  vocals: { name: 'Gesang', show: { chords: false, nord: false, metro: false } },
  guitar: { name: 'Gitarre', show: { chords: true, nord: false, metro: false, mine: true } },
  bass: { name: 'Bass', show: { chords: true, nord: false, metro: false, mine: true } },
  drums: { name: 'Schlagzeug', show: { chords: false, nord: false, metro: true } },
  mixer: { name: 'Mischpult', show: { chords: false, nord: false, metro: false, wing: true } },
};
const SHOW = { chords: 'Akkorde im Blatt', nord: 'Nord-Sounds und Anleitungen', metro: 'Metronom (Tempo-Leiste)', flow: 'Ablauf (wer singt, Solos, Effekte)', wing: 'Wing-Snapshot (Mischpult)', mine: 'Mein Sound (Gitarre, Pickup, Effektgerät)' };
// Schalter, die ohne ausdrückliche Wahl aus sind (alle anderen sind an)
const SHOW_OFF = ['metro', 'wing', 'mine'];
const profile = () => state.settings.profile || { name: '', role: 'keyboard' };
// Mehrere Rollen (seit 0.1.56, z. B. Keyboard + Gesang oder Gitarre + Keyboard): profile.roles = ['keyboard', …].
// profile.role bleibt die erste Rolle – ältere Versionen und Pakete lesen nur sie. Fehlt roles, gilt [role].
/** Die gewählten Rollen dieses Geräts (mindestens eine). */
function myRoles() {
  const p = profile();
  const list = (Array.isArray(p.roles) ? p.roles : []).filter((k) => ROLES[k]);
  return list.length ? [...new Set(list)] : [ROLES[p.role] ? p.role : 'keyboard'];
}
/** Anzeige-Vorgabe mehrerer Rollen: ein Schalter ist an, sobald eine der Rollen ihn braucht. */
function roleShow(list) {
  const out = {};
  for (const k of list) for (const [key, on] of Object.entries(ROLES[k].show)) out[key] = !!out[key] || on;
  return out;
}
/** Rolle an- oder abwählen (die letzte bleibt immer stehen) und die Anzeige darauf einstellen. */
function toggleRole(k) {
  const cur = myRoles();
  const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
  if (!next.length || !ROLES[k]) return false;
  state.settings.profile = { ...profile(), role: next[0], roles: next };
  state.settings.show = roleShow(next);   // wie bisher: Rolle = Voreinstellung der Anzeige, einzelne Schalter danach frei
  persist();
  return true;
}/** Songnummer als kleines Schild (leer, wenn der Song keine hat). */
const noTag = (s) => (s.no ? `<span class="sno">${s.no}</span>` : '');
/** Suchtext eines Songs: Titel, Interpret, Nummer, Lead und Chor (Suche „Name“ findet die Songs dieser Person). */
const hay = (s) => `${s.title} ${s.artist} ${s.no || ''} ${s.lead || ''} ${s.choir || ''}`.toLowerCase();
/** Gesang kurz: „🎤 Lead (+ Chor)“ – leer, wenn nichts eingetragen ist. */
const vocHtml = (s, changed = false) => (s.lead || s.choir
  ? `<span class="lead${changed ? ' vchg' : ''}"${changed ? ' title="Andere Stimme(n) als beim Song davor"' : ''}>${changed ? I.swap + ' ' : ''}${I.mic} ${esc(s.lead || '–')}${s.choir ? ` <span class="choir">(+ ${esc(s.choir)})</span>` : ''}</span>` : '');
const shows = (k) => {
  const v = (state.settings.show || {})[k];
  if (v !== undefined) return v !== false;
  // Schalter, die es beim Wählen der Rolle noch nicht gab (z. B. wing seit 0.1.26): Vorgabe der Rolle(n)
  const r = roleShow(myRoles());
  if (r[k] !== undefined) return r[k];
  return !SHOW_OFF.includes(k);
};
// Metronom-Einstellungen dieses Geräts: off = in der Song-Ansicht ausgeschaltet, accent = Eins hervorheben,
// click = hörbarer Klick, bottom = Leiste unten am Bildschirm statt oben im Notenbalken
const metroCfg = () => state.settings.metro || {};
const metroOn = (s) => shows('metro') && !!s.bpm && !metroCfg().off;

// ---------- Bildschirm anlassen (Wake Lock) ----------
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* nicht unterstützt → iPad: Automatische Sperre auf „Nie“ */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && location.hash.startsWith('#/song/')) keepAwake(true);
});

// ---------- Stand der Sicherung (Ampel) ----------
const dayText = (n) => n <= 0 ? 'heute' : n === 1 ? 'seit gestern' : `seit ${n} Tagen`;
function backupText(b) {
  if (b.level === 'ok') return `Alles gesichert – letzte Sicherung ${fmtDate(b.at)}`;
  if (!b.at) return 'Auf diesem Gerät wurde noch keine Sicherung erstellt';
  return `Ungesicherte Änderungen ${b.days <= 0 ? 'von heute' : dayText(b.days)} – letzte Sicherung ${fmtDate(b.at)}`;
}

// ---------- Handy-Ansicht ----------
// settings.layout: 'auto' (Standard) = schmaler Bildschirm hochkant → Handy-Ansicht; 'phone' / 'tablet' = von Hand gewählt.
const LAYOUTS = { auto: 'Automatisch', phone: 'Handy', tablet: 'Tablet' };
const PHONE_MAX = 600;   // bis zu dieser Breite (CSS-Pixel) gilt ein Bildschirm als Handy
const isPhone = () => {
  const l = state.settings.layout || 'auto';
  if (l !== 'auto') return l === 'phone';
  // Kürzere Bildschirmseite: Handys ca. 360–430, Tablets ab ca. 740 – unabhängig davon, ob gerade quer gehalten.
  // Dazu ein schmales Fenster (z. B. am PC). innerWidth allein reicht nicht: Ist eine Seite zu breit, wächst sie mit.
  const s = window.screen ? Math.min(screen.width || 9999, screen.height || 9999) : 9999;
  return s < PHONE_MAX || window.innerWidth < PHONE_MAX;
};
// ---------- Hell-Modus (seit 0.1.59) ----------
// settings.theme: 'dark' (Standard) | 'light' | 'auto' = wie das Gerät (iPad: Kontrollzentrum → Dunkelmodus).
// Hell ist für Open-Air in der Sonne gedacht. Gilt pro Gerät (DEVICE_SETTINGS), auch auf der Bühne.
const THEMES = { dark: 'Dunkel', light: 'Hell (Open-Air)', auto: 'Wie das Gerät' };
const lightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
const isLight = () => {
  const t = state.settings.theme || 'dark';
  return t === 'light' || (t === 'auto' && !!(lightQuery && lightQuery.matches));
};
function applyTheme() {
  const light = isLight();
  document.body.classList.toggle('light', light);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', light ? '#ffffff' : '#111214');
}
// Schaltet das Gerät um (z. B. Kontrollzentrum), nur die Farben tauschen – nichts neu zeichnen (Bühne!)
if (lightQuery) (lightQuery.addEventListener ? lightQuery.addEventListener('change', applyTheme) : lightQuery.addListener(applyTheme));

function applyLayout() {
  applyTheme();
  document.body.classList.toggle('phone', isPhone());
  // Höhe der Kopfleiste merken, damit die mitlaufende Notenleiste genau darunter stehen bleibt
  const h = document.querySelector('header.top');
  if (h) document.documentElement.style.setProperty('--headh', h.offsetHeight + 'px');
}
/**
 * Bricht eine Akkordzeile um, steht über jedem Teil eine Akkordzeile – auch wenn dort gar kein Akkord ist.
 * Diese leeren Akkordzeilen werden ausgeblendet (Klasse nc), damit der Text auf schmalen Bildschirmen dicht bleibt.
 * Erst alle Positionen lesen, dann schreiben: ein einziger Layout-Durchgang.
 */
function tidyChordRows() {
  const sh = document.getElementById('sheet');
  if (!sh) return;
  tidyRows(sh);
}
// Zwei Spalten (seit 0.1.59, Vorbild andere Band-Apps): nur im Querformat und nur, wenn der ganze Song dann
// unter Kopf- und Notenleiste auf einen Bildschirm passt – sonst müsste man mitten im Lied wieder nach oben.
// settings.cols = true schaltet es für dieses Gerät ein (DEVICE_SETTINGS).
function applyColumns() {
  const sh = document.getElementById('sheet');
  if (!sh) return;
  sh.classList.remove('cols2');
  if (!state.settings.cols || sh.classList.contains('marking') || isPhone()) return;
  if (window.innerWidth <= window.innerHeight || window.innerWidth < 900) return;
  sh.classList.add('cols2');
  const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 57;
  const bar = document.querySelector('.sheetbar');
  const room = window.innerHeight - head - (bar ? bar.offsetHeight : 0) - 16;
  if (sh.offsetHeight > room) sh.classList.remove('cols2');
}
// Drehen oder Fenstergröße ändern: nur die Ansicht umschalten, nichts neu zeichnen (Bühne: Scroll-Position bleibt)
let tidyT = 0;
window.addEventListener('resize', () => { applyLayout(); clearTimeout(tidyT); tidyT = setTimeout(() => { applyColumns(); tidyChordRows(); zoomPaper(); }, 150); });

// ---------- Rahmen ----------
// songTop: Song-Ansicht, Zeile ◀ Titel ▶ – fest oben, verschwindet nie.
//  Bühne: ersetzt Marke und Menü (seit 0.1.36).
//  Vorbereitung: zweite Zeile unter dem Menü (seit 0.1.44 – in 0.1.43 ersetzte sie auch hier das Menü, dann
//  fehlten Songs/Setlisten/Einstellungen samt Sicherungs-Ampel; das wollte der Nutzer nicht).
//  Der Modus-Umschalter (modeSwitch) steht in beiden Fällen rechts.

// Modus-Umschalter mit zwei Seiten (seit 0.1.71, #6): Vorher zeigte ein einzelner Knopf den aktuellen Modus –
// „Bühne“ las sich wie „hier zur Bühne wechseln“, und wer nichts bearbeiten konnte, merkte nicht, warum.
// Nur die inaktive Seite schaltet um; ein Tipp auf die aktive Seite bewirkt nichts.
function modeSwitch(short) {
  const st = isStage();
  const prep = short ? 'Vorb.' : '<span class="lbl-long">Vorbereitung</span><span class="lbl-short">Vorb.</span>';
  return `<div class="modesw" role="group" aria-label="Modus">` +
    `<button class="seg prep${st ? '' : ' on'}" data-mode="prep" aria-pressed="${!st}" title="Vorbereitung: bearbeiten, importieren, Einstellungen">${prep}</button>` +
    `<button class="seg stage${st ? ' on' : ''}" data-mode="stage" aria-pressed="${st}" title="Bühne: nur spielen, nichts lässt sich aus Versehen ändern">Bühne</button></div>`;
}
/** Hinweis über Song- und Setlisten im Bühnenmodus (nie in der Song-Ansicht, also nicht beim Spielen). */
const STAGE_NOTE = '<p class="stagenote">' + I.mic + ' Bühnenmodus – Bearbeiten nur in der Vorbereitung (Schalter oben rechts).</p>';

function shell(active, body, { songTop = '' } = {}) {
  const bk = backupStatus();
  document.body.classList.toggle('stage', isStage());
  document.body.classList.toggle('nonord', !shows('nord'));
  document.body.classList.toggle('nowing', !shows('wing'));
  document.documentElement.style.setProperty('--font', (state.settings.fontSize || 22) + 'px');
  const top = songTop && isStage() ? `
    <header class="top songtop${songTop.includes('setprog') ? ' withprog' : ''}">
      ${songTop}
      ${modeSwitch(true)}
    </header>` : '';
  const songRow = songTop && !isStage() ? `<div class="songtop songrow">${songTop}</div>` : '';
  app.innerHTML = top ? `${top}<main>${body}</main>` : `
    <header class="top${songRow ? ' withsong' : ''}${songTop.includes('setprog') ? ' withprog' : ''}">
      <a class="brand" href="#/" title="SoulTape Stage" aria-label="SoulTape Stage"><img src="icons/icon-192.png" alt="" width="30" height="30"><span class="lbl-long lbl-wide">SoulTape Stage</span></a>
      <nav>
        <a href="#/" class="${active === 'songs' ? 'on' : ''}">Songs</a>
        <a href="#/listen" class="${active === 'lists' ? 'on' : ''}">Setlisten</a>
        <a href="#/lexikon" class="${active === 'lex' ? 'on' : ''} prep-only nord-only lexlink">Lexikon</a>
        <a href="#/einstellungen" class="${active === 'set' ? 'on' : ''} prep-only" title="Einstellungen"><span class="lbl-long">Einstellungen</span><span class="lbl-short">${I.gear}</span><i class="bk bk-${bk.level}" title="${esc(backupText(bk))}"></i></a>
        <a href="#/einweisung" class="help ${active === 'help' ? 'on' : ''} prep-only" title="Hilfe: Kurzeinweisung" aria-label="Hilfe: Kurzeinweisung">?</a>
      </nav>
      <span class="spacer"></span>
      <span class="ver" title="Version der App">v${APP_VERSION}</span>
      ${modeSwitch(false)}
      ${songRow}
    </header>
    <main>${isStage() && ['songs', 'lists'].includes(active) ? STAGE_NOTE : ''}${body}</main>`;
  applyLayout();
  showProblem();
  bindClip();
  app.querySelectorAll('.modesw [data-mode]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.mode === (isStage() ? 'stage' : 'prep')) return;   // aktive Seite: nichts tun
      state.settings.mode = b.dataset.mode;
      persist(); route();
    };
  });
}

/** Wing-Snapshot als kleines Schild (nur für das Mischpult sichtbar, leer ohne Eintrag). */
const snapBadge = (s) => (s && s.wingSnap ? `<span class="badge snap wing-only" title="Wing-Snapshot">${I.sliders} ${esc(s.wingSnap)}</span>` : '');

/** Feste Spalten rechts in Songliste und Setliste (seit 0.1.81): Tonart · Nord-Platz · Dauer.
 *  Platz gefüllt = auf dem Nord gespeichert, nur Umriss = noch nicht. */
function colsHtml(s) {
  const key = esc(transposeKey(s.key, s.transpose || 0, notation()));
  const slot = s.nordSlot ? `<span class="badge slot${s.nordStored ? '' : ' open'}" title="${s.nordStored ? 'Auf dem Nord gespeichert' : 'Noch nicht auf dem Nord gespeichert'}">${esc(s.nordSlot)}</span>`
    : s.nordStored ? `<span class="badge ok" title="Auf dem Nord gespeichert">${I.check}</span>` : '';
  const dur = !s.durationSec ? '' : isGuess(s) ? `<span class="dguess" title="Geschätzt (Länge der Originalaufnahme)">${fmtDur(s.durationSec)}</span>` : fmtDur(s.durationSec);
  return `<span class="cols"><b class="ck">${key || '<i>–</i>'}</b><span class="cs nord-only">${slot}</span><span class="cd">${dur}</span></span>`;
}
/** Übe-Stand und offene Punkte als Zeile unter dem Titel (seit 0.1.89), nur in der Vorbereitung, leer ohne Eintrag. */
const rehLine = (s) => { const b = rehBadges(s.reh); return b ? `<span class="rsts prep-only">${b}</span>` : ''; };
/** Knopf „…“ mit selten gebrauchten Aktionen (seit 0.1.81), nur in der Vorbereitung. Schließt beim Tippen daneben. */
const moreMenu = (items) => `<details class="more prep-only"><summary class="btn" title="Weitere Aktionen" aria-label="Weitere Aktionen">${I.more}</summary><div class="moremenu">${items}</div></details>`;
// Das Menü hängt am rechten Rand seines Knopfs. Steht der weit links (Handy), rückt es so weit nach rechts, dass nichts abgeschnitten ist
document.addEventListener('toggle', (e) => {
  const m = e.target.matches && e.target.matches('details.more[open]') && e.target.querySelector('.moremenu');
  if (!m) return;
  m.style.right = '';
  const x = m.getBoundingClientRect().left;
  if (x < 8) m.style.right = `${Math.floor(x - 8)}px`;
}, true);
document.addEventListener('pointerdown', (e) => document.querySelectorAll('details.more[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
document.addEventListener('click', (e) => { const m = e.target.closest && e.target.closest('.moremenu'); if (m) m.parentElement.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('details.more[open]').forEach((d) => { d.open = false; }); });

// ---------- Aufklappbare Gruppen (seit 0.1.87) ----------
// Lange Seiten (Einstellungen, Song bearbeiten) als Zeilen zum Aufklappen, rechts steht kurz, was eingestellt ist.
// Offen/zu merkt sich ui.fold für die Sitzung (überlebt das Neuzeichnen); „info“ ist eine Funktion und wird nach
// jeder Eingabe neu gelesen, damit die Zeile nie etwas Veraltetes zeigt.
let foldInfo = {};
const foldOpen = (key, title, info = () => '', { open = false, cls = '', id = '' } = {}) => {
  foldInfo[key] = info;
  return `<details class="fold ${cls}" data-fold="${key}"${id ? ` id="${id}"` : ''}${(ui.fold && ui.fold[key]) ?? open ? ' open' : ''}><summary><h2>${title}</h2><span class="finfo">${info()}</span>${I.down}</summary><div class="fbody">`;
};
const FOLD_END = '</div></details>';
const setFold = (key, on) => { ui.fold = { ...(ui.fold || {}), [key]: on }; };
document.addEventListener('click', (e) => {
  const m = e.target.closest && e.target.closest('.fold > summary');
  if (m) setFold(m.parentElement.dataset.fold, !m.parentElement.open);   // läuft vor dem Umschalten
});
const freshFolds = () => document.querySelectorAll('.fold').forEach((d) => { const fn = foldInfo[d.dataset.fold]; if (fn) d.querySelector('.finfo').innerHTML = fn(); });
document.addEventListener('change', freshFolds);
document.addEventListener('click', freshFolds);

// ---------- Songliste ----------
// Filter und Sortierung (seit 0.1.59, Vorbild „Smart Lists“ anderer Band-Apps): gelten nur, solange die App offen ist (ui).
const SONG_SORTS = { title: 'Titel A–Z', no: 'Songnummer', artist: 'Interpret', key: 'Tonart', bpm: 'Tempo', mood: 'Stimmung', dur: 'Dauer' };
/** Filter: [Name, Prüfung]; Schlagworte und Stimmungen kommen dazu, wenn es sie gibt. */
function songFilters() {
  const f = [
    ['', 'Alle Songs', () => true],
    ['nosheet', 'Ohne Leadsheet', (s) => !activeSheet(s)],
    ['nolisten', 'Ohne Hörbeispiel', (s) => !cleanListen(s.listen).length],
    ['gaps', 'Mit fehlenden Angaben', (s) => hasGap(s)],
  ];
  // Proben-Begleiter (seit 0.1.89): erst, wenn irgendwo ein Stand oder Punkt eingetragen ist
  if (state.songs.some((s) => hasReh(s.reh))) f.push(
    ['reh', 'Zu proben (Band)', (s) => rehNeed(s.reh) === 'band'], ['rehown', 'Für mich zu üben', (s) => ownToDo(s.reh)],
    ['points', 'Mit offenen Punkten', (s) => openPoints(s.reh).length > 0], ['nostand', 'Ohne Übe-Stand der Band', (s) => !cleanReh(s.reh).band.st]);
  if (shows('nord')) f.push(['nostore', 'Noch nicht auf dem Nord', (s) => !s.nordStored]);
  for (let m = 1; m <= 5; m++) if (state.songs.some((s) => cleanMood(s.mood) === m)) f.push([`mood:${m}`, `Stimmung ${m} – ${MOODS[m]}`, (s) => cleanMood(s.mood) === m]);
  const tags = [...new Set(state.songs.flatMap((s) => s.tags || []))].sort((a, b) => a.localeCompare(b, 'de'));
  for (const t of tags) f.push([`tag:${t}`, `Schlagwort: ${t}`, (s) => (s.tags || []).includes(t)]);
  return f;
}
/** Sortiert eine Liste; Songs ohne Wert stehen am Ende, bei Gleichstand nach Titel. */
function sortSongs(list, by) {
  const val = {
    no: (s) => s.no || null, artist: (s) => (s.artist || '').toLowerCase() || null, key: (s) => s.key || null,
    bpm: (s) => s.bpm || null, mood: (s) => cleanMood(s.mood), dur: (s) => s.durationSec || null,
  }[by];
  if (!val) return list;
  return [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x === null || y === null) return (x === null) - (y === null) || a.title.localeCompare(b.title, 'de');
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'de')) || a.title.localeCompare(b.title, 'de');
  });
}
const sortHint = (s, by) => (by === 'bpm' && s.bpm ? `${s.bpm} BPM` : by === 'mood' && cleanMood(s.mood) ? MOODS[cleanMood(s.mood)]
  : '');

function viewSongs() {
  const q = (ui.search || '').toLowerCase();
  const filters = songFilters();
  const fsel = filters.find((x) => x[0] === (ui.songFilter || '')) || filters[0];
  const by = SONG_SORTS[ui.songSort] ? ui.songSort : 'title';
  const all = sortedSongs();
  const list = sortSongs(all.filter((s) => (!q || hay(s).includes(q)) && fsel[2](s)), by);
  // Nach einer Nummer gesucht → der Song mit genau dieser Nummer steht oben
  if (/^\d+$/.test(q)) list.sort((a, b) => (b.no === +q) - (a.no === +q));
  const narrowed = fsel[0] || q;
  const anyNo = all.some((s) => s.no);   // Nummern-Spalte nur, wenn es Nummern gibt
  const bk = backupStatus();
  shell('songs', `
    ${bk.level === 'alert' && !['broken', 'access'].includes(storageProblem()) ? `<a class="notice bknote prep-only" href="#/einstellungen"><i class="bk bk-alert"></i><span><b>Sicherung fällig.</b> ${esc(backupText(bk))}.</span><span class="btn">Jetzt sichern</span></a>` : ''}
    <div class="row searchrow">
      <label class="searchbox">${I.search}<input type="search" id="q" placeholder="Song oder Nummer" aria-label="Song oder Nummer suchen" value="${esc(ui.search || '')}"></label>
      <button class="btn primary prep-only" id="add">${I.plus} <span class="lbl-long">Neuer Song</span><span class="lbl-short">Neu</span></button>
      ${moreMenu(`${clipBtn('clipNew', '', 'btn ghost')}
        <a class="btn ghost" href="#/import">${I.import} Leadsheets importieren</a>
        <a class="btn ghost" href="#/eintragen" id="toFill" title="Stimmung, Gesang, Tempo, Dauer und Tonart aller Songs in einer Tabelle">${I.table} Schnell eintragen</a>
        <a class="btn ghost" href="#/probe/stand" title="Neu, üben oder sitzt – für alle Songs auf einer Seite">${I.todo} Übe-Stand eintragen</a>
        <a class="btn ghost" href="#/teilen">${I.share} Songs teilen</a>`)}
    </div>
    <div class="row songfilter prep-only">
      <select id="sFilter" aria-label="Zeigen" title="Zeigen">${filters.map(([k, name]) => `<option value="${esc(k)}" ${k === fsel[0] ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
      <select id="sSort" aria-label="Sortieren" title="Sortieren">${Object.entries(SONG_SORTS).map(([k, name]) => `<option value="${k}" ${k === by ? 'selected' : ''}>${k === 'title' ? name : `nach ${name}`}</option>`).join('')}</select>
      ${fsel[0] || by !== 'title' ? '<button class="btn ghost" id="sReset">' + I.reset + ' Zurücksetzen</button>' : ''}
      <span class="muted small cnt">${narrowed ? `${list.length} von ` : ''}${all.length} ${all.length === 1 ? 'Song' : 'Songs'}</span>
    </div>
    <ul class="songs">${list.map((s) => `
      <li><a href="#/song/${s.id}">
        ${anyNo ? `<div class="sno big">${s.no || ''}</div>` : ''}<div class="tt"><div class="t">${esc(s.title)}</div>
          <div class="a">${[esc(s.artist), s.parts?.length > 1 ? `<span class="nord-only">${s.parts.length} Sounds</span>` : '', sortHint(s, by) ? `<b>${esc(sortHint(s, by))}</b>` : ''].filter(Boolean).join(' · ')}</div>${rehLine(s)}</div>
        ${snapBadge(s)}${colsHtml(s)}
      </a></li>`).join('')}
    </ul>
    ${list.length ? '' : '<p class="muted">Kein Song gefunden.</p>'}`);
  const qi = $('#q');
  qi.oninput = () => { ui.search = qi.value; const pos = qi.selectionStart; viewSongs(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
  const fs = $('#sFilter'); if (fs) fs.onchange = () => { ui.songFilter = fs.value; viewSongs(); };
  const ss = $('#sSort'); if (ss) ss.onchange = () => { ui.songSort = ss.value; viewSongs(); };
  const sr = $('#sReset'); if (sr) sr.onclick = () => { ui.songFilter = ''; ui.songSort = 'title'; viewSongs(); };
  const add = $('#add');
  if (add) add.onclick = () => { const s = newSong(); location.hash = `#/bearbeiten/${s.id}`; };
  // Aus der Songliste geöffnet → ◀/▶ blättert alphabetisch, nicht in einer Setlist
  app.querySelectorAll('.songs a').forEach((a) => a.addEventListener('click', () => { state.settings.navList = null; persist(); }));
}

// ---------- Song-Ansicht (Bühne & Vorbereitung) ----------
/** Fortschritt im Auftritt (seit 0.1.83): ein Strich je Song der Setliste, Lücke bei jeder Pause. Nur Anzeige. */
function setProgress(ctx) {
  let gap = false, out = '';
  ctx.list.items.forEach((it, i) => {
    if (it.type === 'break') { gap = !!out; return; }
    if (it.type !== 'song' || !getSong(it.id)) return;
    out += `<i class="${i < ctx.pos ? 'done' : i === ctx.pos ? 'now' : ''}${gap ? ' gap' : ''}"></i>`;
    gap = false;
  });
  return `<span class="setprog" aria-hidden="true">${out}</span>`;
}

const flat = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');   // zum Vergleichen von Namen

/** Tonart-Knöpfe auf der Bühne nach 6 s ohne Tipp wieder schließen. */
let keyTimer = 0;
function holdKey() {
  clearTimeout(keyTimer);
  if (ui.keyOpen) keyTimer = setTimeout(() => { ui.keyOpen = false; const g = document.querySelector('.trgrp.keyopen'); if (g) g.classList.remove('keyopen'); }, 6000);
}

// ---------- Nummern-Sprung (seit 0.1.87, Vorschlag 23) ----------
// Die Nummer neben dem Titel öffnet eine Ziffernreihe unter der Kopfleiste: Nummer tippen, Song antippen.
// Eigene Tasten statt Bildschirmtastatur (die verdeckt das halbe Blatt) und kein Pop-up: Die Reihe öffnet sich nur auf Tipp
// und schließt sich beim Tippen daneben oder nach 15 s. Gibt es keine Nummern, fehlt der Knopf.
const jumpBtn = (s) => (s.no || state.songs.some((x) => x.no)
  ? `<button type="button" class="jumpbtn" id="jumpBtn" title="Song nach Nummer öffnen" aria-label="${s.no ? `Nummer ${s.no} – ` : ''}Song nach Nummer öffnen"><span class="sno">${s.no || 'Nr.'}</span></button>` : '');
let closeJump = () => {};
function bindJump(cur) {
  closeJump();
  const btn = $('#jumpBtn'), head = document.querySelector('header.top');
  if (!btn || !head) return;
  btn.onclick = () => {
    if (document.querySelector('.jumpbar')) { closeJump(); return; }
    let no = '', timer = 0;
    const bar = document.createElement('div');
    bar.className = 'jumpbar';
    bar.innerHTML = `<div class="jhit" aria-live="polite"></div><div class="jkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => `<button type="button" data-jk="${n}">${n}</button>`).join('')}<button type="button" data-jk="del" title="Letzte Ziffer löschen" aria-label="Letzte Ziffer löschen">${I.left}</button></div>`;
    head.append(bar);
    const hit = bar.querySelector('.jhit');
    const open = () => { const t = no && songByNo(no); if (!t) return; closeJump(); if (t.id !== cur.id) openByNo(t, cur); };
    const paint = () => {
      const t = no && songByNo(no);
      hit.innerHTML = !no ? '<span class="muted">Songnummer tippen</span>'
        : t ? `<button type="button" class="btn primary jgo"><span class="jno">${esc(no)}</span><span class="jt">${esc(t.title)}</span>${I.right}</button>`
          : `<span><b class="jno">${esc(no)}</b> <span class="muted">Kein Song mit dieser Nummer</span></span>`;
      const go = hit.querySelector('.jgo'); if (go) go.onclick = open;
      clearTimeout(timer); timer = setTimeout(() => closeJump(), 15000);
    };
    const key = (k) => { if (k === 'del') no = no.slice(0, -1); else if (no.length < 4 && (no || k !== '0')) no += k; paint(); };
    bar.querySelectorAll('[data-jk]').forEach((b) => b.onclick = () => key(b.dataset.jk));
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); else if (e.key === 'Enter') open(); else if (e.key === 'Escape') closeJump(); else return;
      e.preventDefault();
    };
    const away = (e) => { if (!bar.contains(e.target) && !btn.contains(e.target)) closeJump(); };
    closeJump = () => { clearTimeout(timer); bar.remove(); btn.classList.remove('on'); document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', away); closeJump = () => {}; };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    btn.classList.add('on');
    paint();
  };
}
/** Song aus dem Nummern-Sprung öffnen. Steht er in der laufenden Setliste, geht es dort weiter (nächstes Vorkommen, sonst
 *  das erste); sonst ist er ein Einschub: ▶ führt danach zum nächsten Song der Setliste, ◀ zurück zum verlassenen. */
function openByNo(t, cur) {
  const nav = state.settings.navList, l = nav && listContext(cur.id) && getList(nav.id);
  ui.extra = null;
  if (l) {
    const at = l.items.map((it, i) => (it.type === 'song' && it.id === t.id ? i : -1)).filter((i) => i >= 0);
    if (at.length) { state.settings.navList = { id: l.id, pos: at.find((i) => i > nav.pos) ?? at[0] }; persist(); }
    else ui.extra = { list: l.id, song: t.id };
  }
  location.hash = `#/song/${t.id}`;
}

/** Alles rund ums Blatt (Kapo, Ablauf, „Mein Sound“) – für Song-Ansicht und PDF dieselbe Rechnung. */
function sheetParts(s, sheet) {
  const tr = s.transpose || 0;
  // Kapodaster (seit 0.1.59, aus „Mein Sound“): das Blatt zeigt die Griffe (tr − capo), die Tonart-Anzeige bleibt klingend
  const capo = shows('mine') ? cleanMine(s.mine).capo : 0;
  // Ablauf: Schilder an den passenden Abschnitten; Zeilen ohne passenden Abschnitt zusätzlich als Leiste über dem Blatt
  const flowM = shows('flow') && cleanFlow(s.flow).length ? matchFlow(s.flow, sheet ? sectionNames(sheet.text) : []) : null;
  // Leiste: ganzer Ablauf, wenn im Blatt nichts passt (oder kein Blatt da ist), sonst nur die Zeilen ohne Platz
  const flowBar = flowM && flowM.unmatched.length ? flowBarHtml(flowM.at.size ? flowM.unmatched : flowM.rows) : '';
  // Mein Sound: Box oben, im Blatt nur die Handgriffe (auch zurück zum Standard)
  const myPlan = shows('mine') && hasMine(s.mine) ? soundPlan(s.mine, state.settings.rig, sheet ? markerNames(sheet.text) : []) : null;
  return { tr, capo, flowBar, myPlan,
    markExtra: myPlan ? (i) => soundBadges(myPlan.at.get(i)) : null,
    secExtra: flowM ? (i) => { const r = flowM.at.get(i); return r ? `<span class="flbad">${r.map(flowBadges).join('')}</span>` : ''; } : null };
}

const rehBtnHtml = (s) => `${I.todo}<span class="rl">Probe</span>${rehBadges(s.reh)}${ui.rehOpen ? I.up : I.down}`;

function viewSong(id) {
  markField = null;
  const s = getSong(id);
  if (!s) { location.hash = '#/'; return; }
  lastSongId = id;   // für die Liste: zuletzt geöffneten Song beim Zurückkommen zeigen
  // Reihenfolge für ◀/▶: die gewählte Setlist, sonst alphabetisch
  const ctx = listContext(id);
  const order = sortedSongs();
  const idx = order.findIndex((x) => x.id === id);
  const prev = ctx ? ctx.prev : order[idx - 1], next = ctx ? ctx.next : order[idx + 1];
  const navPos = (x) => (ctx && x ? ` data-pos="${x === ctx.prev ? ctx.prevPos : ctx.nextPos}"` : '');
  if (ui.songId !== id) { ui = { ...ui, songId: id, part: 0, step: 0, guide: false, mark: false, undo: null, tap: null, keyOpen: false, barOpen: false }; }
  if (isStage()) { ui.mark = false; ui.undo = null; }
  const part = s.parts?.[ui.part];
  const sheet = activeSheet(s);
  if (!sheet) ui.mark = false;
  const { tr, capo, flowBar, myPlan, markExtra, secExtra } = sheetParts(s, sheet);
  const keySemi = s.key ? (parseChord(s.key) || {}).semi : undefined;
  const myOn = shows('mine');
  // Folgt die Ansicht einer Setliste: muss für den nächsten Song das Instrument gewechselt werden?
  const nextInst = myOn && ctx && next ? listInsts(ctx.list).get(ctx.nextPos) : null;
  const toInst = nextInst && nextInst.change ? nextInst.inst : null;
  // Besetzung (ganze Band): wer muss vor dem nächsten Song der Liste umbauen?
  const nextCast = ctx && next ? listCast(ctx.list).get(ctx.nextPos) : null;
  const castNext = nextCast ? castNextHtml(nextCast.changes) : '';
  const ownDev = cleanCast(s.cast);

  // Bühne: feste Kopfleiste mit ◀ vorheriges · Nummer + Titel · nächstes ▶ (Tippen auf den Titel = zurück zur Liste)
  const navBtn = (x, dir) => {
    const dup = dir === 'next' && !ui.mark ? ' dup' : '';   // am Handy ausgeblendet: der Knopf „nächster Song“ steht direkt darunter
    if (!x) return `<span class="sbtn ${dir}${dup} off" aria-hidden="true">${dir === 'prev' ? I.left : I.right}</span>`;
    const pause = dir === 'next' && ctx && ctx.breakBefore ? `<span class="pausehint">${I.pause}</span> ` : '';
    const sw = dir === 'next' && toInst ? instSwitchMark(toInst) + ' ' : '';
    const t = `<span class="nt">${esc(x.title)}</span>`;
    const tip = dir === 'prev' ? `Vorheriges Lied: ${x.title}` : `${ctx && ctx.breakBefore ? ctx.breakBefore + ' – danach: ' : 'Nächstes Lied: '}${x.title}`;
    return `<a class="sbtn ${dir}${dup}" href="#/song/${x.id}"${navPos(x)} title="${esc(tip)}">${dir === 'prev' ? `${I.left} ${t}` : `${pause}${sw}${t} ${I.right}`}</a>`;
  };
  const songTop = `${navBtn(prev, 'prev')}
    ${jumpBtn(s)}<a class="stitle${ctx ? ' withctx' : ''}" href="${ctx ? `#/liste/${ctx.list.id}` : '#/'}" title="Zurück zur ${ctx ? 'Setliste' : 'Songliste'}">${ctx ? `<span class="st1"><b>${esc(s.title)}</b></span>` +
      // Aus einer Setliste geöffnet (seit 0.1.74): Zeile unter dem Titel, bleibt beim Scrollen stehen – ◀ ▶ folgen der Setliste
      // Kurz (seit 0.1.75, Wunsch des Nutzers): „Name · Set 2 · 4/16“ – zu lang: nur der Name wird gekürzt, die Position bleibt
      `<span class="sctx"><span class="cn">${esc(ctx.list.name)}</span><span class="cp">${ctx.extra ? ' · Einschub' : `${ctx.setCount > 1 ? ` · Set ${ctx.setNo}` : ''} · ${ctx.songNo}/${ctx.songCount}`}</span></span>` : `<b>${esc(s.title)}</b>`}</a>
    ${navBtn(next, 'next')}${ctx ? setProgress(ctx) : ''}`;

  // Aufbau seit 0.1.82 (Vorbereitung) und 0.1.83 (Bühne): Das Blatt beginnt gleich unter dem Kopf. Nord-Programm in der
  // Notenleiste, Angaben als eine Zeile darunter. Vorbereitung: Nord-Knopf klappt Sounds und Anleitung auf, Seltenes hinter „…“.
  // Bühne: Nord-Programm ist nur Anzeige (nichts zum versehentlichen Antippen), die Sounds stehen als Zeilen unter der Leiste.
  const stage = isStage();
  const facts = `${esc(s.artist)}${s.durationSec ? ' · ' + songDur(s) : ''}${s.bpm ? ` · ${s.bpm} BPM${s.beats && s.beats !== 4 ? ` · ${s.beats}er-Takt` : ''}` : ''}${cleanMood(s.mood) ? ` · ${MOODS[cleanMood(s.mood)]}` : ''}`;
  const traits = s.lead || s.choir || ownDev.length ? `<div class="traits">${vocHtml(s)}${ownDev.length ? `<span class="cdev">${esc(castText(ownDev))}</span>` : ''}</div>` : '';
  const seenTips = new Set();
  const stageSounds = !stage ? '' : `<div class="soundlines nord-only">${(s.parts || []).map((p) => {
    const tip = p.tips && !seenTips.has(p.tips) ? p.tips : '';
    if (tip) seenTips.add(tip);
    return p.summary || tip ? `<div>${s.parts.length > 1 ? `<b class="pn">${esc(p.name)}</b> ` : ''}${esc(p.summary || '')}${tip ? ` <span class="muted">${esc(tip)}</span>` : ''}</div>` : '';
  }).join('')}${s.kawai ? `<div class="muted">Alter Kawai-Sound: <b>${esc(s.kawai)}</b></div>` : ''}</div>`;
  const nordSounds = !stage && s.parts?.length ? `
      ${s.parts.length > 1 ? `<div class="parts">${s.parts.map((p, i) => `<button data-part="${i}" class="${i === ui.part ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>` : ''}
      <div class="summary">${esc(part?.summary || '')}</div>
      ${part?.tips ? `<div class="tips">${esc(part.tips)}</div>` : ''}
      ${part?.steps?.length ? `<div class="row prep-only" style="margin-top:10px">
        <button class="btn" id="guideBtn">${ui.guide ? 'Anleitung schließen' : `Anleitung am Nord (${part.steps.length} Schritte)`}</button>
        ${part.lex ? `<a class="btn ghost" href="#/lexikon/${part.lex}">${I.book} Was ist das für ein Klang?</a>` : ''}</div>` : ''}
      ${ui.guide && part?.steps?.length ? guideHtml(part) : ''}` : '';
  // Heißt das Programm wie der Song (fast immer), reicht der Platz – der Titel steht schon oben (seit 0.1.87)
  const npSame = !s.nordProgram || flat(s.nordProgram) === flat(s.title);
  // Am Handy steht der Nord-Knopf nicht in der festen Leiste (zu wenig Platz), sondern darunter – deshalb zweimal, per CSS
  const npCls = npSame ? ' same' : '';
  const nordBtn = (cls) => stage ? (s.nordSlot || !npSame ? `<span class="nordline nord-only ${cls}${npCls}">
      ${s.nordSlot ? `<span class="slot${s.nordStored ? '' : ' open'}">${esc(s.nordSlot)}</span>` : ''}${npSame ? '' : `<span class="np">${esc(s.nordProgram)}</span>`}</span>` : '')
    : `<button type="button" class="nordline nord-only ${cls}${s.nordSlot ? npCls : ''}" data-nordopen aria-expanded="${!!ui.nordOpen}" title="Nord-Programm – antippen für Sounds und Anleitung">
      ${s.nordSlot ? `<span class="slot${s.nordStored ? '' : ' open'}">${esc(s.nordSlot)}</span>` : ''}<span class="np">${npSame ? 'Nord-Sound' : esc(s.nordProgram)}</span>${ui.nordOpen ? I.up : I.down}</button>`;
  const nordPanel = !stage && ui.nordOpen && !ui.mark ? `<div class="card nordpanel nord-only">
      <div class="nstate small">${s.nordStored ? `<span>${I.check} Auf dem Nord gespeichert</span>` : '<span class="nostore">Noch nicht auf dem Nord gespeichert</span>'}
        <span class="muted">${s.levelOk ? 'Lautstärke abgeglichen' : 'Lautstärke noch nicht abgeglichen'}</span>
        ${s.kawai ? `<span class="muted">Alter Kawai-Sound: <b>${esc(s.kawai)}</b></span>` : ''}</div>
      ${nordSounds || '<p class="muted" style="margin:10px 0 0">Noch kein Sound eingetragen – unter „Song bearbeiten“.</p>'}
    </div>` : '';
  const sheets = s.sheets || [];
  const songMenu = moreMenu(`${listenMenuHtml(s)}
      <button class="btn ghost" id="rehAdd" title="Etwas notieren, das in der Probe noch hakt">${I.todo} Punkt für die Probe</button>
      ${sheet ? `<button class="btn ghost" id="tidyBtn" title="Wiederholte Akkordfolgen in eigene Zeilen, Leerzeile vor jedem Abschnitt">${I.order} Zeilen ordnen</button>` : ''}
      ${clipBtn('clipSheet', s.id, 'btn ghost')}
      ${sheet ? `<a class="btn ghost" id="pdfSong" href="#/pdf/song/${s.id}">${I.doc} Als PDF / drucken</a>` : ''}
      ${sheets.length ? `<div class="mhead">Fassung des Blatts</div>${sheets.map((v) => `<button class="btn ghost ver" data-ver="${esc(v.id)}" aria-pressed="${v === sheet}"><span class="vc">${v === sheet ? I.check : ''}</span><span class="vn">${esc(v.name)}</span></button>`).join('')}` : ''}`);
  const markBtn = !sheet ? '' : `<button class="btn prep-only ${ui.mark ? 'primary' : ''}" id="markBtn" title="Im Blatt ändern">${ui.mark ? I.check + ' Fertig' : I.edit + '<span class="lbl-long"> Im Blatt ändern</span>'}</button>`;

  // Kästen: angepinnter Punkt aus der Probe, Wing, Mein Sound, Umbau – unter der Notenleiste
  const songBoxes = `${pinHtml(s.reh)}${shows('wing') ? `<div class="wingbox">
      <div><div class="lbl">Wing-Snapshot</div><div class="snapval">${s.wingSnap ? esc(s.wingSnap) : '<span class="muted small">nicht eingetragen</span>'}</div></div>
      ${next ? `<div class="snapnext"><div class="lbl">${ctx && ctx.breakBefore ? 'Nach der Pause' : 'Danach'}</div><div><b>${next.wingSnap ? esc(next.wingSnap) : '–'}</b> <span class="muted">${esc(next.title)}</span></div></div>` : ''}
    </div>` : ''}
    ${myOn ? soundBoxHtml(s.mine, state.settings.rig, s.id) : ''}
    ${toInst ? instNextHtml(toInst) : ''}
    ${castNext}`;

  // Tonart auf der Bühne geschützt (seit 0.1.87): − und + erscheinen erst nach einem Tipp auf die Tonart und verschwinden
  // von selbst wieder – ein versehentlicher Tipp hätte den Song sonst dauerhaft transponiert. Am Handy ebenso, dort spart es Platz.
  const keyLock = !ui.mark && (stage || isPhone());
  if (!keyLock) ui.keyOpen = false;
  const keyLabel = `${tr === 0 ? 'Tonart' : (tr > 0 ? '+' : '') + tr}<br><b style="color:var(--chord)">${esc(transposeKey(s.key, tr, notation()) || '–')}</b>`;

  // Aus einer Setliste geöffnet: oben ist „Setlisten“ hinterlegt, nicht „Songs“ (seit 0.1.74)
  shell(ctx ? 'lists' : 'songs', `
    <div class="sheetbar${shows('chords') ? '' : ' nochords'}${ui.mark || ui.barOpen ? '' : ' compact'}">
      ${ui.mark ? '' : nordBtn('inbar')}
      <div class="grp trgrp${keyLock ? ' locked' : ''}${ui.keyOpen ? ' keyopen' : ''}" title="Transponieren"><button id="trDown" title="Halbton tiefer">−</button>${keyLock
        ? `<button id="keyBtn" title="Tonart ändern: antippen, dann − oder +">${keyLabel}</button>` : `<span>${keyLabel}</span>`}<button id="trUp" title="Halbton höher">+</button>${keySemi !== undefined && !ui.mark ? '<button id="toneBtn" class="tonebtn" title="Grundton der Tonart spielen – z. B. als Startton für den Gesang">' + I.note + '</button>' : ''}</div>
      ${capo ? `<span class="badge capobadge" title="Kapodaster aus „Mein Sound“ – das Blatt zeigt die Griffe">Kapo ${capo}${s.key ? `<span${ui.mark ? ' class="lbl-wide"' : ''}> · Griffe ${esc(transposeKey(s.key, tr - capo, notation()))}</span>` : ''}</span>` : ''}
      <div class="grp fsgrp" title="Schriftgröße"><button id="fsDown">A−</button><button id="fsUp">A+</button></div>
      ${sheet && !ui.mark ? `<div class="grp autogrp" title="Automatisch scrollen${s.durationSec ? ` – Liedlänge ${fmtDur(s.durationSec)}` : ` – keine Dauer eingetragen, gerechnet mit ${fmtDur(AUTO_DEFAULT_SEC)}`}">
        <button id="asDown" title="Langsamer scrollen">−</button><button id="asPlay" title="Automatisch scrollen starten/anhalten"></button><button id="asUp" title="Schneller scrollen">+</button></div>` : ''}
      ${ui.mark ? markBtn + undoBtn(sheet) + `<div class="modesw viewsw prep-only" role="group" aria-label="Ansicht beim Ändern">${[['sheet', 'Blatt', 'Akkorde direkt im Blatt antippen'], ['text', 'Text', 'Zeilen als Text mit Akkorden in eckigen Klammern ändern']]
    .map(([v, l, t]) => `<button type="button" class="seg prep${(v === 'sheet') === tapView() ? ' on' : ''}" data-mview="${v}" title="${t}">${l}</button>`).join('')}</div>` : ''}
      ${shows('metro') ? (s.bpm ? `<button class="btn metrobtn ${metroOn(s) ? 'primary' : ''}" id="metroBtn" title="Metronom ein/aus">${I.metro} ${s.bpm}</button>`
        : `<a class="btn ghost prep-only" href="#/bearbeiten/${s.id}" title="Für das Metronom fehlt das Tempo">${I.metro} Tempo fehlt</a>`) : ''}
      ${ui.mark ? '<span class="spacer" style="flex:1"></span>' : ''}
      ${ui.mark ? `<span class="badge prep-only sheetname${capo ? ' lbl-wide' : ''}" title="Fassung: ${esc(sheet.name)}">${esc(sheet.name)}</span>` : ''}
      ${next && !ui.mark ? `<a class="btn nextbtn phone-only" href="#/song/${next.id}"${navPos(next)} title="Nächster Song">${ctx && ctx.breakBefore ? I.pause + ' ' : ''}<span class="nt">${esc(next.title)}</span>${snapBadge(next)}${toInst ? instSwitchMark(toInst) : ''} ${I.right}</a>` : ''}
      ${ui.mark ? '' : `<button type="button" class="btn phone-only barmore${ui.barOpen ? ' on' : ''}" id="barMore" aria-expanded="${!!ui.barOpen}" title="Schriftgröße und Scroll-Tempo" aria-label="Schriftgröße und Scroll-Tempo">${I.sliders}</button>`}
      ${stage || ui.mark ? '' : `<div class="barrow">${sheet ? '<div class="secjump" id="secJump"></div>' : ''}<span class="barbtns">${markBtn}${songMenu}</span></div>`}
      ${metroOn(s) && !metroCfg().bottom ? metroHtml(s.bpm, s.beats || 4, { accent: !!metroCfg().accent }) : ''}
    </div>
    ${ui.mark ? '' : `${nordPanel}
    <div class="infoline">${nordBtn('phone-only')}<div class="facts"><span class="muted">${facts}</span>${traits}${!stage && sheets.length > 1 && sheet ? `<span class="muted small vname" title="Aktive Fassung – umschalten unter „…“">Fassung: ${esc(sheet.name)}</span>` : ''}</div>
      ${stage ? '' : `<button type="button" class="btn ghost rehbtn${hasReh(s.reh) || ui.rehOpen ? '' : ' none'}" id="rehBtn" aria-expanded="${!!ui.rehOpen}" title="Übe-Stand und offene Punkte">${rehBtnHtml(s)}</button>`}
      <a class="btn ghost prep-only" href="#/bearbeiten/${s.id}"><span class="lbl-long">Song bearbeiten</span><span class="lbl-short">Bearbeiten</span> ${I.right}</a></div>
    ${!stage && ui.rehOpen ? '<div class="card rehpanel" id="rehBox"></div>' : ''}
    ${stageSounds}
    ${songBoxes}`}
    ${!ui.mark ? '' : tapView() ? '<div class="notice small prep-only" style="margin-top:8px"><b>Akkord antippen</b>, dann einen Knopf unten (tauschen) oder ein Wort (verschieben). <b>Wort antippen</b>, dann einen Knopf: neuer Akkord. Eine Überschrift öffnet Ablauf und Text. Alles ist sofort gespeichert, dein Original bleibt erhalten.</div>' : '<div class="notice small prep-only" style="margin-top:8px">Tippe auf eine Zeile: Du kannst sie direkt ändern (z. B. einen falschen Akkord) oder davor einen Soundwechsel setzen. Ein Tipp auf einen Wechsel-Balken ändert oder entfernt ihn. Dein Original bleibt erhalten – die Änderungen landen in einer eigenen Version „Arbeitsfassung“.</div>'}
    ${myPlan ? soundBarHtml(myPlan.bar) : ''}
    ${flowBar}
    ${sheet ? '' : `<div class="card stack prep-only clipempty"><b>Noch kein Blatt für diesen Song.</b><div class="row">${clipBtn('clipSong', s.id, 'btn primary')}<a class="btn" href="#/import">${I.import} Leadsheets importieren</a></div><div class="small muted">Aus Tabs &amp; Chords: beim Stück Teilen → „Open with…“ → <b>„Copy“</b>, dann hier „${I.clip} Aus Zwischenablage“.</div></div>`}
    <div class="sheet${ui.mark ? ' marking' : (shows('chords') ? '' : ' nochords')}" id="sheet">${sheet ? renderSheet(sheet.text, { steps: tr - capo, notation: notation(), key: s.key, secExtra, markExtra, expand: !ui.mark, edit: ui.mark && tapView() }) :
      '<p class="muted stage-only" style="font-size:17px">Noch kein Leadsheet.</p>'}</div>
    ${sheet ? '<div class="sheetend" aria-label="Ende des Lieds"><span>Ende</span></div>' : ''}
    ${castNext}
    <div class="songnav">
      ${prev ? `<a class="btn" href="#/song/${prev.id}"${navPos(prev)}>${I.left} ${esc(prev.title)}</a>` : '<span style="flex:1"></span>'}
      ${next ? `<a class="btn" href="#/song/${next.id}"${navPos(next)}>${ctx && ctx.breakBefore ? `<span class="pausehint">${I.pause} ${esc(ctx.breakBefore)} – danach:</span> ` : ''}${toInst ? instSwitchMark(toInst) + ' ' : ''}${esc(next.title)} ${I.right}</a>`
        : (ctx ? '<span class="btn" style="flex:1;opacity:.6">Ende der Liste</span>' : '<span style="flex:1"></span>')}
    </div>
    ${metroOn(s) && metroCfg().bottom ? metroHtml(s.bpm, s.beats || 4, { accent: !!metroCfg().accent, bottom: true }) : ''}`, { songTop });
  document.body.classList.toggle('metro-bottom', metroOn(s) && !!metroCfg().bottom);
  const mel = $('#metro');
  if (mel) startMetro(mel, { key: s.id, bpm: s.bpm, beats: s.beats || 4, accent: !!metroCfg().accent, click: !!metroCfg().click });
  else stopMetro();
  const mtb = $('#metroBtn');
  if (mtb) mtb.onclick = () => { state.settings.metro = { ...metroCfg(), off: !metroCfg().off }; persist(); viewSongKeepScroll(id); };
  app.querySelectorAll('.songnav a[data-pos], .nextbtn[data-pos], .songtop a[data-pos]').forEach((a) => a.addEventListener('click', () => { state.settings.navList = { id: ctx.list.id, pos: +a.dataset.pos }; persist(); }));

  keepAwake(true);
  window.scrollTo(0, 0);

  app.querySelectorAll('[data-part]').forEach((b) => b.onclick = () => { ui.part = +b.dataset.part; ui.step = 0; viewSongKeepScroll(id); });
  // Nord-Knopf: auf- und zuklappen; steht das Blatt schon weiter unten, nach oben zu den Sounds gehen
  app.querySelectorAll('[data-nordopen]').forEach((b) => b.onclick = () => { ui.nordOpen = !ui.nordOpen; if (ui.nordOpen) viewSong(id); else { ui.guide = false; viewSongKeepScroll(id); } });
  // Proben-Begleiter: Knopf klappt den Kasten auf und zu; „Punkt für die Probe“ hinter „…“ springt gleich ins Eingabefeld
  const rb = $('#rehBtn'), rbox = $('#rehBox'), ra = $('#rehAdd');
  if (rb) rb.onclick = () => { ui.rehOpen = !ui.rehOpen; viewSongKeepScroll(id); };
  if (ra) ra.onclick = () => { ui.rehOpen = true; viewSong(id); const f = $('#rehBox [data-new]'); if (f) f.focus(); };
  if (rbox) mountReh(rbox, s, { name: profile().name, mem: (ui.reh = ui.reh || {}), changed: () => {
    persist();
    if (!rbox.isConnected) return;   // inzwischen steht eine andere Ansicht da
    rb.innerHTML = rehBtnHtml(s);
    const old = document.querySelector('.pinline'), pin = pinHtml(s.reh);
    if (old) old.remove();
    if (pin) rbox.insertAdjacentHTML('afterend', pin);
  } });
  // Andere Fassung wählen (nur umschalten, nichts wird verändert oder gelöscht)
  app.querySelectorAll('[data-ver]').forEach((b) => b.onclick = () => {
    if (b.dataset.ver === s.activeSheet) return;
    s.activeSheet = b.dataset.ver; persist(); viewSong(id);
    toast(`Fassung: ${activeSheet(s).name}`, 2000);
  });
  const gb = $('#guideBtn'); if (gb) gb.onclick = () => { ui.guide = !ui.guide; ui.step = 0; viewSongKeepScroll(id); };
  app.querySelectorAll('[data-step]').forEach((li) => li.onclick = () => { ui.step = +li.dataset.step; updateGuide(part); });
  const sp = $('#stPrev'), sn = $('#stNext');
  if (sp) sp.onclick = () => { ui.step = Math.max(0, ui.step - 1); updateGuide(part); };
  if (sn) sn.onclick = () => { ui.step = Math.min(part.steps.length - 1, ui.step + 1); updateGuide(part); };

  const myEd = $('#myEdit'); if (myEd) myEd.addEventListener('click', () => { ui.mineFrom = id; });
  bindJump(s);
  const kb = $('#keyBtn');
  if (kb) kb.onclick = () => { ui.keyOpen = !ui.keyOpen; kb.parentElement.classList.toggle('keyopen', ui.keyOpen); holdKey(); };
  holdKey();
  const bm = $('#barMore');
  if (bm) bm.onclick = () => {
    ui.barOpen = !ui.barOpen;
    bm.classList.toggle('on', ui.barOpen); bm.setAttribute('aria-expanded', ui.barOpen);
    document.querySelector('.sheetbar').classList.toggle('compact', !ui.barOpen);
  };
  // Handy: jede Sound-Zeile nur einzeilig, ein Tipp zeigt den ganzen Text
  const sl = $('.soundlines');
  if (sl) sl.onclick = () => sl.classList.toggle('open');
  $('#trDown').onclick = () => { s.transpose = tr - 1; persist(); viewSongKeepScroll(id); };
  $('#trUp').onclick = () => { s.transpose = tr + 1; persist(); viewSongKeepScroll(id); };
  $('#fsDown').onclick = () => { state.settings.fontSize = Math.max(14, (state.settings.fontSize || 22) - 2); persist(); document.documentElement.style.setProperty('--font', state.settings.fontSize + 'px'); applyColumns(); tidyChordRows(); };
  $('#fsUp').onclick = () => { state.settings.fontSize = Math.min(48, (state.settings.fontSize || 22) + 2); persist(); document.documentElement.style.setProperty('--font', state.settings.fontSize + 'px'); applyColumns(); tidyChordRows(); };
  applyColumns();
  tidyChordRows();

  // Startton (seit 0.1.59): Grundton der klingenden Tonart (mit Transponieren, ohne Kapo)
  const tb2 = $('#toneBtn');
  if (tb2) tb2.onclick = () => playTone((keySemi + tr + 120) % 12);

  // Sprungleiste (seit 0.1.59): ein Knopf pro Abschnitt bzw. Medley-Teil; springt so, dass er unter der Notenleiste steht
  const sj = $('#secJump');
  if (sj) {
    const secs = [...document.querySelectorAll('#sheet .ln.sec, #sheet .ln.medley')];
    if (secs.length < 2) sj.remove();
    else {
      const names = secs.map((el) => [...el.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join('')
        .replace(/^↻\s*/, '').replace(/^[-–—\s]+|[-–—:\s]+$/g, '').trim() || 'Abschnitt');
      const seen = {};
      const labels = names.map((n) => { const k = n.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${n} (${seen[k]})` : n; });
      sj.innerHTML = labels.map((n, i) => `<button type="button" data-sj="${i}">${esc(n)}</button>`).join('');
      sj.querySelectorAll('[data-sj]').forEach((b) => b.onclick = () => {
        const el = secs[+b.dataset.sj], bar = document.querySelector('.sheetbar');
        const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 57;
        stopGlide();
        glide(el.getBoundingClientRect().top - head - (bar ? bar.offsetHeight : 0) - 8);
      });
    }
  }

  // Automatisch scrollen: läuft beim Neuzeichnen desselben Songs weiter, stoppt beim Songwechsel und im Ändern-Modus
  if (autoRunning() && (!autoRunning(s.id) || ui.mark || !sheet)) stopAuto();
  const asPlay = $('#asPlay');
  if (asPlay) {
    const paint = () => {
      const on = autoRunning(s.id);
      // Kleine Überschrift wie beim Transponieren: drei −/+ Gruppen nebeneinander sind sonst nicht zu unterscheiden
      asPlay.innerHTML = `<small>Scrollen</small>${on ? I.pause : I.play} ${rateText(s.scrollRate)}`;
      asPlay.classList.toggle('on', on);
    };
    const opts = () => ({ key: s.id, sec: s.durationSec, rate: s.scrollRate, busy: () => !!glideRaf, onStop: paint });
    const setRate = (dir) => {
      const r = stepRate(s.scrollRate, dir);
      if (r === 1) delete s.scrollRate; else s.scrollRate = r;
      persist();
      setAutoRate(r);
      paint();
    };
    asPlay.onclick = () => { if (autoRunning(s.id)) stopAuto(); else startAuto(opts()); paint(); };
    $('#asDown').onclick = () => setRate(-1);
    $('#asUp').onclick = () => setRate(1);
    // Läuft es schon (gleicher Song neu gezeichnet): Dauer übernehmen und Knopf hier wieder anmelden
    if (autoRunning(s.id)) { setAutoSec(s.durationSec); setAutoRate(cleanRate(s.scrollRate)); setAutoStop(paint); }
    paint();
  }

  // Tippen rechts = weiter, links = zurück (sanft, um ca. zwei Drittel des Bildschirms)
  const sh = $('#sheet');
  const mb = $('#markBtn'); if (mb) mb.onclick = () => { ui.mark = !ui.mark; if (!ui.mark) ui.undo = null; ui.tap = null; viewSongKeepScroll(id); };
  const ub = $('#undoBtn'); if (ub) {
    ub.onpointerdown = (e) => e.preventDefault();   // Feld behält den Fokus, die Tastatur bleibt offen
    // Offenes Feld mit ungespeichertem Text: zuerst nur diesen zurücknehmen, das Feld bleibt offen
    ub.onclick = () => { if (markField && markField.dirty()) markField.reset(); else if (undoMarks(s)) { ui.tap = null; ui.tapRun = false; viewSongKeepScroll(id); } };
  }
  app.querySelectorAll('[data-mview]').forEach((b) => b.onclick = () => {
    if (b.classList.contains('on')) return;
    // Ungespeichertes im offenen Feld nie verlieren
    if (markField && markField.dirty()) { toast('Erst im Feld speichern oder abbrechen.'); return; }
    state.settings.markView = b.dataset.mview; ui.tap = null; persist(); viewSongKeepScroll(id);
  });
  if (ui.mark && tapView()) mountTapBar(s, tr - capo);
  // Zeilen ordnen: Vorschau läuft unter „Bearbeiten“, danach geht es zurück zum Song
  const tb = $('#tidyBtn');
  if (tb) tb.onclick = () => {
    const r = tidyLines(sheet.text);
    if (!r.blanks && !r.splits) { toast('Dieses Blatt ist schon geordnet.'); return; }
    ui.tidyFrom = id;
    location.hash = `#/bearbeiten/${id}`;
  };
  let downX = 0, downY = 0, downT = 0;
  sh.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; downT = Date.now(); });
  sh.addEventListener('pointerup', (e) => {
    if (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10 || Date.now() - downT > 500) return;
    if (e.target.closest('a,button,input,.markbox')) return;
    if (ui.mark) { const ln = e.target.closest('.ln[data-src]'); if (tapView()) tapSheet(s, ln, e); else if (ln) openMarkBox(s, ln); return; }
    const w = window.innerWidth;
    const dy = Math.round(window.innerHeight * 0.66);
    if (e.clientX > w * 0.6) glide(dy);
    else if (e.clientX < w * 0.4) glide(-dy);
  });
}

// ---------- Startton (seit 0.1.59) ----------
// Spielt einen Ton zwischen c' und h' (Halbton 0 = C) etwa 1,5 Sekunden lang, weich ein- und ausgeblendet.
// Web Audio startet auf dem iPad erst nach einem Tippen – der Knopf ist dieses Tippen.
let toneCtx = null;
function playTone(semi) {
  try {
    toneCtx = toneCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (toneCtx.state === 'suspended') toneCtx.resume();
    const f = 261.63 * Math.pow(2, semi / 12), t = toneCtx.currentTime;
    const g = toneCtx.createGain();
    g.connect(toneCtx.destination);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    for (const [mult, vol] of [[1, 1], [2, 0.2]]) {   // Grundton + leise Oktave: klarer als ein reiner Sinus
      const o = toneCtx.createOscillator(), og = toneCtx.createGain();
      o.type = 'triangle'; o.frequency.value = f * mult; og.gain.value = vol;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.7);
    }
  } catch (e) { /* ohne Web Audio: kein Ton, kein Fehler */ }
}

// ---------- Sanftes Blättern ----------
// Eigene Bewegung statt der des Browsers: gleichmäßig langsam, damit das Auge der Zeile folgen kann.
// Tempo in den Einstellungen (pageMs = Dauer einer Blätter-Bewegung in Millisekunden).
const PAGE_SPEEDS = { 700: 'Zügig', 1400: 'Ruhig', 2200: 'Langsam' };
let glideRaf = 0, glideTarget = null, glideGuard = 0;
function stopGlide() { if (glideRaf) cancelAnimationFrame(glideRaf); clearTimeout(glideGuard); glideRaf = 0; glideTarget = null; }
// Wischt man selbst (Finger oder Mausrad), stoppt die Bewegung sofort
window.addEventListener('touchmove', stopGlide, { passive: true });
window.addEventListener('wheel', stopGlide, { passive: true });
window.addEventListener('hashchange', stopGlide);
function glide(dy) {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  // Zweites Tippen während der Bewegung: vom bisherigen Ziel aus weiterrechnen
  const from = window.scrollY;
  const to = Math.max(0, Math.min(max, (glideTarget ?? from) + dy));
  stopGlide();
  if (Math.abs(to - from) < 2) return;
  glideTarget = to;
  const ms = state.settings.pageMs || 1400;
  const t0 = performance.now();
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);   // weich anfahren und abbremsen
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / ms);
    window.scrollTo(0, from + (to - from) * ease(p));
    if (p < 1) glideRaf = requestAnimationFrame(tick); else stopGlide();
  };
  glideRaf = requestAnimationFrame(tick);
  // Sicherheitsnetz: Liefert der Browser keine Bild-Takte, landet die Seite trotzdem am Ziel
  glideGuard = setTimeout(() => { if (glideTarget === to) { window.scrollTo(0, to); stopGlide(); } }, ms + 300);
}

// ---------- Soundwechsel im Leadsheet setzen (nur Vorbereitung) ----------
/**
 * Ändert den Rohtext der aktiven Version. Das Original wird nie überschrieben:
 * Bei der ersten Änderung entsteht eine Kopie „Arbeitsfassung“ (sheet.marks), weitere Änderungen landen in dieser Kopie.
 */
function editMarks(s, change, { merge = false } = {}) {
  let v = activeSheet(s);
  if (!v) return;
  if (!v.marks) {
    v = addSheet(s, `Arbeitsfassung ${fmtDate(new Date().toISOString())}`, v.text, true);
    v.marks = true;
  }
  const lines = v.text.replace(/\r\n?/g, '\n').split('\n');
  change(lines);
  const text = lines.join('\n');
  if (text !== v.text) {
    // Rückgängig (seit 0.1.85): alter Text in den Verlauf, nur Sitzung, höchstens UNDO_MAX Schritte
    if (!ui.undo || ui.undo.song !== s.id || ui.undo.sheet !== v.id) ui.undo = { song: s.id, sheet: v.id, stack: [] };
    if (!merge || !ui.undo.stack.length) ui.undo.stack.push(v.text);   // merge: mehrere ◀ ▶ hintereinander = ein Schritt
    if (ui.undo.stack.length > UNDO_MAX) ui.undo.stack.shift();
  }
  v.text = text;
  persist();
  syncUndo(s);
}

// ---------- Rückgängig im Ändern-Modus (seit 0.1.85) ----------
const UNDO_MAX = 20;
const canUndo = (v) => !!(v && v.marks && ui.undo && ui.undo.sheet === v.id && ui.undo.stack.length);
// Das gerade offene Feld aus openMarkBox(): { dirty(), reset() } – ungespeicherte Eingaben erkennen und verwerfen
let markField = null;
function syncUndo(s) {
  const ub = $('#undoBtn'); if (ub) ub.disabled = !(canUndo(activeSheet(s)) || (markField && markField.dirty()));
}
function undoBtn(v) {
  return `<button class="btn prep-only" id="undoBtn" title="Letzte Änderung zurücknehmen" aria-label="Rückgängig"${canUndo(v) ? '' : ' disabled'}>${I.undo}<span class="lbl-long lbl-wide"> Rückgängig</span></button>`;
}
/** Nimmt die letzte Änderung an der Arbeitsfassung zurück; false, wenn es nichts zurückzunehmen gibt. */
function undoMarks(s) {
  const v = activeSheet(s);
  if (!canUndo(v)) return false;
  v.text = ui.undo.stack.pop();
  persist();
  return true;
}

// ---------- Blatt-Ansicht beim Ändern (seit 0.1.86) ----------
// Akkorde direkt im Blatt antippen; die Rechnung am Rohtext macht js/chordtap.js. settings.markView: 'sheet' | 'text'
// (pro Gerät, fehlt = Blatt). ui.tap = Auswahl: { src, k, armed } = Akkord, { src, pos } = Stelle vor einem Wort.
// armed: Der Akkord wurde selbst angetippt – nur dann verschiebt ihn der nächste Tipp auf ein Wort. Nach Einfügen,
// Tauschen und Verschieben bleibt er für ◀ ▶ und den nächsten Tausch gewählt, wandert aber nicht mehr mit.
const tapView = () => state.settings.markView !== 'text';
const tapText = (s) => sheetLines(s).join('\n');

function mountTapBar(s, steps) {
  const bar = document.createElement('div');
  bar.className = 'tapbar prep-only';
  const flats = prefersFlats(s.key, steps);
  // Beschriftung wie im Blatt (transponiert, deutsch/englisch); eingefügt wird die Schreibweise des Rohtexts
  const pal = chordPalette(activeSheet(s).text, s.key || '');
  const chip = (cls) => (c) => `<button type="button" class="cpchip${cls}" data-tapc="${esc(c)}">${esc(formatChord(c, steps, notation(), flats))}</button>`;
  bar.innerHTML = `<div class="taprow"><span class="taphint" id="tapHint" aria-live="polite"></span>
      <button type="button" class="btn" data-tapn="-1" aria-label="Akkord nach links schieben">${I.left}</button>
      <button type="button" class="btn" data-tapn="1" aria-label="Akkord nach rechts schieben">${I.right}</button>
      <button type="button" class="btn" id="tapDel" aria-label="Akkord löschen">${I.trash}</button>
      <button type="button" class="btn" id="tapText" title="Diese Zeile als Text ändern, Soundwechsel setzen">${I.edit} Als Text</button></div>
    <div class="tapchips">${pal.song.map(chip('')).join('')}${pal.key.map(chip(' key')).join('')}</div>`;
  app.appendChild(bar);
  bar.querySelectorAll('[data-tapc]').forEach((b) => b.onclick = () => {
    const t = ui.tap, c = b.dataset.tapc;
    if (!t) { toast('Erst ein Wort oder einen Akkord antippen.', 2000); return; }
    tapApply(s, t.k === undefined ? insertAt(tapText(s), t, c) : replaceChord(tapText(s), t, c));
  });
  bar.querySelectorAll('[data-tapn]').forEach((b) => b.onclick = () => {
    const r = nudgeChord(tapText(s), ui.tap, +b.dataset.tapn);
    if (r) tapApply(s, r, { merge: !!ui.tapRun, run: true });   // null = Anfang oder Ende der Zeile
  });
  $('#tapDel').onclick = () => tapApply(s, removeChord(tapText(s), ui.tap));
  $('#tapText').onclick = () => {
    const ln = document.querySelector(`#sheet .ln[data-src="${ui.tap.src}"]:not(.sec)`);
    ui.tap = null; paintTap(s);
    if (ln) openMarkBox(s, ln);
  };
  paintTap(s);
}

/** Ergebnis aus js/chordtap.js übernehmen und neu zeichnen; null = abgelehnt, das Blatt bleibt unverändert. */
function tapApply(s, r, { merge = false, run = false } = {}) {
  if (!r) { toast('Das geht hier nur über „Als Text“.', 3000); return; }
  if (r.text !== tapText(s)) editMarks(s, (l) => l.splice(0, l.length, ...r.text.split('\n')), { merge });
  ui.tapRun = run;
  ui.tap = r.sel ? { ...r.sel, armed: false } : null;
  viewSongKeepScroll(s.id);
}

/** Auswahl im Blatt und in der Leiste zeigen (ohne neu zu zeichnen). */
function paintTap(s) {
  document.querySelectorAll('#sheet .tapon, #sheet .taparm, #sheet .tapend').forEach((e) => e.classList.remove('tapon', 'taparm', 'tapend'));
  const t = ui.tap, hint = $('#tapHint');
  if (!hint) return;
  const isC = !!t && t.k !== undefined;
  let name = '';
  if (t) {
    const ln = document.querySelector(`#sheet .ln[data-src="${t.src}"]:not(.sec)`);
    const el = ln && ln.querySelector(isC ? `[data-c="${t.k}"]` : `[data-p="${t.pos}"]`);
    if (el) { el.classList.add('tapon'); if (t.armed) el.classList.add('taparm'); if (isC) name = el.textContent; }
    else if (ln) ln.classList.add('tapend');   // hinter dem letzten Wort
  }
  hint.innerHTML = !t ? 'Akkord oder Wort antippen'
    : !isC ? '<b>Neuer Akkord:</b> Knopf antippen'
      : t.armed ? `<b>${esc(name)}</b> Knopf tauscht, Wort verschiebt` : `<b>${esc(name)}</b> fein schieben oder tauschen`;
  document.querySelectorAll('.tapbar [data-tapn], #tapDel').forEach((b) => { b.disabled = !isC; });
  $('#tapText').disabled = !t;
}

/** Tipp ins Blatt: Akkord wählen, Wort wählen oder den gewählten Akkord dorthin setzen. */
function tapSheet(s, ln, e) {
  if (markField) {   // Textfeld offen (Überschrift, „Als Text“)
    if (markField.dirty()) { toast('Erst im Feld speichern oder abbrechen.'); return; }
    $('#markCancel').click();   // zeichnet neu, wenn unterwegs gespeichert wurde – der Tipp schließt dann nur
    return;
  }
  ui.tapRun = false;
  const set = (t) => { ui.tap = t; paintTap(s); };
  if (!ln || ln.matches('.empty, .tab')) { set(null); return; }
  const src = +ln.dataset.src, raw = tapText(s);
  const m = ln.matches('.pair, .lyr, .chords') ? readLine(raw, src) : null;
  if (!m) { set(null); openMarkBox(s, ln); return; }
  const cur = ui.tap, cEl = e.target.closest('[data-c]');
  if (cEl && isTapChord(chordAt(m, +cEl.dataset.c) || '')) {
    const k = +cEl.dataset.c;
    set(cur && cur.src === src && cur.k === k && cur.armed ? null : { src, k, armed: true });
    return;
  }
  // Nächstes Wort (auch bei einem Tipp zwischen zwei Wörter); rechts vom letzten = Zeilenende
  let pos = 1e9;
  const words = m.kind === 'text' && m.text.trim() ? [...ln.querySelectorAll('[data-p]')] : [];
  if (words.length) {
    const dist = (r) => Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), 3 * Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
    const best = words.map((w) => [dist(w.getBoundingClientRect()), w]).sort((a, b) => a[0] - b[0])[0][1];
    pos = +best.dataset.p;
    // Akkord mitten im Wort: beide Hälften zählen als ein Wort
    if (/\S/.test(m.text[pos] || '')) while (pos > 0 && /\S/.test(m.text[pos - 1])) pos--;
    if (best === words[words.length - 1] && e.clientX > best.getBoundingClientRect().right + 12) pos = 1e9;
  }
  if (m.kind === 'text') pos = Math.min(pos, m.text.length);
  if (cur && cur.armed) { tapApply(s, moveChord(raw, cur, { src, pos })); return; }
  set(cur && cur.src === src && cur.pos === pos ? null : { src, pos });
}

// „Zeilen ändern“ zeigt einen Ausschnitt des Blatts (seit 0.1.39): 2 Zeilen davor, die angetippte und die folgenden
const BLOCK_BEFORE = 2, BLOCK_LINES = 6;
const sheetLines = (s) => activeSheet(s).text.replace(/\r\n?/g, '\n').split('\n');
// Feld schließen; die Blattzeilen, die solange im Feld standen (.inbox), wieder zeigen
function closeMarkBox() {
  markField = null;
  const old = $('#sheet .markbox'); if (old) old.remove();
  document.querySelectorAll('#sheet .inbox, #sheet .infield').forEach((e) => e.classList.remove('inbox', 'infield'));
}

/**
 * Blendet über der angetippten Zeile ein Feld ein: Zeilen direkt ändern (z. B. falscher Akkord),
 * davor einen Soundwechsel setzen oder einen vorhandenen Wechsel ändern/entfernen.
 *
 * Seit 0.1.41 bleibt das Feld beim Weiterschieben mit ▲ ▼ an seinem Platz: Nur der Text im Feld wechselt,
 * die Änderung wird gespeichert, aber das Blatt erst beim Schließen neu gezeichnet. Vorher wurde bei jedem
 * Schritt alles neu gezeichnet, das Feld rutschte eine Zeile tiefer und auf dem iPad unter die Tastatur.
 */
function openMarkBox(s, ln) {
  closeMarkBox();
  const src = +ln.dataset.src, n = +ln.dataset.n || 1;
  const isSwitch = ln.classList.contains('switch');
  const lines = sheetLines(s);
  const cur = isSwitch ? (switchText(lines[src]) || '') : '';
  // Ausschnitt: die Zeile (bei Akkordzeile über Text beide Rohzeilen) mit Nachbarn, zusammen mindestens BLOCK_LINES
  const blk = { start: Math.max(0, Math.min(src - BLOCK_BEFORE, lines.length - BLOCK_LINES)) };   // am Blattende nach oben auffüllen
  blk.end = Math.min(lines.length, Math.max(src + n, blk.start + BLOCK_LINES));
  blk.raw = lines.slice(blk.start, blk.end).join('\n');
  const caretAt = lines.slice(blk.start, src).reduce((a, x) => a + x.length + 1, 0);
  const partChips = (s.parts || []).length > 1 ? s.parts.map((p) => p.name).filter(Boolean) : [];
  const chips = [...partChips, 'Piano AN', 'Piano AUS', 'Orgel AN', 'Orgel AUS', 'Synth AN', 'Synth AUS', 'Rotary schnell', 'Rotary langsam'];
  const switchForm = `
    <div class="small muted">Was musst du tun? Für einen Programmwechsel den Speicherplatz zuerst schreiben, z. B. „M 24 Orgel“. Sonst antippen oder frei eintragen, z. B. „Synth AN“.</div>
    <div class="row">${chips.map((c) => `<span class="chip" data-chip="${esc(c)}">${esc(c)}</span>`).join('')}</div>
    <input type="text" id="markText" value="${esc(cur)}" placeholder="z. B. M 24 Orgel  oder  Synth AN">
    <div class="row"><button class="btn ${isSwitch ? 'primary' : ''}" id="markSet">${isSwitch ? 'Ändern' : 'Wechsel setzen'}</button>
      ${isSwitch ? '<button class="btn danger" id="markDel">' + I.trash + ' Entfernen</button>' : ''}</div>`;
  // Abschnitts-Überschrift angetippt: oben zusätzlich der Ablauf (wer singt, Solo, Effekt) – gehört zum Song,
  // gilt für alle Musiker und geht im Band-Paket mit (seit 0.1.43)
  const secIdx = !isSwitch && ln.classList.contains('sec') ? [...document.querySelectorAll('#sheet .ln.sec')].indexOf(ln) : -1;
  const slot = secIdx >= 0 ? flowSlot(s, secIdx) : null;
  const sug = slot ? flowSuggestions() : null;
  const flowChips = (f) => sug[f].slice(0, 12).map((v) => `<button type="button" class="chip" data-fchip="${f}" data-v="${esc(v)}">${esc(v)}</button>`).join('');
  // Eingeklappt (seit 0.1.76): sonst stünden die Zeilen darunter so tief, dass die Tastatur sie verdeckt.
  // In der Zusammenfassung steht, was schon eingetragen ist.
  const flowNow = slot ? [['voc', I.mic], ['solo', I.star], ['fx', I.fx]].filter(([f]) => slot.row[f]).map(([f, i]) => `${i} ${esc(slot.row[f])}`).join(' · ') : '';
  const flowForm = slot ? `
    <details class="flowedit"><summary><b>Ablauf: ${esc(slot.label)}</b> <span class="small muted">${flowNow || 'noch nichts eingetragen'}</span></summary>
    <div class="stack" style="margin-top:10px">
      <div class="small muted">Wer singt, Solo, Effekt – für alle Musiker, geht im Band-Paket mit.</div>
      ${slot.generic ? `<div class="small muted">Bisher gilt hier „${esc(slot.row.part)}“ für alle ${esc(KIND_NAMES[sectionKey(slot.name).kind] || '')}-Abschnitte. Speichern legt einen eigenen Eintrag für ${esc(slot.label)} an.</div>` : ''}
      ${shows('flow') ? '' : '<div class="small" style="color:var(--review)">Die Anzeige des Ablaufs ist bei dir ausgeschaltet (Einstellungen → Anzeigen).</div>'}
      ${[['voc', I.mic + ' Gesang'], ['solo', I.star + ' Solo'], ['fx', I.fx + ' Effekt / Hinweis']].map(([f, l]) => `
        <label class="flrow"><span>${l}</span><input type="text" data-ff="${f}" list="fl-${f}" value="${esc(slot.row[f] || '')}" autocapitalize="words"></label>
        ${sug[f].length ? `<div class="row flchips">${flowChips(f)}</div>` : ''}`).join('')}
      ${flowLists(sug)}
      <div class="row"><button class="btn primary" id="flowSave">${I.save} Ablauf speichern</button></div>
    </div></details>` : '';
  const box = document.createElement('div');
  box.className = 'markbox card stack';
  box.innerHTML = isSwitch ? `<b>Soundwechsel ändern</b>${switchForm}
    <div class="row"><button class="btn ghost" id="markCancel">Abbrechen</button></div>` : `${flowForm}
    <div class="mhead"><b>Zeilen ändern</b><div class="linechords" id="lineChords"></div>
      <details class="mhelp"><summary>So geht's</summary><div class="small muted">Das Feld zeigt die angetippte Zeile mit ihren Nachbarn. Akkorde stehen in eckigen Klammern vor der Silbe, z. B. <code>[Am]Text [F]weiter</code>. Schneller: Cursor an die Stelle setzen und einen Akkord-Knopf antippen. <b>Akkord austauschen:</b> in der Leiste „Akkorde der Zeile“ den alten Akkord antippen (er wird gelb), dann den neuen Akkord-Knopf – oder ${I.trash} zum Löschen. Steht der Cursor in einem Akkord oder direkt davor oder dahinter, ersetzt der Knopf ihn ebenfalls; was gerade passiert, steht in der Leiste. Die roten Knöpfe (Intro, Verse, Chorus …) setzen einheitliche Abschnitts-Überschriften: Sie füllen eine leere Zeile, ersetzen eine vorhandene Überschrift oder kommen als neue Zeile über die Zeile mit dem Cursor. ${I.left} ${I.right} ${I.up} ${I.down} bewegen den Cursor; am oberen oder unteren Rand übernehmen ${I.up} ${I.down} die Änderung und schieben den Ausschnitt weiter. Eine Zeile im Feld löschen = Zeile löschen, eine zusätzliche Zeile = neue Zeile.</div></details></div>
    <div class="padrow"><div class="chordpad" id="linePad"></div>${cursorPadHtml()}</div>
    <textarea id="lineText" rows="${Math.max(BLOCK_LINES, blk.end - blk.start)}" spellcheck="false" autocapitalize="off" autocorrect="off">${esc(blk.raw)}</textarea>
    <div class="row"><button class="btn primary" id="lineSave">${I.save} Speichern</button><button class="btn ghost" id="markCancel">Abbrechen</button></div>
    <details><summary>${I.swap} Soundwechsel vor dieser Zeile setzen</summary><div class="stack" style="margin-top:10px">${switchForm}</div></details>`;
  // Blattzeilen, die im Feld stehen oder schon standen, sind ausgeblendet. Ihre Nummern (data-src) gelten für den
  // Stand beim Öffnen; delta = wie viele Zeilen seitdem dazugekommen (+) oder weggefallen (−) sind.
  // Geändert wird nur innerhalb [top, bottom) – darüber gelten die alten Nummern, darunter alte Nummer + delta.
  let delta = 0, saved = false, top = blk.start, bottom = blk.end;
  // cls: 'inbox' = ausblenden (Zeilen unter dem Feld), 'infield' = nur blass (Zeilen über dem Feld –
  // ausblenden würde das Feld nach oben ziehen, weg vom Finger und unter die Notenleiste; seit 0.1.42)
  const hideOrig = (a, b, cls = 'inbox') => document.querySelectorAll('#sheet [data-src]').forEach((e) => {
    if (+e.dataset.src >= a && +e.dataset.src < b) e.classList.add(cls);
  });
  if (isSwitch) ln.before(box);
  else {
    // Das Feld nimmt den Platz der Zeilen ein, die es zeigt – sonst stünden sie doppelt da
    const inBlock = [...document.querySelectorAll('#sheet [data-src]')]
      .filter((e) => +e.dataset.src >= blk.start && +e.dataset.src + (+e.dataset.n || 1) <= blk.end);
    (inBlock[0] || ln).before(box);
    inBlock.forEach((e) => e.classList.add('inbox'));
  }
  // Einmal beim Öffnen (noch ohne Tastatur): Das Feld steht immer direkt unter der Notenleiste, egal welche Zeile
  // angetippt wurde (seit 0.1.76, Wunsch des Nutzers) – vorher blieb es an der Zeile, und weiter unten verdeckte
  // die Tastatur das Textfeld; iPadOS schob dann die ganze Seite samt Kopf- und Notenleiste weg.
  // Platz zum Hochschieben gibt es auch bei den letzten Zeilen: .sheet.marking ~ .songnav hat unten 45vh Rand.
  // Ziel = Unterkante der Notenleiste, wenn sie oben festsitzt (am Blattanfang sitzt sie noch tiefer und wandert mit)
  const bar = $('.sheetbar');
  const limit = (bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight : 0) + 8;
  const boxTop = box.getBoundingClientRect().top;
  if (Math.abs(boxTop - limit) > 2) { stopGlide(); window.scrollBy(0, boxTop - limit); }
  const lt = $('#lineText', box);
  let pad = null, lineChords = null;
  if (lt) {
    // Inhalt per value setzen: Im HTML verschluckt <textarea> einen Zeilenumbruch ganz am Anfang – eine Leerzeile
    // oben im Feld galt sonst als gelöscht und verschwand beim ersten ▲ ▼ aus dem Blatt (Fehler bis 0.1.45)
    lt.value = blk.raw;
    // Akkord-Knöpfe: Cursor in die Zeile setzen, Knopf tippen → [Akkord] steht an der Stelle
    pad = mountChordPad($('#linePad', box), lt, { text: () => activeSheet(s).text, key: () => s.key || '' });
    lt.setSelectionRange(caretAt, caretAt);   // Cursor am Anfang der angetippten Zeile
    lt._stIns = { pos: caretAt, val: lt.value };   // beim Öffnen nichts vorwählen: erst ein Tipp wählt einen Akkord
    lineChords = mountLineChords($('#lineChords', box), lt);   // Akkorde der Zeile zum Antippen (seit 0.1.77)
  }
  // Was im Feld steht, ersetzt den Ausschnitt; ein leeres Feld löscht ihn
  const blockText = () => lt.value.replace(/\r\n?/g, '\n');
  const blockLines = (t) => (t.trim() ? t.split('\n') : []);
  /** Feldinhalt ins Blatt übernehmen (Arbeitsfassung), ohne neu zu zeichnen. */
  const commit = () => {
    const t = blockText();
    if (t === blk.raw) return;
    const nl = blockLines(t);
    editMarks(s, (l) => l.splice(blk.start, blk.end - blk.start, ...nl));
    delta += nl.length - (blk.end - blk.start);
    blk.end = blk.start + nl.length;
    blk.raw = nl.join('\n');
    saved = true;
    if (pad) pad.redraw();
  };
  // ▲ ▼ am Rand des Felds: Änderung übernehmen und den Ausschnitt im selben Feld um eine Zeile weiterschieben
  const go = (dir) => {
    const p = lt.selectionStart, col = p - lineStart(lt.value, p);
    commit();
    const L = sheetLines(s);
    let focus;
    if (dir > 0) {
      if (blk.end >= L.length) { lt.focus(); return; }   // Blattende: bleibt
      focus = blk.end;
      blk.end = focus + 1;
      blk.start = Math.max(blk.start, blk.end - BLOCK_LINES);
      // Neu ins Feld gekommene Zeile im Blatt ausblenden (liegt unter allen Änderungen: alte Nummer = neue − delta)
      if (focus - delta >= bottom) { hideOrig(bottom, focus - delta + 1); bottom = focus - delta + 1; }
    } else {
      if (blk.start <= 0) { lt.focus(); return; }   // Blattanfang: bleibt
      focus = blk.start - 1;
      blk.start = focus;
      blk.end = Math.min(blk.end, blk.start + Math.max(BLOCK_LINES, blk.end - blk.start - 1));
      // Liegt über allen Änderungen: alte Nummer = neue. Steht über dem Feld → nur blass, das Feld bleibt stehen
      if (focus < top) { hideOrig(focus, top, 'infield'); top = focus; }
    }
    blk.raw = L.slice(blk.start, blk.end).join('\n');
    lt.value = blk.raw;
    lt.rows = Math.max(BLOCK_LINES, blk.end - blk.start);
    // Cursor in die neue Zeile, möglichst an dieselbe Stelle
    const ls = L.slice(blk.start, focus).reduce((a, x) => a + x.length + 1, 0);
    const q = ls + Math.min(col, L[focus].length);
    lt.focus();
    lt.setSelectionRange(q, q);
    if (lineChords) lineChords.refresh();
  };
  if (lt) mountCursorPad($('.cursorpad', box), lt, { up: () => go(-1), down: () => go(1) });
  // Schließen: Wurde unterwegs schon etwas übernommen, das Blatt neu zeichnen, sonst nur das Feld entfernen
  const finish = () => { if (saved) viewSongKeepScroll(s.id); else { closeMarkBox(); syncUndo(s); } };
  // Für „Rückgängig“ (seit 0.1.85): Zeilen gegenüber blk.raw, Soundwechsel und Ablauf gegenüber dem Wert beim Öffnen
  const inputs = [...box.querySelectorAll('input[type=text]')];
  markField = {
    dirty: () => (!!lt && blockText() !== blk.raw) || inputs.some((x) => x.value !== x.defaultValue),
    reset: () => {
      inputs.forEach((x) => { x.value = x.defaultValue; });
      if (lt && blockText() !== blk.raw) {
        const p = Math.min(lt.selectionStart, blk.raw.length);
        lt.value = blk.raw;
        lt.setSelectionRange(p, p);
        lt._stIns = { pos: p, val: lt.value };   // nichts vorwählen, wie beim Öffnen
        if (lineChords) lineChords.refresh();
        if (pad) pad.redraw();
      }
      syncUndo(s);
    },
  };
  box.addEventListener('input', () => syncUndo(s));
  box.addEventListener('click', () => syncUndo(s));   // Vorschläge füllen Felder ohne Eingabe-Ereignis
  syncUndo(s);
  const done = (change) => { editMarks(s, change); viewSongKeepScroll(s.id); };
  const inp = $('#markText', box);
  box.querySelectorAll('[data-chip]').forEach((c) => c.onclick = () => {
    inp.value = inp.value.trim() ? `${inp.value.trim()}, ${c.dataset.chip}` : c.dataset.chip;
  });
  $('#markCancel', box).onclick = finish;
  $('#markSet', box).onclick = () => {
    const t = inp.value.trim();
    if (!t) { inp.focus(); return; }
    if (isSwitch) { done((l) => { l[src] = switchLine(t); }); return; }
    // Vor der Zeile, in der der Cursor steht – vorher die Änderungen im Feld übernehmen
    const line = lt.value.slice(0, lt.selectionStart).split('\n').length - 1;
    commit();
    done((l) => l.splice(blk.start + Math.min(line, blk.end - blk.start), 0, switchLine(t)));
  };
  const del = $('#markDel', box);
  if (del) del.onclick = () => done((l) => l.splice(src, 1));
  const save = $('#lineSave', box);
  if (save) save.onclick = () => { commit(); finish(); };   // nichts geändert → keine neue Version
  // Ablauf: Vorschlag antippen → ins Feld (bei Gesang mit „+“ an vorhandene Namen anhängen)
  box.querySelectorAll('[data-fchip]').forEach((c) => c.onclick = () => {
    const inpF = $(`.flowedit input[data-ff="${c.dataset.fchip}"]`, box);
    const v = c.dataset.v, cur = inpF.value.trim();
    if (cur.split(/\s*\+\s*/).includes(v)) return;
    inpF.value = c.dataset.fchip === 'voc' && cur ? `${cur} + ${v}` : v;
  });
  const fs = $('#flowSave', box);
  if (fs) fs.onclick = () => {
    const vals = {};
    box.querySelectorAll('.flowedit input[data-ff]').forEach((x) => { vals[x.dataset.ff] = x.value.trim(); });
    const empty = !vals.voc && !vals.solo && !vals.fx;
    if (lt) commit();   // Änderungen an den Zeilen nicht verlieren
    s.flow = Array.isArray(s.flow) ? s.flow : [];
    if (slot.idx >= 0 && !slot.generic) {
      if (empty) s.flow.splice(slot.idx, 1); else Object.assign(s.flow[slot.idx], vals);
    } else if (!empty || slot.generic) {
      s.flow.push({ part: slot.label, ...vals });   // eigener Eintrag nur für diesen Abschnitt (leer = hier nichts)
    }
    persist();
    viewSongKeepScroll(s.id);
    toast(`Ablauf für ${slot.label} gespeichert`);
  };
}

function viewSongKeepScroll(id) {
  const y = window.scrollY;
  viewSong(id);
  window.scrollTo(0, y);
}

/** Eindeutige Angabe zu einem Schritt: Reglerstellung mit Skala, LED-Auswahl oder Zugriegel. */
function stepHint(x) {
  if (x.drawbars) {
    return `Zugriegel von links nach rechts: ${String(x.drawbars).split('').join(' ')} · Skala 0–8 (0 = ganz hineingeschoben, 8 = ganz herausgezogen)`;
  }
  // Maßgeblich ist der Wert im Display des Nord – der wird gespeichert, nicht die Knopfstellung.
  if (x.disp) return `Im Display: ${x.disp}`;
  // Zeit, Frequenz und Lautstärke zeigt das Display in ms/s, Hz und dB – ohne gemessenen Wert lieber nichts behaupten.
  if (typeof x.val === 'number' && !/^(syn-attack|syn-decay|syn-release|syn-freq)$|-level$/.test(x.c)) {
    return `Im Display: ${String(x.val).replace('.', ',')} (Skala 0–10)`;
  }
  if (x.sel) return `Auswahl: Die LED bei „${x.sel}“ muss leuchten`;
  return '';
}

function guideHtml(part) {
  const st = part.steps[ui.step] || part.steps[0];
  const hint = (x) => { const h = stepHint(x); return h ? `<div class="hint">${esc(h)}</div>` : ''; };
  return `<div class="guide card">
    <div class="small muted" style="margin-bottom:8px">Bei Drehreglern zählt immer der <b>Wert im Display</b> des Nord – er wird gespeichert, nicht die Stellung des Knopfs. Dreh den Regler, bis der gelb angegebene Wert im Display steht. Der Zeiger in der Skizze zeigt nur die ungefähre Richtung.</div>
    <div class="small muted" style="margin-bottom:8px"><b>Lautstärke:</b> MASTER LEVEL bleibt immer auf der festen Stellung${state.settings.nordMaster ? ` (${esc(state.settings.nordMaster)})` : ''}. Die dB-Werte bei LEVEL sind Startwerte – vor dem Speichern mit dem Referenz-Sound${state.settings.nordRef ? ` (${esc(state.settings.nordRef)})` : ''} vergleichen und am LEVEL der Sektion nachregeln, bis es gleich laut wirkt.</div>
    <div class="mapwrap">
      <div id="map">${renderPanel(st.s, st)}</div>
      <div class="mapnav"><button class="btn" id="stPrev" aria-label="Schritt zurück">${I.left}</button><span class="pos" id="stPos">Schritt ${ui.step + 1} von ${part.steps.length} · ${esc(SECTIONS[st.s]?.name || '')}</span><button class="btn" id="stNext" aria-label="Nächster Schritt">${I.right}</button></div>
    </div>
    <ol class="steps">${part.steps.map((x, i) => `<li data-step="${i}" class="${i === ui.step ? 'on' : ''}"><div><div class="sec">${esc(SECTIONS[x.s]?.name || '')}</div>${esc(x.t)}${hint(x)}</div></li>`).join('')}</ol>
  </div>`;
}

function updateGuide(part) {
  const st = part.steps[ui.step];
  $('#map').innerHTML = renderPanel(st.s, st);
  $('#stPos').textContent = `Schritt ${ui.step + 1} von ${part.steps.length} · ${SECTIONS[st.s]?.name || ''}`;
  app.querySelectorAll('[data-step]').forEach((li) => li.classList.toggle('on', +li.dataset.step === ui.step));
}

// ---------- Song bearbeiten ----------
// ---------- Ablauf eines Songs (wer singt, Solos, Effekte) bearbeiten ----------
const FLOW_HINTS = {
  part: ['Intro', 'Strophe 1', 'Strophe 2', 'Strophe 3', 'Pre-Chorus', 'Refrain', 'Bridge', 'Solo', 'Outro'],
  voc: [],   // keine echten Namen im Code (öffentliches Repo) – Vorschläge kommen aus Profil und Songs
  solo: ['Gitarre', 'Keys', 'Bass', 'Schlagzeug'],
  fx: ['Hall', 'Delay'],
};
const FLOW_COLS = [['part', 'Teil'], ['voc', 'Gesang'], ['solo', 'Solo'], ['fx', 'Effekt / Hinweis']];

/** Vorschläge je Ablauf-Feld: feste Wörter, eigener Name aus dem Profil, alles schon in Songs Eingetragene. */
function flowSuggestions() {
  const used = state.songs.flatMap((x) => cleanFlow(x.flow));
  const out = {};
  for (const [f] of FLOW_COLS) {
    const own = f === 'voc' && profile().name ? [profile().name.trim()] : [];   // eigener Name aus dem Profil
    out[f] = [...new Set([...FLOW_HINTS[f], ...own, ...used.map((r) => r[f]).filter(Boolean)])];
  }
  return out;
}
const flowLists = (sug) => FLOW_COLS.map(([f]) => `<datalist id="fl-${f}">${sug[f].map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`).join('');

/**
 * Ablauf an der i-ten Abschnitts-Überschrift des aktiven Blatts (seit 0.1.43, „✎ Im Blatt ändern“):
 *  label   – Name für einen eigenen Eintrag genau dieses Abschnitts („Chorus 2“; einziger Abschnitt seiner Art: „Intro“)
 *  idx     – Index in song.flow des Eintrags, der hier gilt (−1 = keiner)
 *  generic – der Eintrag gilt für mehrere Abschnitte („Chorus“ für alle Refrains) → beim Speichern eigenen anlegen
 */
function flowSlot(s, i) {
  const names = sectionNames(activeSheet(s).text);
  const name = (names[i] || '').trim();
  const k = sectionKey(name);
  let label = name, sameKind = 1;
  if (k.kind) {
    sameKind = names.filter((x) => sectionKey(x).kind === k.kind).length;
    const n = k.n || names.slice(0, i + 1).filter((x) => sectionKey(x).kind === k.kind).length;
    label = sameKind > 1 || k.n ? `${KIND_NAMES[k.kind]} ${n}` : KIND_NAMES[k.kind];
  }
  const raw = Array.isArray(s.flow) ? s.flow : [];
  const nz = raw.map((r, j) => j).filter((j) => cleanFlow([raw[j]]).length);   // Rohindex je bereinigter Zeile
  const rows = cleanFlow(raw);
  const hit = matchRows(rows.map((r) => r.part), names.map((text) => ({ text }))).get(i);
  if (hit === undefined) return { name, label, idx: -1, row: { voc: '', solo: '', fx: '' }, generic: false };
  const generic = k.kind ? sectionKey(rows[hit].part).n === null && sameKind > 1 : false;
  return { name, label, idx: nz[hit], row: rows[hit], generic };
}

function flowEditHtml(s, sheet) {
  const rows = Array.isArray(s.flow) ? s.flow : [];
  // Vorschläge: feste Namen plus alles, was in anderen Songs schon eingetragen ist
  const lists = flowLists(flowSuggestions());
  return `
    ${foldOpen('e-flow', 'Ablauf', () => { const n = cleanFlow(s.flow).length; return n ? plural(n, 'Zeile', 'Zeilen') : 'noch leer'; })}
    <p class="small muted" style="margin-top:0">Wer singt wo, wo sind Solos, was braucht der Mischer. Gilt für alle Blätter dieses Songs und geht im Band-Paket mit. In der Song-Ansicht erscheint es klein an den passenden Abschnitten (z. B. „Strophe 2“ auch bei „Verse 2“), sonst als Leiste über dem Blatt.</p>
    <div class="card stack">
      ${rows.length ? `<div class="flowed flowhead small muted">${FLOW_COLS.map(([, l]) => `<span>${l}</span>`).join('')}<span></span></div>` : ''}
      ${rows.map((r, i) => `<div class="flowed">${FLOW_COLS.map(([f, l]) => `<input type="text" data-fl="${i}" data-ff="${f}" list="fl-${f}" value="${esc(r[f] || '')}" placeholder="${f === 'fx' ? 'Effekt' : l}" aria-label="${l}">`).join('')}
        <button class="btn ghost" data-delflow="${i}" title="Zeile entfernen">${I.close}</button></div>`).join('')}
      ${lists}
      <div class="row"><button class="btn" id="addFlow">+ Zeile</button>
        ${sheet && sectionNames(sheet.text).length ? '<button class="btn" id="flowFromSheet">Abschnitte aus dem Blatt übernehmen</button>' : ''}</div>
    </div>
    ${FOLD_END}`;
}

// ---------- Besetzung (seit 0.1.48): Stamm-Besetzung in den Einstellungen, Abweichungen pro Song ----------
function castSuggestions() {
  const lineup = cleanCast(state.settings.lineup);
  const used = state.songs.flatMap((x) => cleanCast(x.cast));
  return {
    who: [...new Set([...lineup.map((r) => r.who), ...used.map((r) => r.who)])],
    plays: [...new Set([...PLAYS_HINTS, ...lineup.map((r) => r.plays), ...used.map((r) => r.plays)].filter(Boolean))],
  };
}
/**
 * Zeilen „Wer · spielt“ zum Bearbeiten. rows ist das gespeicherte Feld (darf leere Zeilen enthalten).
 * withOff (nur beim Song, seit 0.1.49): oben „Wer spielt mit?“ – ein Schalter pro Musiker. Wer abgeschaltet ist,
 * steht nicht in den Zeilen; ein vorher eingetragenes Instrument bleibt gespeichert und gilt beim Wiedereinschalten.
 */
function castEditHtml(rows, { add, who, plays, withOff = false }) {
  const sug = castSuggestions();
  const names = withOff ? [...new Map([...cleanCast(state.settings.lineup), ...cleanCast(rows)].map((r) => [r.who.toLowerCase(), r.who])).values()] : [];
  const offOf = (name) => rows.some((r) => r && (r.who || '').trim().toLowerCase() === name.toLowerCase() && isOff(r));
  const offRow = withOff ? `<div><b>Wer spielt mit?</b> <span class="small muted">(Tippen schaltet aus und wieder an)</span>
      <div class="row" style="margin-top:6px">${names.length ? names.map((n) => `<span class="chip castchip ${offOf(n) ? 'off' : 'on'}" data-castoff="${esc(n)}">${offOf(n) ? '' : I.check + ' '}${esc(n)}</span>`).join('')
        : '<span class="small muted">Erst die Stamm-Besetzung festlegen, dann stehen hier alle Musiker.</span>'}</div></div>` : '';
  return `<div class="stack" id="castBox">${offRow}
    ${rows.map((r, i) => (withOff && isOff(r) ? '' : `<div class="casted">
      <input type="text" data-cast="${i}" data-cf="who" list="cs-who" value="${esc(r.who || '')}" placeholder="${esc(who)}" aria-label="Wer">
      <input type="text" data-cast="${i}" data-cf="plays" list="cs-plays" value="${esc(r.plays || '')}" placeholder="${esc(plays)}" aria-label="spielt">
      <button class="btn ghost" data-delcast="${i}" title="Zeile entfernen">${I.close}</button></div>`)).join('')}
    <datalist id="cs-who">${sug.who.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
    <datalist id="cs-plays">${sug.plays.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
    <div class="row"><button class="btn" id="addCast">${add}</button></div>
  </div>`;
}
/** arr() liefert das Feld (legt es bei Bedarf an), redraw() zeichnet die Ansicht neu. */
function bindCastEdit(arr, redraw) {
  app.querySelectorAll('[data-cast]').forEach((el) => el.onchange = () => {
    const r = arr()[+el.dataset.cast];
    if (r) { r[el.dataset.cf] = el.value.trim(); persist(); }
  });
  app.querySelectorAll('[data-delcast]').forEach((b) => b.onclick = () => { arr().splice(+b.dataset.delcast, 1); persist(); redraw(); });
  // „Wer spielt mit?“: abschalten = Eintrag mit off, einschalten = off weg (ohne Instrument fällt die Zeile ganz weg)
  app.querySelectorAll('[data-castoff]').forEach((c) => c.onclick = () => {
    const a = arr(), name = c.dataset.castoff;
    const i = a.findIndex((r) => r && (r.who || '').trim().toLowerCase() === name.toLowerCase());
    const r = a[i];
    if (!r) a.push({ who: name, plays: '', off: true });
    else if (!isOff(r)) r.off = true;
    else {
      delete r.off;
      if (offText(r.plays)) r.plays = '';   // alter Text „spielt nicht“ aus 0.1.48
      if (!r.plays) a.splice(i, 1);
    }
    persist(); redraw();
  });
  const add = $('#addCast');
  if (add) add.onclick = () => {
    arr().push({ who: '', plays: '' }); persist(); redraw();
    const last = [...app.querySelectorAll('[data-cf="who"]')].pop();
    if (last) last.focus();
  };
}
/** Vorschläge für den Lead-Gesang: Namen aus dem Ablauf dieses Songs zuerst, dann eigener Name und alles schon Eingetragene. */
function leadSuggestions(s) {
  const fromFlow = [...new Set(cleanFlow(s.flow).map((r) => (r.voc || '').trim()).filter(Boolean))];
  const own = profile().name ? [profile().name.trim()] : [];
  return { guess: fromFlow.join(' & '), all: [...new Set([...(fromFlow.length > 1 ? [fromFlow.join(' & ')] : []), ...fromFlow, ...own,
    ...state.songs.flatMap((x) => [(x.lead || '').trim(), (x.choir || '').trim()]).filter(Boolean)])] };
}

function bindFlowEdit(s, sheet, redraw) {
  app.querySelectorAll('[data-fl]').forEach((el) => el.onchange = () => {
    const r = s.flow[+el.dataset.fl];
    if (r) { r[el.dataset.ff] = el.value.trim(); persist(); }
  });
  app.querySelectorAll('[data-delflow]').forEach((b) => b.onclick = () => { s.flow.splice(+b.dataset.delflow, 1); persist(); redraw(); });
  $('#addFlow').onclick = () => { s.flow = Array.isArray(s.flow) ? s.flow : []; s.flow.push({ part: '', voc: '', solo: '', fx: '' }); persist(); redraw(); };
  const fs = $('#flowFromSheet');
  if (fs) fs.onclick = () => {
    s.flow = Array.isArray(s.flow) ? s.flow : [];
    // gleiche Bedeutung zählt als vorhanden: „Verse 1“ = „Strophe 1“, „Chorus“ = „Refrain“
    const keyOf = (t) => { const k = sectionKey(t); return k.kind ? `${k.kind}:${k.n || ''}` : `=${k.plain}`; };
    const have = new Set(s.flow.map((r) => keyOf(r.part)));
    let n = 0;
    for (const name of sectionNames(sheet.text)) {
      const k = keyOf(name);
      if (have.has(k)) continue;
      have.add(k);
      s.flow.push({ part: name.trim(), voc: '', solo: '', fx: '' });
      n++;
    }
    persist(); toast(n ? `${n} Abschnitte übernommen` : 'Alle Abschnitte sind schon da'); redraw();
  };
}

/** Nord-Platz einheitlich: „m23“, „M  23“ → „M 23“. Anderes bleibt, wie es ist (nur Großbuchstaben, einfache Leerzeichen). */
const normSlot = (v) => String(v || '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/^([A-Z])\s?(\d{1,2})$/, '$1 $2');

function viewEdit(id) {
  const s = getSong(id);
  if (!s) { location.hash = '#/'; return; }
  const sheet = activeSheet(s);
  const lexOpts = (cur) => `<option value="">–</option>` + LEXICON.map((l) => `<option value="${l.id}" ${l.id === cur ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  const secOpts = (cur) => Object.entries(SECTIONS).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  const ctlOpts = (sec, cur) => controlsOf(sec).map((c) => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.label)}</option>`).join('');
  const stepVal = (x) => x.drawbars ?? x.val ?? x.sel ?? '';
  const custom = (s.tags || []).filter((t) => !TAGS.includes(t));
  const lead = leadSuggestions(s);
  const lineup = cleanCast(state.settings.lineup);
  // Aus „Fehlende Angaben“ einer Setliste gekommen → zurück zur Liste, sonst zum Song
  const backHash = ui.backTo && ui.backTo.id === id ? ui.backTo.hash : `#/song/${s.id}`;

  if (ui.mineFrom === id) setFold('e-mine', true);
  if (ui.tidyFrom === id) setFold('e-sheets', true);
  const wingField = `<label class="f"><span>Wing-Snapshot (Mischpult, z. B. 12 oder Name)</span><input type="text" id="f-wing" value="${esc(s.wingSnap || '')}" placeholder="z. B. 12"></label>`;
  const listenN = () => cleanListen(s.listen).length;
  shell('songs', `
    <div class="row"><a class="btn ghost" href="${backHash}">${I.left} Zurück</a><span style="flex:1"></span>
      <button class="btn danger" id="del">${I.trash} Song löschen</button></div>
    <h1>Song bearbeiten</h1>
    <div class="card stack">
      <div class="grid2">
        <label class="f"><span>Titel</span><input type="text" id="f-title" value="${esc(s.title)}"></label>
        <label class="f"><span>Interpret</span><input type="text" id="f-artist" value="${esc(s.artist)}"></label>
        <label class="f"><span>Tonart (z. B. Am, F#, H)</span><input type="text" id="f-key" value="${esc(s.key)}"></label>
        <label class="f"><span>Songnummer (zum Zurufen in der Band)</span><input type="number" inputmode="numeric" min="1" max="9999" id="f-no" value="${s.no || ''}" placeholder="${state.settings.numbering ? 'z. B. ' + nextNo() : 'kommt über ein Paket'}"></label>
        <label class="f"><span>Dauer (mm:ss)${s.durGuess && s.durationSec ? ' – Schätzwert der App' : ''}</span><input type="text" id="f-dur" value="${esc(fmtDur(s.durationSec))}" placeholder="3:45"></label>
        <label class="f"><span>Tempo (BPM = Schläge pro Minute)</span><input type="number" inputmode="numeric" min="30" max="300" id="f-bpm" value="${s.bpm || ''}" placeholder="z. B. 120"></label>
        <label class="f"><span>Taktart (Schläge pro Takt)</span><select id="f-beats">${[2, 3, 4, 5, 6, 7, 9, 12].map((n) => `<option value="${n}" ${(s.beats || 4) === n ? 'selected' : ''}>${n}${n === 4 ? ' (Standard)' : ''}</option>`).join('')}</select></label>
        <label class="f"><span>Stimmung (für die Setliste)</span><select id="f-mood"><option value="">– noch nicht eingeordnet</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${cleanMood(s.mood) === n ? 'selected' : ''}>${n} – ${MOODS[n]}</option>`).join('')}</select></label>
        <label class="f"><span>Lead-Gesang (wer singt die Hauptstimme)</span><input type="text" id="f-lead" list="lead-list" value="${esc(s.lead || '')}" placeholder="${esc(lead.guess ? `aus dem Ablauf: ${lead.guess}` : 'Name, bei Duett z. B. „A & B“')}"></label>
        <datalist id="lead-list">${lead.all.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
        <label class="f"><span>Chor / zweite Stimme (wer mehrstimmig mitsingt)</span><input type="text" id="f-choir" list="lead-list" value="${esc(s.choir || '')}" placeholder="leer = niemand, mehrere mit Komma"></label>
        ${shows('wing') ? wingField : ''}
      </div>
    </div>

    ${foldOpen('e-sheets', 'Leadsheet-Versionen', () => { const v = activeSheet(s); return v ? `${plural(s.sheets.length, 'Fassung', 'Fassungen')} · aktiv: ${esc(v.name)}` : 'noch kein Blatt'; }, { open: !sheet })}
    <p class="small muted">Das Original bleibt immer erhalten. Jede Änderung wird als neue Version gespeichert; du wählst, welche auf der Bühne erscheint.</p>
    <div class="card tablelike">${(s.sheets || []).map((v) => `
      <div><input type="radio" name="act" value="${v.id}" ${sheet && v.id === sheet.id ? 'checked' : ''} style="width:22px;height:22px;margin-top:10px">
        <div style="flex:1"><b>${esc(v.name)}</b><div class="small muted">${fmtDate(v.created)}</div></div>
        <button class="btn" data-editsheet="${v.id}">${I.edit} Als neue Version bearbeiten</button>
        <button class="btn ghost danger" data-delsheet="${v.id}" aria-label="Version löschen">${I.close}</button></div>`).join('') || '<div class="muted">Noch keine Version.</div>'}
    </div>
    <div id="sheetEditor"></div>
    <div class="row" style="margin-top:10px">
      ${sheet ? '<button class="btn" id="tidySheet" title="Wiederholte Akkordfolgen in eigene Zeilen, Leerzeile vor jedem Abschnitt">' + I.order + ' Zeilen ordnen</button>' : ''}
      ${clipBtn('clipEdit', s.id)}
      <button class="btn" id="pasteSheet">${I.import} Leadsheet einfügen</button>
      ${sheet ? '<button class="btn" id="exportSheet">' + I.doc + ' Als ChordPro exportieren</button>' : ''}
    </div>
    ${FOLD_END}

    ${flowEditHtml(s, sheet)}

    ${foldOpen('e-cast', 'Besetzung', () => { const n = cleanCast(s.cast).length; return n ? plural(n, 'Abweichung', 'Abweichungen') : 'wie sonst'; })}
    <p class="small muted" style="margin-top:0">Nur eintragen, was bei diesem Song <b>anders</b> ist als sonst – wer nicht mitspielt (reduzierte Besetzung), wer ans Keyboard wechselt oder wer umstimmen muss („Akustik, Drop D“). Die Setliste zeigt dann, wo sich zwischen zwei Songs etwas ändert. Geht im Band-Paket mit.</p>
    <div class="card stack">
      <div class="small"><span class="muted">Stamm-Besetzung:</span> ${lineup.length ? esc(castText(lineup)) : '<span class="muted">noch nicht festgelegt</span>'} · <a href="#/einstellungen" id="toLineup">${lineup.length ? 'ändern' : 'festlegen'}</a></div>
      ${castEditHtml(Array.isArray(s.cast) ? s.cast : [], { add: '+ Anderes Instrument', who: 'Wer (Name oder Rolle)', plays: 'spielt hier (z. B. Keyboard, Drop D)', withOff: true })}
    </div>
    ${FOLD_END}

    ${shows('mine') ? `${foldOpen('e-mine', 'Mein Sound', () => (hasMine(s.mine) ? 'eingetragen' : 'noch leer'), { id: 'myHead' })}<div class="stack" id="mySong"></div>${FOLD_END}` : ''}

    ${foldOpen('e-nord', 'Nord-Programm', () => [esc(s.nordSlot || ''), s.nordStored ? 'gespeichert' : 'noch nicht gespeichert'].filter(Boolean).join(' · '))}
    <div class="card stack">
      <div class="grid2">
        <label class="f"><span>Programmname auf dem Nord</span><input type="text" id="f-nord" value="${esc(s.nordProgram)}"></label>
        <label class="f"><span>Speicherplatz auf dem Nord (z. B. M 23)</span><input type="text" id="f-slot" value="${esc(s.nordSlot || '')}" placeholder="M 23"><span class="slothint" id="slotHint" hidden></span></label>
        <label class="f"><span>Alter Kawai-Sound</span><input type="text" id="f-kawai" value="${esc(s.kawai)}"></label>
      </div>
      <label class="row"><input type="checkbox" id="f-stored" ${s.nordStored ? 'checked' : ''} style="width:22px;height:22px"> Programm ist auf dem Nord gespeichert</label>
      <label class="row"><input type="checkbox" id="f-level" ${s.levelOk ? 'checked' : ''} style="width:22px;height:22px"> Lautstärke mit dem Referenz-Sound abgeglichen</label>
    </div>
    ${FOLD_END}

    ${foldOpen('e-parts', 'Sounds und Anleitung', () => ((s.parts || []).length ? plural(s.parts.length, 'Sound-Teil', 'Sound-Teile') : 'noch leer'))}
    ${(s.parts || []).map((p, pi) => `
      <div class="card stack" style="margin-bottom:12px">
        <div class="grid2">
          <label class="f"><span>Teil</span><input type="text" data-p="${pi}" data-f="name" value="${esc(p.name)}"></label>
          <label class="f"><span>Klang (Lexikon)</span><select data-p="${pi}" data-f="lex">${lexOpts(p.lex)}</select></label>
        </div>
        <label class="f"><span>Kurzbeschreibung</span><input type="text" data-p="${pi}" data-f="summary" value="${esc(p.summary)}"></label>
        <label class="f"><span>Tipp</span><input type="text" data-p="${pi}" data-f="tips" value="${esc(p.tips)}"></label>
        <details><summary class="small muted">Anleitungsschritte (${p.steps?.length || 0})</summary>
          <div style="margin-top:10px">${(p.steps || []).map((x, si) => `
            <div class="steped">
              <select data-p="${pi}" data-s="${si}" data-sf="s">${secOpts(x.s)}</select>
              <select data-p="${pi}" data-s="${si}" data-sf="c">${ctlOpts(x.s, Array.isArray(x.c) ? x.c[0] : x.c)}</select>
              <input type="text" data-p="${pi}" data-s="${si}" data-sf="v" value="${esc(stepVal(x))}" placeholder="Wert (z. B. 3, B3, 888000000)">
              <button class="btn ghost" data-delstep="${pi}:${si}" aria-label="Schritt entfernen">${I.close}</button>
              <input class="w" type="text" data-p="${pi}" data-s="${si}" data-sf="t" value="${esc(x.t)}">
            </div>`).join('')}
            <button class="btn" data-addstep="${pi}">+ Schritt</button>
          </div></details>
        <div class="row"><button class="btn danger ghost" data-delpart="${pi}">${I.trash} Teil entfernen</button></div>
      </div>`).join('')}
    <button class="btn" id="addPart">+ Sound-Teil (z. B. Refrain)</button>
    ${FOLD_END}

    ${foldOpen('e-more', 'Schlagworte, Notizen, Hörbeispiel', () => [(s.tags || []).length ? plural(s.tags.length, 'Schlagwort', 'Schlagworte') : '', s.notes ? 'Notiz' : '', listenN() ? plural(listenN(), 'Hörbeispiel', 'Hörbeispiele') : ''].filter(Boolean).join(' · '))}
    <div class="card stack">
      <div><div class="small muted" style="margin-bottom:6px">Schlagworte</div>
        <div class="row">${[...TAGS, ...custom].map((t) => `<span class="chip ${s.tags?.includes(t) ? 'on' : ''}" data-tag="${esc(t)}">${esc(t)}</span>`).join('')}
        <input type="text" id="f-newtag" placeholder="+ eigenes Schlagwort" style="width:200px"></div></div>
      <label class="f"><span>Notizen</span><input type="text" id="f-notes" value="${esc(s.notes)}"></label>
      <div><div class="small muted" style="margin-bottom:6px">Hörbeispiel – nach dieser Aufnahme spielt ihr. Link zu Spotify, YouTube oder Apple Music (in der App: Teilen → Link kopieren). Geht im Band-Paket mit.</div>
        <div class="stack listenedit">${cleanListen(s.listen).map((u, i) => `
          <div class="row"><span class="badge lk-${listenKind(u)}">${esc(listenLabel(u))}</span>
            <input type="url" data-lis="${i}" value="${esc(u)}" style="flex:1;min-width:0" aria-label="Link">
            <a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="Öffnen">${I.play}</a>
            <button class="btn ghost danger" data-lisrm="${i}" title="Link entfernen">${I.close}</button></div>`).join('')}
          ${cleanListen(s.listen).length < LISTEN_MAX ? `<input type="url" id="f-listen" placeholder="${cleanListen(s.listen).length ? '+ weiteres Hörbeispiel (z. B. YouTube für alle ohne Spotify)' : 'Link einfügen, z. B. https://open.spotify.com/track/…'}" autocomplete="off">` : ''}
        </div></div>
      ${shows('wing') ? '' : wingField}
    </div>
    ${FOLD_END}

    <div class="row" style="margin:24px 0"><a class="btn primary" href="${backHash}">${I.check} Fertig</a></div>`);

  const bind = (sel, fn) => { const el = $(sel); if (el) el.onchange = fn; };
  bind('#f-title', (e) => { s.title = e.target.value.trim() || s.title; persist(); });
  bind('#f-artist', (e) => { s.artist = e.target.value.trim(); persist(); });
  bind('#f-key', (e) => { s.key = e.target.value.trim(); persist(); });
  bind('#f-dur', (e) => { s.durationSec = parseDur(e.target.value); delete s.durGuess; persist(); });
  bind('#f-bpm', (e) => {
    const v = e.target.value.trim();
    const n = readBpm(v);
    if (v && !n) { toast('Bitte ein Tempo von 30 bis 300 BPM eingeben'); e.target.value = s.bpm || ''; return; }
    s.bpm = n; persist();
  });
  bind('#f-beats', (e) => { const n = +e.target.value; s.beats = n === 4 ? null : n; persist(); });
  bind('#f-mood', (e) => { s.mood = cleanMood(e.target.value); persist(); });
  bind('#f-lead', (e) => { s.lead = e.target.value.trim(); persist(); });
  bind('#f-choir', (e) => { s.choir = e.target.value.trim(); persist(); });
  bindCastEdit(() => (Array.isArray(s.cast) ? s.cast : (s.cast = [])), () => keepY(() => viewEdit(id), true));
  const tl = $('#toLineup'); if (tl) tl.addEventListener('click', () => { ui.lineupFrom = id; });
  bind('#f-nord', (e) => { s.nordProgram = e.target.value.trim(); persist(); });
  bind('#f-no', (e) => {
    const v = e.target.value.trim();
    if (setSongNo(s, v)) return;
    const other = songByNo(v);
    toast(other ? `Nummer ${v} gehört schon zu „${other.title}“` : 'Bitte eine Zahl von 1 bis 9999 eingeben');
    e.target.value = s.no || '';
  });
  // Platz schon bei einem anderen Song? (seit 0.1.87, Vorschlag 29) – nur ein Hinweis: derselbe Sound für zwei Songs ist erlaubt
  const slotEl = $('#f-slot'), slotHint = () => {
    const v = normSlot(slotEl.value), others = v ? sortedSongs().filter((x) => x.id !== s.id && normSlot(x.nordSlot) === v).map((x) => `„${x.title}“`) : [];
    const h = $('#slotHint');
    h.hidden = !others.length;
    h.textContent = others.length ? `${v} ist schon bei ${others.slice(0, 3).join(', ')}${others.length > 3 ? ` und ${others.length - 3} weiteren` : ''} eingetragen. In Ordnung, wenn sich die Songs den Sound teilen.` : '';
  };
  slotEl.oninput = slotHint;
  slotHint();
  bind('#f-slot', (e) => { s.nordSlot = normSlot(e.target.value); e.target.value = s.nordSlot; persist(); slotHint(); });
  bind('#f-wing', (e) => { s.wingSnap = e.target.value.trim(); persist(); });
  bind('#f-kawai', (e) => { s.kawai = e.target.value.trim(); persist(); });
  bind('#f-notes', (e) => { s.notes = e.target.value; persist(); });
  // Hörbeispiele (seit 0.1.58): Link wird beim Speichern aufgeräumt (Kennung des Teilenden entfernt)
  const setListen = (list) => { s.listen = cleanListen(list); if (!s.listen.length) delete s.listen; persist(); keepY(() => viewEdit(id)); };
  bind('#f-listen', (e) => {
    const raw = e.target.value.trim();
    if (!raw) return;
    const u = cleanUrl(raw);
    if (!u) { toast('Das ist kein Link. Bitte die Adresse aus Spotify, YouTube oder Apple Music einfügen (Teilen → Link kopieren).', 4500); return; }
    if (cleanListen(s.listen).includes(u)) { toast('Diesen Link gibt es schon'); e.target.value = ''; return; }
    setListen([...cleanListen(s.listen), u]);
    toast(`Hörbeispiel gespeichert: ${listenLabel(u)}`);
  });
  app.querySelectorAll('[data-lis]').forEach((el) => el.onchange = () => {
    const list = cleanListen(s.listen), i = +el.dataset.lis, raw = el.value.trim();
    if (!raw) { list.splice(i, 1); setListen(list); return; }
    const u = cleanUrl(raw);
    if (!u) { toast('Das ist kein Link – der alte bleibt.', 3000); el.value = list[i]; return; }
    list[i] = u; setListen(list);
  });
  app.querySelectorAll('[data-lisrm]').forEach((b) => b.onclick = () => { const list = cleanListen(s.listen); list.splice(+b.dataset.lisrm, 1); setListen(list); });
  bind('#f-stored', (e) => { s.nordStored = e.target.checked; persist(); });
  bind('#f-level', (e) => { s.levelOk = e.target.checked; persist(); });
  bind('#f-newtag', (e) => { const t = e.target.value.trim(); if (t) { s.tags = [...new Set([...(s.tags || []), t])]; persist(); keepY(() => viewEdit(id)); } });
  app.querySelectorAll('[data-tag]').forEach((c) => c.onclick = () => {
    const t = c.dataset.tag; s.tags = s.tags || [];
    s.tags = s.tags.includes(t) ? s.tags.filter((x) => x !== t) : [...s.tags, t];
    c.classList.toggle('on'); persist();
  });
  bindFlowEdit(s, sheet, () => keepY(() => viewEdit(id), true));
  const myBox = $('#mySong');
  // anchors als Funktion: Die aktive Fassung kann sich ändern, während das Formular offen ist
  const mountMine = () => mountSong(myBox, s, () => { const v = activeSheet(s); return v ? markerNames(v.text) : []; });
  if (myBox) {
    mountMine();
    if (ui.mineFrom === id) $('#myHead').scrollIntoView({ block: 'start' });
  }
  ui.mineFrom = null;
  app.querySelectorAll('[data-f]').forEach((el) => el.onchange = () => { s.parts[+el.dataset.p][el.dataset.f] = el.value; persist(); });
  app.querySelectorAll('[data-sf]').forEach((el) => el.onchange = () => {
    const x = s.parts[+el.dataset.p].steps[+el.dataset.s];
    const f = el.dataset.sf;
    if (f === 's') { x.s = el.value; x.c = controlsOf(el.value)[0]?.id; persist(); keepY(() => viewEdit(id)); return; }
    if (f === 'c') x.c = el.value;
    if (f === 't') x.t = el.value;
    if (f === 'v') {
      delete x.val; delete x.sel; delete x.drawbars; delete x.disp;
      const v = el.value.trim();
      if (/^\d{9}$/.test(v)) x.drawbars = v;
      else if (/^\d+(\.\d+)?$/.test(v)) x.val = +v;
      else if (v) x.sel = v;
    }
    persist();
  });
  app.querySelectorAll('[data-addstep]').forEach((b) => b.onclick = () => {
    const p = s.parts[+b.dataset.addstep]; p.steps = p.steps || [];
    p.steps.push({ s: 'program', c: 'prg-display', t: 'Neuer Schritt' }); persist(); keepY(() => viewEdit(id), true);
  });
  app.querySelectorAll('[data-delstep]').forEach((b) => b.onclick = () => {
    const [pi, si] = b.dataset.delstep.split(':').map(Number);
    s.parts[pi].steps.splice(si, 1); persist(); keepY(() => viewEdit(id), true);
  });
  app.querySelectorAll('[data-delpart]').forEach((b) => b.onclick = () => {
    if (!confirm('Diesen Sound-Teil entfernen?')) return;
    s.parts.splice(+b.dataset.delpart, 1); persist(); keepY(() => viewEdit(id));
  });
  $('#addPart').onclick = () => { s.parts = s.parts || []; s.parts.push({ name: 'Refrain', lex: '', summary: '', steps: [], tips: '' }); persist(); keepY(() => viewEdit(id)); };
  $('#del').onclick = () => { if (confirm(`„${s.title}“ wirklich löschen?`)) { deleteSong(id); location.hash = '#/'; } };
  app.querySelectorAll('input[name=act]').forEach((r) => r.onchange = () => { s.activeSheet = r.value; persist(); toast('Aktive Version geändert'); if (myBox) mountMine(); });
  app.querySelectorAll('[data-delsheet]').forEach((b) => b.onclick = () => {
    if (!confirm('Diese Version löschen?')) return;
    if (!deleteSheet(s, b.dataset.delsheet)) toast('Die letzte Version kann nicht gelöscht werden.');
    keepY(() => viewEdit(id));
  });
  const openEditor = (text, title) => {
    $('#sheetEditor').innerHTML = `<div class="card stack" style="margin-top:12px"><b>${esc(title)}</b>
      <textarea id="sheetText" spellcheck="false">${esc(text)}</textarea>
      <div class="row"><button class="btn primary" id="saveSheet">${I.save} Als neue Version speichern</button><button class="btn ghost" id="cancelSheet">Abbrechen</button></div></div>`;
    // Akkord-Knöpfe fest über der Tastatur, solange das Textfeld aktiv ist
    const ta = $('#sheetText');
    const pad = floatChordPad(ta, { text: () => ta.value, key: () => s.key || '' });
    $('#cancelSheet').onclick = () => { pad.close(); $('#sheetEditor').innerHTML = ''; };
    $('#saveSheet').onclick = () => {
      const t = $('#sheetText').value;
      if (!t.trim()) return;
      pad.close();
      addSheet(s, `Bearbeitet ${fmtDate(new Date().toISOString())}`, t, true);
      toast('Neue Version gespeichert und aktiviert'); viewEdit(id);
    };
    pad.focus();
  };
  app.querySelectorAll('[data-editsheet]').forEach((b) => b.onclick = () => {
    const v = s.sheets.find((x) => x.id === b.dataset.editsheet);
    openEditor(v.text, `Neue Version auf Basis von „${v.name}“`);
  });
  const td = $('#tidySheet');
  if (td) td.onclick = () => openTidy(s, sheet, () => viewEdit(id));
  // Aus der Song-Ansicht ausgelöst: Vorschau gleich öffnen, danach zurück zum Song
  if (ui.tidyFrom === id) {
    ui.tidyFrom = null;
    const back = () => { location.hash = `#/song/${id}`; };
    if (sheet) openTidy(s, sheet, back, back);
  }
  $('#pasteSheet').onclick = () => openEditor('', 'Leadsheet einfügen (ChordPro oder Text mit Akkorden)');
  const ex = $('#exportSheet');
  if (ex) ex.onclick = () => download(`${fileName(s.title)}.chopro`, toChordPro(s, sheet), 'text/plain');
}

/**
 * Vorschau „Zeilen ordnen“: links das aktive Blatt, rechts das Ergebnis (geänderte Zeilen markiert).
 * Speichern legt eine neue Fassung an und macht sie aktiv – das Original bleibt unverändert.
 */
function openTidy(s, sheet, done, cancel = null) {
  const box = $('#sheetEditor');
  const r = tidyLines(sheet.text);
  if (!r.blanks && !r.splits) { box.innerHTML = ''; toast('Hier gibt es nichts zu ordnen.'); return; }
  const opt = { steps: s.transpose || 0, notation: notation(), key: s.key, expand: false };   // Vorher/Nachher zeigt nur, was wirklich im Blatt steht
  const what = [r.splits ? `${r.splits} Zeile${r.splits > 1 ? 'n' : ''} geteilt` : '',
    r.blanks ? `${r.blanks} Leerzeile${r.blanks > 1 ? 'n' : ''} vor Abschnitten` : ''].filter(Boolean).join(', ');
  box.innerHTML = `<div class="card stack" style="margin-top:12px"><b>Zeilen ordnen: ${esc(what)}</b>
    <div class="small muted">Geänderte Stellen sind rechts markiert. Gespeichert wird eine neue Fassung „Zeilen geordnet“, „${esc(sheet.name)}“ bleibt, wie es ist.</div>
    <div class="tidycmp">
      <div><div class="lbl">Vorher</div><div class="sheet">${renderSheet(sheet.text, opt)}</div></div>
      <div><div class="lbl">Nachher</div><div class="sheet" id="tidyAfter">${renderSheet(r.text, opt)}</div></div>
    </div>
    <div class="row"><button class="btn primary" id="saveTidy">${I.save} Als neue Fassung speichern</button><button class="btn ghost" id="cancelTidy">Abbrechen</button></div></div>`;
  const marks = new Set(r.marks);
  box.querySelectorAll('#tidyAfter [data-src]').forEach((el) => { if (marks.has(+el.dataset.src)) el.classList.add('tidied'); });
  $('#cancelTidy').onclick = () => { box.innerHTML = ''; if (cancel) cancel(); };
  $('#saveTidy').onclick = () => {
    addSheet(s, `Zeilen geordnet ${fmtDate(new Date().toISOString())}`, r.text, true);
    toast('Neue Fassung gespeichert und aktiviert'); done();
  };
  box.scrollIntoView({ block: 'start' });
}

function keepY(fn, keep = true) { const y = window.scrollY; fn(); if (keep) window.scrollTo(0, y); }
const fileName = (t) => t.replace(/[^\wäöüÄÖÜß\- ]/g, '').trim().replace(/\s+/g, '_') || 'song';

/** Baut eine saubere ChordPro-Datei: Kopfdaten aus der App, danach der Inhalt ohne alte Kopfzeilen. */
function toChordPro(s, sheet) {
  const body = sheet.text.replace(/\r\n?/g, '\n').split('\n')
    .filter((l) => !/^\s*\{\s*(title|t|subtitle|st|artist|key|tempo|time)\s*:/i.test(l)).join('\n').trim();
  return [`{title: ${s.title}}`, s.artist ? `{subtitle: ${s.artist}}` : '', s.key ? `{key: ${s.key}}` : '',
    s.bpm ? `{tempo: ${s.bpm}}` : '', s.beats ? `{time: ${s.beats}/4}` : '', '', body, ''].filter((l, i) => l !== '' || i > 4).join('\n');
}

// ---------- Import ----------
function viewImport() {
  const items = ui.importItems;
  shell('songs', `
    <div class="row"><a class="btn ghost" href="#/">${I.left} Songs</a></div>
    <h1>Leadsheets importieren</h1>
    <p class="muted">ChordPro-Datei (.chopro, .cho, .txt) wählen oder Text einfügen. Mehrere Songs in einer Datei (mit <code>{new_song}</code>) werden erkannt.
      Beim Import wird nichts überschrieben: Jeder Song bekommt eine neue Version „Original-Import“.</p>
    ${items ? importPreview(items) : `
    <div class="card stack">
      <!-- Bewusst ohne accept-Filter: iPad/iOS kennt .chopro nicht als Dateityp und graut solche Dateien sonst aus -->
      <input type="file" id="file">
      <div class="muted small">oder einfügen:</div>
      <textarea id="paste" spellcheck="false" placeholder="{title: …}\n[Am]Text mit [F]Akkorden"></textarea>
      <button class="btn primary" id="analyze">Analysieren</button>
    </div>`}`);
  if (!items) {
    const run = (text) => {
      const songs = splitSongs(text);
      if (!songs.length) { toast('Keine Songs gefunden'); return; }
      ui.importItems = songs.map((x) => {
        const m = matchSong(x.meta.title);
        const a = analyze(x.raw);
        // Leere Einträge (Pause, Zugabe …) standardmäßig nicht als Song anlegen
        return { ...x, target: m ? m.id : 'new', include: !a.empty, a, guessed: x.meta.key ? '' : guessKey(x.raw) };
      });
      viewImport();
    };
    $('#file').onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then((t) => {
        // Ohne Dateifilter kann man auch PDFs o. Ä. wählen – die erkennt man an Steuerzeichen
        if (/\u0000|�{3,}/.test(t.slice(0, 4000)) || /^%PDF/.test(t)) {
          toast('Das ist keine Textdatei. Bitte eine ChordPro-Datei (.chopro, .cho, .txt) wählen.');
          e.target.value = '';
          return;
        }
        // Paket oder Sicherung aus dieser App statt ChordPro gewählt → an die richtige Stelle leiten
        if (/^\s*\{\s*"app"\s*:\s*"soultape-stage"/.test(t)) { e.target.value = ''; openPackage(t); return; }
        run(t);
      });
    };
    $('#analyze').onclick = () => { const t = $('#paste').value; if (t.trim()) run(t); };
    return;
  }
  app.querySelectorAll('[data-inc]').forEach((c) => c.onchange = () => { items[+c.dataset.inc].include = c.checked; });
  app.querySelectorAll('[data-target]').forEach((c) => c.onchange = () => { items[+c.dataset.target].target = c.value; });
  $('#cancelImp').onclick = () => { ui.importItems = null; viewImport(); };
  $('#doImp').onclick = () => {
    if (!readyToSave()) return;
    const stamp = new Date().toLocaleDateString('de-DE');
    let n = 0;
    for (const it of items) {
      if (!it.include) continue;
      let s = it.target === 'new' ? null : getSong(it.target);
      if (!s) {
        s = newSong({ title: it.meta.title || 'Unbenannt', artist: it.meta.artist, key: it.meta.key || it.guessed,
          bpm: it.meta.bpm || null, beats: it.meta.beats && it.meta.beats !== 4 ? it.meta.beats : null,
          kawai: it.meta.kawai.join(' · '), parts: [{ name: 'Ganzer Song', lex: '', summary: '', steps: [], tips: '' }] });
      } else {
        if (!s.key) s.key = it.meta.key || it.guessed;
        if (!s.bpm && it.meta.bpm) s.bpm = it.meta.bpm;
        if (!s.beats && it.meta.beats && it.meta.beats !== 4) s.beats = it.meta.beats;
        if (!s.kawai && it.meta.kawai.length) s.kawai = it.meta.kawai.join(' · ');
        if (!s.artist) s.artist = it.meta.artist;
      }
      addSheet(s, `Original-Import ${stamp}`, it.raw, !activeSheet(s));
      n++;
    }
    if (!persist()) return;
    ui.importItems = null;
    toast(`${n} Leadsheet(s) importiert`);
    location.hash = '#/';
  };
}

function importPreview(items) {
  const opts = (sel) => `<option value="new" ${sel === 'new' ? 'selected' : ''}>+ Als neuen Song anlegen</option>` +
    sortedSongs().map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.title)}</option>`).join('');
  return `<div class="stack">${items.map((it, i) => `
    <div class="card stack">
      <label class="row"><input type="checkbox" data-inc="${i}" ${it.include ? 'checked' : ''} style="width:22px;height:22px">
        <b style="font-size:18px">${esc(it.meta.title || 'Ohne Titel')}</b> <span class="muted">${esc(it.meta.artist)}</span></label>
      <div class="row small">
        ${it.a.empty ? '<span class="badge">Kein Inhalt – vermutlich Pause/Zugabe einer Setliste (abgewählt)</span>' : ''}
        <span class="badge">Tonart: ${esc(it.meta.key || (it.guessed ? it.guessed + ' (Vorschlag)' : '–'))}</span>
        ${it.meta.bpm ? `<span class="badge">Tempo: ${it.meta.bpm} BPM${it.meta.beats && it.meta.beats !== 4 ? ` · ${it.meta.beats}er-Takt` : ''}</span>` : ''}
        <span class="badge">${it.a.sections} Abschnitte</span>
        <span class="badge">${it.a.triggers} Hinweise</span>
        ${it.meta.kawai.length ? `<span class="badge">Kawai: ${esc(it.meta.kawai.join(' · '))}</span>` : ''}
        ${it.a.review.length ? `<span class="badge warn">Bitte prüfen: ${esc(it.a.review.join(', '))}</span>` : ''}
        ${it.a.usesH ? '<span class="badge warn">enthält H-Akkorde</span>' : ''}
      </div>
      <label class="f"><span>Zuordnen zu</span><select data-target="${i}">${opts(it.target)}</select></label>
    </div>`).join('')}
    <div class="row"><button class="btn primary" id="doImp">${I.import} Importieren</button><button class="btn ghost" id="cancelImp">Abbrechen</button></div>
  </div>`;
}

// ---------- Songs teilen: kleines Paket für Kollegen ----------
/** Vergleicht zwei Versionsnummern wie '0.1.18' → negativ, 0 oder positiv. */
function cmpVer(a, b) {
  const x = String(a).split('.').map((n) => parseInt(n, 10) || 0), y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
const FIELD_LABEL = Object.fromEntries(SHARED_FIELDS);
const noSwitches = (text) => text.replace(/\r\n?/g, '\n').split('\n').filter((l) => switchText(l) === null).join('\n');

/** Öffnet eine Paket-Datei (Text) in der Vorschau. Falsche Dateien → Hinweis. */
function openPackage(text) {
  // Stammt das Paket aus einer neueren App-Version? Dann kann diese Version es evtl. nicht richtig lesen.
  let made = '';
  try { made = String(JSON.parse(text).made || ''); } catch (e) { /* wird unten gemeldet */ }
  const newer = made && cmpVer(made, APP_VERSION) > 0 ? made : '';
  try { ui.pkg = readPackage(text); ui.pkg.newer = newer; ui.pkgSounds = false; } catch (err) {
    if (newer) toast(`Dieses Paket wurde mit Version ${newer} erstellt, auf diesem Gerät läuft ${APP_VERSION}. Bitte die App mit WLAN öffnen, schließen, wieder öffnen – und es dann noch einmal versuchen.`, 9000);
    else toast(err.message || 'Das ist keine Paket-Datei.', 4000);
    return;
  }
  if (location.hash === '#/teilen') viewShare(); else location.hash = '#/teilen';
}

function viewShare() {
  if (ui.pkg) return ui.pkg.kind === 'stand' ? viewStandPackage() : viewPackage();
  const sh = ui.share || (ui.share = { sel: new Set(), sounds: false, lists: new Set() });
  for (const id of [...sh.sel]) if (!getSong(id)) sh.sel.delete(id);
  for (const id of [...sh.lists]) if (!getList(id)) sh.lists.delete(id);
  const songs = sortedSongs();
  shell('songs', `
    <div class="row"><a class="btn ghost" href="#/">${I.left} Songs</a></div>
    <h1>Songs teilen</h1>
    <p class="muted">Einzelne Songs und Setlisten als kleines Paket an einen Kollegen schicken – oder ein Paket von einem Kollegen einspielen.
      Beim Einspielen wird nichts überschrieben: Hat der Empfänger den Song schon, kommt das Blatt als zusätzliche Fassung dazu.</p>

    <h2>Paket einspielen</h2>
    <div class="card stack">
      <p class="small muted" style="margin:0">Paket-Datei eines Kollegen wählen, auch einen Proben-Stand. Du siehst zuerst eine Vorschau und entscheidest, was übernommen wird.</p>
      <input type="file" id="pkgFile" accept=".json,application/json">
    </div>

    <h2>Band-Paket</h2>
    <div class="card stack">
      <p style="margin:0">Die ganze Songliste (${plural(songs.length, 'Song', 'Songs')})${state.lists.length ? ` und ${state.lists.length === 1 ? 'die Setliste' : `alle ${state.lists.length} Setlisten`}` : ''}${state.settings.lineup?.length ? ' samt Stamm-Besetzung' : ''}${hasTech(state.settings.tech) ? ', Technik (Kanalliste, Bühnenplan)' : ''}${songsWithStand().length ? ' und Proben-Stand' : ''} in einer Datei – für die ganze Band.</p>
      <p class="small muted" style="margin:0">Pro Song gehen die gemeinsamen Angaben mit: ${SHARED_FIELDS.map(([, label]) => label).join(', ')}${songs.some((s) => s.no) ? ', Songnummer' : ''}. „Mein Sound“ und was du in der Probe nur für dich einträgst, bleiben immer bei dir<span class="nord-only">, Nord-Sounds gehen nur mit, wenn du sie unten anhakst</span>.</p>
      <p class="small muted" style="margin:0">Die Kollegen sehen beim Einspielen, was sich bei ihnen ändert, und können einzelne Werte behalten.
        Blätter gehen nur mit, wenn du sie unten anhakst: <b id="shBandSheets"></b>.</p>
      <div class="row"><button class="btn primary" id="shBand">${I.box} Band-Paket erstellen</button>${shareBtn('shBandShare', 'x.json', 'application/json')}</div>
    </div>

    <h2>Proben-Stand</h2>
    <div class="card stack">
      <p style="margin:0">Nur Übe-Stand und Punkte der Band, für die Zeit zwischen den Proben. Sonst ändert sich bei den anderen nichts.</p>
      <div class="row"><a class="btn" href="#/probe/abgleich">${I.todo} Proben-Stand abgleichen</a></div>
    </div>

    <h2>Paket erstellen</h2>
    <div class="card stack">
      ${state.lists.length ? `<div><b>Setlisten mitgeben</b> <span class="muted small">(nur die Reihenfolge mit Pausen – jeder behält seine eigenen Blätter)</span>
        <div class="picklist" style="margin-top:8px;max-height:none">${state.lists.map((l) => `
          <label><input type="checkbox" data-picklist="${l.id}" ${sh.lists.has(l.id) ? 'checked' : ''}>
            <span class="t">${esc(l.name)}</span><span class="muted small">${KIND[l.kind] || ''} · ${plural(songItems(l).length, 'Song', 'Songs')}</span>
            <span style="flex:1"></span><button class="btn" data-listsongs="${l.id}" style="padding:6px 10px;font-size:14px">Blätter dieser Liste anhaken</button></label>`).join('')}
        </div></div>` : ''}
      <div><b>Blätter mitgeben</b> <span class="muted small">(für Kollegen, die dein Blatt zu einem Song haben möchten)</span></div>
      <div class="row">
        <button class="btn" id="shAll">Alle</button><button class="btn" id="shNone">Keine</button>
      </div>
      <div class="picklist">${songs.map((s) => `
        <label><input type="checkbox" data-pick="${s.id}" ${sh.sel.has(s.id) ? 'checked' : ''}>
          <span class="t">${esc(s.title)}</span>${noTag(s)}<span class="muted small">${esc(s.artist)}</span>${activeSheet(s) ? '' : '<span class="badge">ohne Blatt</span>'}</label>`).join('')}
      </div>
      <label class="row nord-only" style="flex-wrap:nowrap"><input type="checkbox" id="shSounds" ${sh.sounds ? 'checked' : ''} style="width:22px;height:22px;flex:none">
        <span>Meine Nord-Sounds und Soundwechsel-Balken mitgeben <span class="muted small">(für Kollegen am Keyboard; sonst geht nur das Blatt mit)</span></span></label>
      <div class="row"><b id="shCount"></b></div>
      <div class="row"><button class="btn primary" id="shPack">${I.box} Paket erstellen</button>${shareBtn('shPackShare', 'x.json', 'application/json')}</div>
      <div class="row"><button class="btn" id="shCho">${I.doc} Als ChordPro-Datei (für OnSong)</button>${shareBtn('shChoShare', 'x.chopro', 'text/plain')}</div>
      <p class="small muted" style="margin:0">Das Paket ist eine Datei – verschicke sie per AirDrop, Mail oder iCloud${canShareFile('x.json', 'application/json') ? ' („Teilen …“ öffnet dafür gleich das Teilen-Menü)' : ''}. Mitgegeben wird jeweils die aktive Fassung des Blatts.</p>
    </div>`);
  const count = () => {
    const n = sh.sel.size, k = sh.lists.size;
    $('#shCount').textContent = `${n} ${n === 1 ? 'Blatt' : 'Blätter'}${k ? ` und ${k} ${k === 1 ? 'Setlist' : 'Setlisten'}` : ''} ausgewählt`;
    $('#shBandSheets').textContent = n ? `${n} ${n === 1 ? 'Blatt' : 'Blätter'} angehakt` : 'keine angehakt';
  };
  count();
  app.querySelectorAll('[data-pick]').forEach((c) => c.onchange = () => { if (c.checked) sh.sel.add(c.dataset.pick); else sh.sel.delete(c.dataset.pick); count(); });
  app.querySelectorAll('[data-picklist]').forEach((c) => c.onchange = () => { if (c.checked) sh.lists.add(c.dataset.picklist); else sh.lists.delete(c.dataset.picklist); count(); });
  app.querySelectorAll('[data-listsongs]').forEach((b) => b.onclick = (e) => {
    e.preventDefault();
    const l = getList(b.dataset.listsongs);
    if (l) { for (const it of songItems(l)) sh.sel.add(it.id); keepY(viewShare); }
  });
  $('#shAll').onclick = () => { sh.sel = new Set(songs.map((s) => s.id)); keepY(viewShare); };
  $('#shNone').onclick = () => { sh.sel = new Set(); keepY(viewShare); };
  $('#shSounds').onchange = (e) => { sh.sounds = e.target.checked; };
  const picked = () => songs.filter((s) => sh.sel.has(s.id));
  const day = new Date().toISOString().slice(0, 10);
  // share = über das Teilen-Menü statt Speichern (Knopf „Teilen …“, nur wenn das Gerät es kann)
  const makePack = async (share) => {
    const list = picked();
    if (!list.length && !sh.lists.size) { toast('Bitte zuerst eine Setlist oder Songs anhaken'); return; }
    const sounds = sh.sounds && shows('nord');
    const r = await deliver(share, `soultape-paket-${day}.json`, exportPackage(list.map((s) => s.id),
      { sounds, from: profile().name, role: profile().role, textOf: sounds ? (t) => t : noSwitches, lists: [...sh.lists], made: APP_VERSION }), 'application/json');
    if (r) toast(r === 'shared' ? 'Paket weitergegeben' : 'Paket erstellt');
  };
  const makeBand = async (share) => {
    if (!songs.length) { toast('Noch keine Songs vorhanden'); return; }
    const sounds = sh.sounds && shows('nord');
    const r = await deliver(share, `soultape-bandpaket-${day}.json`, exportPackage(picked().map((s) => s.id),
      { sounds, from: profile().name, role: profile().role, textOf: sounds ? (t) => t : noSwitches, lists: state.lists.map((l) => l.id),
        bare: songs.map((s) => s.id), band: true, made: APP_VERSION }), 'application/json');
    if (r) toast(r === 'shared' ? 'Band-Paket weitergegeben' : 'Band-Paket erstellt');
  };
  const makeCho = async (share) => {
    const list = picked().filter(activeSheet);
    if (!list.length) { toast('Keiner der gewählten Songs hat ein Blatt'); return; }
    const parts = list.map((s) => toChordPro(s, { text: noSwitches(activeSheet(s).text) }));
    const n = `${list.length} ${list.length === 1 ? 'Blatt' : 'Blätter'}`;
    const r = await deliver(share, `soultape-songs-${day}.chopro`, parts.join('\n{new_song}\n'));
    if (r) toast(r === 'shared' ? `${n} als ChordPro weitergegeben` : `${n} als ChordPro gespeichert`);
  };
  $('#shPack').onclick = () => makePack(false);
  $('#shBand').onclick = () => makeBand(false);
  $('#shCho').onclick = () => makeCho(false);
  const onShare = (sel, fn) => { const b = $(sel); if (b) b.onclick = () => fn(true); };
  onShare('#shPackShare', makePack);
  onShare('#shBandShare', makeBand);
  onShare('#shChoShare', makeCho);
  $('#pkgFile').onchange = async (e) => { const f = e.target.files[0]; if (f) openPackage(await f.text()); };
}

/** Vorschau eines Pakets: was ist drin, was passiert beim Einspielen. */
function viewPackage() {
  const pkg = ui.pkg;
  const opts = (sel) => `<option value="new" ${sel === 'new' ? 'selected' : ''}>+ Als neuen Song anlegen</option>` +
    sortedSongs().map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.title)}</option>`).join('');
  const planText = (it) => {
    const p = packagePlan(it, ui.pkgSounds);
    const out = [];
    if (p.isNew) out.push('<span class="badge ok">Neuer Song</span>');
    else if (it.by === 'uid' && it.target === it.target0) out.push('<span class="badge">Sicher erkannt</span>');
    else if (it.by === 'title' && it.target === it.target0) out.push('<span class="badge warn">Über den Titel zugeordnet – bitte prüfen</span>');
    if (p.no === 'set') out.push(`<span class="badge ok">bekommt Nr. ${+it.song.no}</span>`);
    if (p.no === 'taken') out.push(`<span class="badge warn">Nr. ${+it.song.no} gehört bei dir schon zu „${esc(songByNo(it.song.no)?.title || '')}“ – wird nicht übernommen</span>`);
    if (p.no === 'differs') out.push(`<span class="badge warn">Hat bei dir eine andere Nummer (Paket: ${+it.song.no}) – deine bleibt</span>`);
    if (p.sheet === 'add') out.push(`<span class="badge ok">${p.isNew ? 'mit Blatt' : 'Blatt kommt als zusätzliche Fassung dazu'}</span>`);
    if (p.sheet === 'dup') out.push('<span class="badge">Dieses Blatt hast du schon</span>');
    if (p.sheet === 'none' && !pkg.band) out.push('<span class="badge">Kein Blatt im Paket</span>');
    if (p.sounds) out.push('<span class="badge ok">Sounds werden übernommen</span>');
    if (p.fill.length) out.push(`<span class="badge ok">ergänzt: ${p.fill.map((f) => FIELD_LABEL[f]).join(', ')}</span>`);
    const reh = pkg.takeReh ? standChanges(it).length : 0;
    if (reh) out.push(`<span class="badge ok">Proben-Stand: ${plural(reh, 'Änderung', 'Änderungen')}</span>`);
    if (p.nothing && !reh) out.push('<span class="badge warn">Nichts zu tun</span>');
    return out.join('');
  };
  const shown = (f, v) => esc(f === 'flow' ? flowText(v) : f === 'durationSec' ? fmtDur(v) : f === 'bpm' ? `${v} BPM` : f === 'beats' ? `${v} pro Takt`
    : f === 'mood' ? `${v} – ${MOODS[v] || ''}` : f === 'cast' ? castText(v) : f === 'listen' ? v.map(listenLabel).join(', ') : v);
  const lp = lineupPlan(pkg), tp = techPlan(pkg);
  const diffRows = (it, i, p) => p.diffs.map((d) => `
    <label class="row small" style="flex-wrap:nowrap"><input type="checkbox" data-diff="${i}" data-f="${d.f}" ${it.keep[d.f] ? '' : 'checked'} style="width:20px;height:20px;flex:none">
      <span><b>${d.label}</b> ändern: bei dir „${shown(d.f, d.mine)}“ → aus dem Paket „${shown(d.f, d.theirs)}“${it.keep[d.f] ? ' <span class="muted">(deiner bleibt)</span>' : ''}</span></label>`).join('');
  // Sicher erkannte Songs ohne Änderung werden zusammengefasst, damit ein Band-Paket mit vielen Songs übersichtlich bleibt
  const plans = pkg.items.map((it) => packagePlan(it, ui.pkgSounds));
  const quiet = (it, i) => it.include && plans[i].nothing && !plans[i].diffs.length && it.by === 'uid' && it.target === it.target0;
  const card = (it, i) => `
      <div class="card stack">
        <label class="row"><input type="checkbox" data-inc="${i}" ${it.include ? 'checked' : ''} style="width:22px;height:22px">
          <b style="font-size:18px">${esc(it.song.title)}</b>${+it.song.no ? `<span class="sno" style="margin-left:8px">${+it.song.no}</span>` : ''} <span class="muted">${esc(it.song.artist || '')}</span></label>
        <div class="row small">${planText(it)}</div>
        ${it.include ? diffRows(it, i, plans[i]) : ''}
        <label class="f"><span>Zuordnen zu</span><select data-target="${i}">${opts(it.target)}</select></label>
      </div>`;
  const quietOnes = pkg.items.map((it, i) => (quiet(it, i) ? it : null)).filter(Boolean);
  const nNew = plans.filter((p, i) => pkg.items[i].include && p.isNew).length;
  const nCheck = pkg.items.filter((it, i) => it.include && !plans[i].isNew && it.by === 'title' && it.target === it.target0).length;
  const nDiff = plans.filter((p, i) => pkg.items[i].include && p.diffs.length).length;
  const rehRows = pkg.items.filter((it) => it.include).map((it) => ({ it, ch: standChanges(it) })).filter((x) => x.ch.length);
  const nSheets = pkg.items.filter((it) => it.song.sheet && it.song.sheet.text).length;
  const listPlanText = (pl) => {
    const p = listPlan(pkg, pl);
    const out = [`<span class="badge">${plural(p.songs, 'Song', 'Songs')}${p.breaks ? `, ${p.breaks} ${p.breaks === 1 ? 'Pause' : 'Pausen'}` : ''}</span>`];
    if (p.same) out.push('<span class="badge warn">Reihenfolge ist schon gleich – nichts zu tun</span>');
    else if (p.update) out.push('<span class="badge ok">Reihenfolge wird aktualisiert – dein bisheriger Stand wird festgehalten</span>');
    else out.push('<span class="badge ok">Neue Liste</span>');
    if (p.fresh) out.push(`<span class="badge">${p.fresh} ${p.fresh === 1 ? 'Song fehlt dir noch und wird' : 'Songs fehlen dir noch und werden'} angelegt</span>`);
    return out.join('');
  };
  shell('songs', `
    <div class="row"><a class="btn ghost" href="#/">${I.left} Songs</a></div>
    <h1>${pkg.band ? 'Band-Paket' : 'Paket'} einspielen</h1>
    <p class="muted">${pkg.band ? 'Band-Paket' : 'Paket'}${pkg.from ? ` von <b>${esc(pkg.from)}</b>` : ''}${pkg.created ? ` vom ${fmtDate(pkg.created)}` : ''} mit ${[
      pkg.items.length ? `${pkg.items.length} ${pkg.items.length === 1 ? 'Song' : 'Songs'}` : '',
      pkg.lists.length ? `${pkg.lists.length} ${pkg.lists.length === 1 ? 'Setlist' : 'Setlisten'}` : '',
      nSheets ? `${nSheets} ${nSheets === 1 ? 'Blatt' : 'Blättern'}` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' und $1')}.
      Deine eigenen Blätter bleiben und bleiben aktiv. Weichen Titel, Interpret, Tonart oder Dauer ab, siehst du das unten und kannst deinen Wert behalten.</p>
    ${pkg.newer ? `<div class="notice"><b>Das Paket wurde mit einer neueren Version erstellt</b> (${esc(pkg.newer)}, auf diesem Gerät läuft ${APP_VERSION}). Möglicherweise fehlt hier etwas. Am besten zuerst die App aktualisieren: mit WLAN öffnen, schließen, wieder öffnen – dann das Paket noch einmal einspielen.</div>` : ''}
    ${pkg.lists.length ? `<h2>Setlisten</h2><div class="stack">${pkg.lists.map((pl, i) => `
      <div class="card stack">
        <label class="row"><input type="checkbox" data-linc="${i}" ${pl.include ? 'checked' : ''} style="width:22px;height:22px">
          <b style="font-size:18px">${esc(pl.list.name)}</b> <span class="muted">${KIND[pl.list.kind] || ''}</span></label>
        <div class="row small">${listPlanText(pl)}</div>
        <label class="f"><span>Einspielen als</span><select data-ltarget="${i}">
          <option value="new" ${pl.target === 'new' ? 'selected' : ''}>+ Neue Liste anlegen</option>
          ${state.lists.map((l) => `<option value="${l.id}" ${l.id === pl.target ? 'selected' : ''}>Vorhandene Liste aktualisieren: ${esc(l.name)}</option>`).join('')}</select></label>
      </div>`).join('')}</div>` : ''}
    ${lp === 'new' || lp === 'differs' ? `<h2>Stamm-Besetzung</h2>
      <label class="row card" style="flex-wrap:nowrap"><input type="checkbox" id="pkLineup" ${pkg.takeLineup ? 'checked' : ''} style="width:22px;height:22px;flex:none">
        <span>Übernehmen: <b>${esc(castText(pkg.lineup))}</b>${lp === 'differs' ? `<br><span class="muted small">Bei dir bisher: ${esc(castText(state.settings.lineup))}</span>` : ''}</span></label>` : ''}
    ${tp === 'new' || tp === 'differs' ? `<h2>Technik</h2>
      <label class="row card" style="flex-wrap:nowrap"><input type="checkbox" id="pkTech" ${pkg.takeTech ? 'checked' : ''} style="width:22px;height:22px;flex:none">
        <span>Kanalliste und Bühnenplan übernehmen: <b>${esc(techText(pkg.tech))}</b>${tp === 'differs' ? `<br><span class="muted small">Bei dir bisher: ${esc(techText(state.settings.tech))} – wird ersetzt</span>` : ''}</span></label>` : ''}
    ${rehRows.length ? `<h2>Proben-Stand</h2>
      <div class="card stack"><label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="pkReh" ${pkg.takeReh ? 'checked' : ''} style="width:22px;height:22px;flex:none">
        <span>Übernehmen: <b>${plural(rehRows.length, 'Song', 'Songs')} mit neueren Einträgen</b><br><span class="muted small">Was bei dir neuer ist oder nur für dich gilt, bleibt.</span></span></label>
        <details><summary class="small muted">Änderungen ansehen</summary>${rehRows.map(({ it, ch }) => `<div class="rehrow"><b>${esc(it.song.title)}</b>${rehChanges(ch)}</div>`).join('')}</details></div>` : ''}
    ${pkg.items.length && (pkg.lists.length || rehRows.length) ? '<h2>Songs</h2>' : ''}
    ${pkg.items.length > 1 ? `<div class="row small">
      ${nNew ? `<span class="badge ok">${nNew} neu</span>` : ''}
      ${nCheck ? `<span class="badge warn">${nCheck} über den Titel zugeordnet – bitte prüfen</span>` : ''}
      ${nDiff ? `<span class="badge warn">${nDiff} mit abweichenden Angaben</span>` : ''}
      ${quietOnes.length ? `<span class="badge">${quietOnes.length} unverändert</span>` : ''}</div>` : ''}
    ${pkg.sounds ? `<label class="row card" style="flex-wrap:nowrap"><input type="checkbox" id="pkSounds" ${ui.pkgSounds ? 'checked' : ''} style="width:22px;height:22px;flex:none">
      <span>Sounds aus dem Paket übernehmen <span class="muted small">(nur bei Songs, die bei dir noch keinen Sound haben)</span></span></label>` : ''}
    <div class="stack">${pkg.items.map((it, i) => (quiet(it, i) ? '' : card(it, i))).join('')}
      ${quietOnes.length ? `<details class="card"><summary>${quietOnes.length} ${quietOnes.length === 1 ? 'Song' : 'Songs'} sicher erkannt, ${rehRows.length ? 'Angaben unverändert' : 'nichts zu tun'}</summary>
        <p class="small muted">${quietOnes.map((it) => esc(it.song.title)).join(' · ')}</p></details>` : ''}
      <div class="row"><button class="btn primary" id="pkDo">${I.import} Einspielen</button><button class="btn ghost" id="pkCancel">Abbrechen</button></div>
    </div>`);
  app.querySelectorAll('[data-inc]').forEach((c) => c.onchange = () => { pkg.items[+c.dataset.inc].include = c.checked; keepY(viewPackage); });
  app.querySelectorAll('[data-target]').forEach((c) => c.onchange = () => { pkg.items[+c.dataset.target].target = c.value; keepY(viewPackage); });
  app.querySelectorAll('[data-diff]').forEach((c) => c.onchange = () => { pkg.items[+c.dataset.diff].keep[c.dataset.f] = !c.checked; keepY(viewPackage); });
  app.querySelectorAll('[data-linc]').forEach((c) => c.onchange = () => { pkg.lists[+c.dataset.linc].include = c.checked; });
  app.querySelectorAll('[data-ltarget]').forEach((c) => c.onchange = () => { pkg.lists[+c.dataset.ltarget].target = c.value; keepY(viewPackage); });
  const ps = $('#pkSounds'); if (ps) ps.onchange = () => { ui.pkgSounds = ps.checked; keepY(viewPackage); };
  const pl = $('#pkLineup'); if (pl) pl.onchange = () => { pkg.takeLineup = pl.checked; };
  const ptc = $('#pkTech'); if (ptc) ptc.onchange = () => { pkg.takeTech = ptc.checked; };
  const pr = $('#pkReh'); if (pr) pr.onchange = () => { pkg.takeReh = pr.checked; keepY(viewPackage); };
  $('#pkCancel').onclick = () => { ui.pkg = null; viewShare(); };
  $('#pkDo').onclick = () => {
    if (!readyToSave()) return;
    standBefore(`Vor Paket${pkg.from ? ` von ${pkg.from}` : ''}`);
    const r = applyPackage(pkg, { sounds: ui.pkgSounds });
    ui.pkg = null;
    if (lastSaveOk()) {
      const parts = [];
      if (r.listsNew) parts.push(`${r.listsNew} ${r.listsNew === 1 ? 'Liste' : 'Listen'} angelegt`);
      if (r.listsUpdated) parts.push(`${r.listsUpdated} ${r.listsUpdated === 1 ? 'Liste' : 'Listen'} aktualisiert`);
      if (r.created) parts.push(`${r.created} ${r.created === 1 ? 'Song' : 'Songs'} neu angelegt`);
      if (r.changed) parts.push(`${r.changed} ${r.changed === 1 ? 'Song' : 'Songs'} angepasst`);
      if (r.added) parts.push(`${r.added} ${r.added === 1 ? 'Blatt' : 'Blätter'} dazugekommen`);
      if (r.soundsSet) parts.push(`${r.soundsSet}× Sounds übernommen`);
      if (r.rehSongs) parts.push(`Proben-Stand bei ${plural(r.rehSongs, 'Song', 'Songs')} übernommen`);
      if (r.lineup) parts.push('Stamm-Besetzung übernommen');
      if (r.tech) parts.push('Kanalliste und Bühnenplan übernommen');
      toast(parts.join(', ') || 'Nichts zu tun – alles war schon vorhanden');
    }
    location.hash = r.listsNew || r.listsUpdated ? '#/listen' : '#/';
  };
}

/** Vorschau eines Proben-Stands (seit 0.1.90): nur Übe-Stand und Punkte der Band, sonst ändert sich nichts. */
function viewStandPackage() {
  const pkg = ui.pkg, who = pkg.from ? esc(pkg.from) : 'dem anderen Gerät';
  const rows = pkg.items.map((it, i) => ({ it, i, ch: standChanges(it) }));
  const here = rows.filter((x) => x.it.target), missing = rows.filter((x) => !x.it.target);
  const show = here.filter((x) => x.ch.length || x.it.by !== 'uid'), same = here.filter((x) => !show.includes(x));
  const n = here.filter((x) => x.it.include).reduce((a, x) => a + x.ch.length, 0), ahead = standsAhead(pkg);
  const pick = ({ it, i }) => `<select data-sttarget="${i}" aria-label="Zuordnen zu"><option value="">– überspringen –</option>${sortedSongs().map((s) => `<option value="${s.id}" ${s.id === it.target ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select>`;
  shell('lists', `
    <a class="btn ghost backlink" href="#/probe/abgleich">${I.left} Abgleichen</a>
    <h1>Proben-Stand einspielen</h1>
    <p class="muted">Von <b>${who}</b>${pkg.created ? ` vom ${fmtDate(pkg.created)}` : ''}. Pro Eintrag gewinnt der neuere. Alles andere, auch was nur für dich gilt, bleibt.</p>
    ${pkg.newer ? `<div class="notice"><b>Die Datei wurde mit einer neueren Version erstellt</b> (${esc(pkg.newer)}, auf diesem Gerät läuft ${APP_VERSION}). Am besten zuerst die App aktualisieren: mit WLAN öffnen, schließen, wieder öffnen.</div>` : ''}
    ${ahead ? `<div class="notice">Bei ${plural(ahead, 'Song', 'Songs')} hast du Einträge, die ${pkg.from ? who : 'das andere Gerät'} noch nicht hat. Teile danach deinen Stand, damit alle dasselbe sehen.</div>` : ''}
    <div class="stack" style="margin-top:12px">
      ${show.map((x) => `<div class="card stack">
        <label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-stinc="${x.i}" ${x.it.include ? 'checked' : ''} style="width:22px;height:22px;flex:none">
          <span><b style="font-size:var(--fs4)">${esc(x.it.song.title)}</b> <span class="muted">${esc(x.it.song.artist || '')}</span></span></label>
        ${x.ch.length ? rehChanges(x.ch) : '<div class="small muted">Schon auf demselben Stand</div>'}
        ${x.it.by !== 'uid' ? `<label class="f"><span>${x.it.by === 'title' ? 'Über den Titel zugeordnet – bitte prüfen' : 'Zugeordnet zu'}</span>${pick(x)}</label>` : ''}</div>`).join('')}
      ${show.length ? '' : `<div class="card"><b>Nichts Neues.</b> <span class="muted">Diese Einträge hast du schon.</span></div>`}
      ${same.length && show.length ? `<details class="card"><summary>${plural(same.length, 'Song', 'Songs')} schon auf demselben Stand</summary><p class="small muted">${same.map((x) => esc(x.it.song.title)).join(' · ')}</p></details>` : ''}
      ${missing.length ? `<details class="card"><summary>${missing.length === 1 ? '1 Song fehlt' : `${missing.length} Songs fehlen`} bei dir und ${missing.length === 1 ? 'wird' : 'werden'} übersprungen</summary>
        <p class="small muted">Neue Songs bekommst du mit dem Band-Paket. Heißt ein Song bei dir nur anders, ordne ihn hier zu.</p>
        <div class="stack">${missing.map((x) => `<label class="f"><span>${esc(x.it.song.title)}</span>${pick(x)}</label>`).join('')}</div></details>` : ''}
      <div class="row"><button class="btn primary" id="stDo">${n ? `${I.import} ${plural(n, 'Eintrag', 'Einträge')} übernehmen` : `${I.check} Fertig`}</button>
        ${n ? '<button class="btn ghost" id="stCancel">Abbrechen</button>' : ''}</div>
    </div>`);
  app.querySelectorAll('[data-stinc]').forEach((c) => c.onchange = () => { pkg.items[+c.dataset.stinc].include = c.checked; keepY(viewStandPackage); });
  app.querySelectorAll('[data-sttarget]').forEach((c) => c.onchange = () => { const it = pkg.items[+c.dataset.sttarget]; it.target = c.value; it.by = ''; keepY(viewStandPackage); });
  const leave = () => { ui.pkg = null; location.hash = '#/probe/abgleich'; };
  if (n) $('#stCancel').onclick = leave;
  $('#stDo').onclick = () => {
    if (!readyToSave()) return;
    if (n) standBefore(`Vor Proben-Stand${pkg.from ? ` von ${pkg.from}` : ''}`);
    const r = applyStands(pkg);   // auch ohne sichtbare Änderung: Merker gelöschter Punkte kommen so mit
    if (lastSaveOk() && r.entries) toast(`${plural(r.entries, 'Eintrag', 'Einträge')} bei ${plural(r.songs, 'Song', 'Songs')} übernommen${ahead ? '. Jetzt deinen Stand teilen' : ''}`, 3500);
    leave();
  };
}

// ---------- Setlisten und Probenlisten ----------
const KIND ={ gig: 'Auftritt', probe: 'Probe' };
const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const songItems = (l) => l.items.filter((it) => it.type === 'song' && getSong(it.id));

/** Teilt eine Liste an den Pausen in Sets: [{ name, songs: [Song], sec, noDur }] */
function setsOf(l) {
  const sets = [{ name: '', songs: [] }];
  for (const it of l.items) {
    if (it.type === 'break') sets.push({ name: it.name, songs: [] });
    else { const s = getSong(it.id); if (s) sets[sets.length - 1].songs.push(s); }
  }
  return sets.filter((x) => x.songs.length).map((x) => ({ ...x,
    sec: x.songs.reduce((n, s) => n + (s.durationSec || 0), 0), noDur: x.songs.filter((s) => !s.durationSec).length,
    guess: x.songs.filter(isGuess).length }));
}
/** Summe der Dauern; „ca.“, sobald ein Wert nur geschätzt ist (guess = Anzahl geschätzter Dauern). */
/** Summen mit Einheit (seit 0.1.87): „1:38 Std.“ statt „98:10“, darunter „45:40 Min.“ */
const fmtSum = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} Std.` : `${fmtDur(sec)} Min.`; };
const durText = (sec, noDur, guess = 0) => (sec ? (guess ? 'ca. ' : '') + fmtSum(sec) : '') + (noDur ? `${sec ? ' + ' : ''}${noDur} ohne Dauer` : '') || '–';
/** Dauer eines Songs: geschätzte Werte (Länge der Originalaufnahme) mit „ca.“ */
const isGuess = (s) => !!(s.durationSec && s.durGuess);
const songDur = (s) => (s.durationSec ? (isGuess(s) ? 'ca. ' : '') + fmtDur(s.durationSec) : '');

/** Wo steht der Song in der gerade gespielten Liste? Liefert Vorgänger/Nachfolger oder null. */
function listContext(songId) {
  const nav = state.settings.navList;
  const l = nav && getList(nav.id);
  if (!l) return null;
  const isSong = (it) => it && it.type === 'song' && getSong(it.id);
  let pos = isSong(l.items[nav.pos]) && l.items[nav.pos].id === songId ? nav.pos : l.items.findIndex((it) => isSong(it) && it.id === songId);
  // Einschub (seit 0.1.87): über die Nummer geöffneter Song, der nicht in der Liste steht – die Liste läuft danach weiter
  const extra = pos < 0 && ui.extra && ui.extra.song === songId && ui.extra.list === l.id && isSong(l.items[nav.pos]);
  if (extra) pos = nav.pos;
  if (pos < 0) return null;
  let prevPos = extra ? pos : pos - 1; while (prevPos >= 0 && !isSong(l.items[prevPos])) prevPos--;
  let nextPos = pos + 1, breakBefore = '';
  while (nextPos < l.items.length && !isSong(l.items[nextPos])) { if (l.items[nextPos].type === 'break') breakBefore = l.items[nextPos].name || 'Pause'; nextPos++; }
  const before = l.items.slice(0, pos + 1);
  // Block, in dem der Song steht (seit 0.1.50): letzter Block-Eintrag davor, keine Pause dazwischen
  let block = null;
  for (let k = pos - 1; k >= 0 && l.items[k].type !== 'break'; k--) if (l.items[k].type === 'block') { block = l.items[k]; break; }
  return {
    list: l, pos: extra ? pos + .5 : pos, extra, block,
    prev: prevPos >= 0 ? getSong(l.items[prevPos].id) : null, prevPos,
    next: nextPos < l.items.length ? getSong(l.items[nextPos].id) : null, nextPos,
    breakBefore: nextPos < l.items.length ? breakBefore : '',
    songNo: before.filter(isSong).length, songCount: songItems(l).length,
    setNo: before.filter((it) => it.type === 'break').length + 1, setCount: l.items.filter((it) => it.type === 'break').length + 1,
  };
}

/** Instrumente der eigenen Songs entlang einer Liste (Platz → { inst, change }). */
const listInsts = (l) => instPlan(l.items.map((it) => (it.type === 'song' ? getSong(it.id) : null)), state.settings.rig);
/** Besetzung entlang einer Liste (Platz → { dev, changes }), gegenüber der Stamm-Besetzung der Band. */
const listCast = (l) => castPlan(l.items.map((it) => (it.type === 'song' ? getSong(it.id) || null : null)), state.settings.lineup);

/** Alle eingetragenen Sängernamen (Lead und Chor, einzeln) – für die Auswahl „Block einer Stimme“. */
function singerNames() {
  const out = new Map();
  for (const s of state.songs) {
    for (const n of `${s.lead || ''},${s.choir || ''}`.split(/\s*(?:&|,|\+|\/|\bund\b|\band\b)\s*/i)) if (n.trim()) out.set(n.trim().toLowerCase(), n.trim());
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b, 'de'));
}

// ---------- Fehlende Angaben in einer Liste (seit 0.1.50) ----------
const MISSING = [
  ['mood', 'ohne Stimmung', (s) => !cleanMood(s.mood)],
  ['lead', 'ohne Lead-Gesang', (s) => !s.lead],
  ['dur', 'ohne Dauer', (s) => !s.durationSec],
  ['guess', 'Dauer nur geschätzt', (s) => !!s.durationSec && !!s.durGuess],
  ['bpm', 'ohne Tempo', (s) => !s.bpm],
  ['key', 'ohne Tonart', (s) => !s.key],
];
const MISS_NAMES = { mood: 'Stimmung', lead: 'Lead-Gesang', dur: 'Dauer', bpm: 'Tempo', key: 'Tonart' };
/** Zeile über der Liste: was fehlt noch? Tippen klappt die Songs auf, jeder führt direkt ins Formular. */
function missingHtml(l) {
  const songs = [...new Map(songItems(l).map((it) => [it.id, getSong(it.id)])).values()];
  if (!songs.length) return '';
  const found = MISSING.map(([k, label, test]) => ({ k, label, list: songs.filter(test) })).filter((x) => x.list.length);
  if (!found.length) return '';   // alles da: keine Zeile (seit 0.1.81)
  const open = found.find((x) => x.k === ui.missOpen);
  // Seit 0.1.81 eine Zeile: was fehlt, „Ergänzen“ = Tabelle; „Details“ klappt die Zahlen und Songs auf
  const gaps = songs.filter(hasGap), names = found.filter((x) => x.k !== 'guess').map((x) => MISS_NAMES[x.k]);
  const text = gaps.length ? `Bei ${gaps.length === 1 ? '1 Song' : `${gaps.length} Songs`} fehlen noch Angaben: ${names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}` : names[0]}.`
    : `Bei ${songs.filter(isGuess).length === 1 ? '1 Song' : `${songs.filter(isGuess).length} Songs`} ist die Dauer nur geschätzt.`;
  return `<div class="card missing prep-only">
    <div class="missline"><span class="mt">${text}</span>
      <button type="button" class="btn ghost" id="missMore" aria-expanded="${!!ui.missShow}">Details ${ui.missShow ? I.up : I.down}</button>
      <a class="btn" href="#/eintragen" id="fillFrom" title="Die Songs dieser Liste in einer Tabelle ergänzen">Ergänzen</a></div>
    ${ui.missShow ? `<div class="row misslist">${found.map((x) => `<span class="chip ${open === x ? 'on' : ''}" data-miss="${x.k}">${x.list.length} ${x.label}</span>`).join('')}</div>` : ''}
    ${ui.missShow && open ? `<div class="row misslist">${open.list.map((s) => `<a class="chip" href="#/bearbeiten/${s.id}" data-medit="${s.id}">${I.edit} ${esc(s.title)}</a>`).join('')}</div>` : ''}
  </div>`;
}
function bindMissing(l) {
  app.querySelectorAll('[data-miss]').forEach((c) => c.onclick = () => { ui.missOpen = ui.missOpen === c.dataset.miss ? null : c.dataset.miss; keepY(() => viewList(l.id)); });
  // Aus der Liste ins Formular: „Zurück“ und „Fertig“ führen wieder zur Liste
  app.querySelectorAll('[data-medit]').forEach((a) => a.addEventListener('click', () => { ui.backTo = { id: a.dataset.medit, hash: `#/liste/${l.id}` }; }));
  const ff = $('#fillFrom');
  // Fehlt nur die echte Dauer (geschätzt zählt nicht als Lücke), alle Songs der Liste zeigen
  if (ff) ff.addEventListener('click', () => { ui.fill = { list: l.id, gaps: songItems(l).some((it) => hasGap(getSong(it.id))) }; });
  const mm = $('#missMore'); if (mm) mm.onclick = () => { ui.missShow = !ui.missShow; keepY(() => viewList(l.id)); };
}

const openNewList = (kind, name, items = []) => { const l = newList(kind, name, items); ui.listEdit = l.id; location.hash = `#/liste/${l.id}`; };
function viewLists() {
  ui.listEdit = null;
  const lists = [...state.lists].sort((a, b) => (b.date || b.created).localeCompare(a.date || a.created));
  const card = (l) => {
    const sets = setsOf(l), n = songItems(l).length;
    const sec = sets.reduce((a, x) => a + x.sec, 0), noDur = sets.reduce((a, x) => a + x.noDur, 0), guess = sets.reduce((a, x) => a + x.guess, 0);
    return `<li><a href="#/liste/${l.id}">
      <div><div class="t">${esc(l.name)}</div>
        <div class="a">${KIND[l.kind] || 'Liste'}${l.date ? ' · ' + new Date(l.date).toLocaleDateString('de-DE') : ''} · ${n} ${n === 1 ? 'Song' : 'Songs'}${l.kind === 'gig' && sets.length > 1 ? ` · ${sets.length} Sets` : ''}</div></div>
      <div class="k">${durText(sec, noDur, guess)}${(l.snapshots || []).length ? `<br>${plural(l.snapshots.length, 'Stand', 'Stände')}` : ''}</div></a></li>`;
  };
  shell('lists', `
    <div class="row" style="margin-bottom:12px">
      <h1 style="margin:0;flex:1">Setlisten</h1>
      <button class="btn primary prep-only" id="newGig">${I.plus} Auftritt</button>
      <a class="btn prep-only" href="#/probe" title="Nächste Probe zusammenstellen: Die App schlägt Songs vor, die noch nicht sitzen">${I.plus} Probe</a>
      <a class="btn prep-only" href="#/packliste" title="Was du zum Auftritt mitnimmst – zum Abhaken">${I.bag} Packliste</a>
      <a class="btn prep-only" href="#/technik" title="Kanalliste und Bühnenplan für den Aufbau – geht im Band-Paket mit">${I.sliders} Technik</a>
      ${moreMenu(`<label class="btn ghost" for="listFile">${I.import} Aus Setlisten-Datei übernehmen</label>`)}
      <!-- ohne accept-Filter, siehe Import: iOS graut .chopro sonst aus -->
      <input type="file" id="listFile" hidden>
    </div>
    <ul class="songs">${lists.map(card).join('')}</ul>
    ${lists.length ? '' : `<p class="muted">Noch keine Liste. <span class="prep-only">Lege einen Auftritt oder eine Probenliste an – oder übernimm über die drei Punkte die Reihenfolge aus einer Setlisten-Datei (z. B. aus OnSong). Dabei werden nur Titel und Reihenfolge gelesen; die Songs müssen schon in der App sein.</span></p>`}`);
  $('#newGig').onclick = () => openNewList('gig', `Auftritt ${today()}`);
  $('#listFile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const text = await f.text();
    if (/\u0000/.test(text.slice(0, 4000)) || /^%PDF/.test(text)) { toast('Das ist keine Textdatei.'); return; }
    const items = [], missing = [];
    for (const x of splitSongs(text)) {
      const title = (x.meta.title || '').trim();
      if (!title) continue;
      // Leere Einträge wie „Pause 😃“ oder „Zugabe“ trennen die Sets
      if (analyze(x.raw).empty) { items.push({ type: 'break', name: title.replace(/[^\p{L}\p{N} .-]/gu, '').trim() || 'Pause' }); continue; }
      const s = matchSong(title);
      if (s) items.push({ type: 'song', id: s.id }); else missing.push(title);
    }
    if (!items.some((it) => it.type === 'song')) { toast('Keine bekannten Songs in der Datei gefunden'); return; }
    const l = newList('gig', f.name.replace(/\.[^.]+$/, '').normalize('NFC'), items);
    l.missing = missing; persist();
    location.hash = `#/liste/${l.id}`;
  };
}

// ---------- Setliste als Text (seit 0.1.91) ----------
/** Kopf und Zeilen der Liste für listText(). Sets, Überschriften und Zählung wie in viewList(). */
function listTextData(l) {
  const sets = setsOf(l), gig = l.kind === 'gig', n = songItems(l).length;
  const time = (x) => (x.sec ? durText(x.sec, x.noDur, x.guess) : '');
  const sum = (f) => sets.reduce((a, x) => a + x[f], 0);
  const d = l.date ? new Date(l.date) : null, day = d && !isNaN(d) ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const has = (t) => l.name.toLowerCase().includes(t.toLowerCase());   // „Probe 02.01.2027“ nicht noch einmal „Probe · 02.01.2027“
  const kind = KIND[l.kind] || '';
  const head = { name: l.name, time: time({ sec: sum('sec'), noDur: sum('noDur'), guess: sum('guess') }),
    info: [kind && !has(kind) ? kind : '', day && !has(day) ? `${d.toLocaleDateString('de-DE', { weekday: 'short' })} ${day}` : '', plural(n, 'Song', 'Songs')].filter(Boolean) };
  const parts = [];
  let setNo = 0, name = '', fresh = true;
  // Überschrift vor dem ersten Song oder Block eines Sets; ein Auftritt mit nur einem Set braucht keine
  const setHead = () => {
    if (!fresh) return;
    fresh = false;
    const x = sets[setNo++];
    if (gig && x && (sets.length > 1 || name)) parts.push({ type: 'set', name: name || `Set ${setNo}`, n: x.songs.length, time: time(x) });
  };
  l.items.forEach((it, i) => {
    if (it.type === 'break') {
      const own = gig && it.name && !/pause/i.test(it.name);   // „Zugabe“ wird zur Überschrift statt zur Pause
      if (!own) parts.push({ type: 'break', name: it.name });
      name = own ? it.name : ''; fresh = true;
      return;
    }
    if (it.type === 'block') {
      let j = i + 1;
      while (l.items[j] && l.items[j].type === 'song' && !getSong(l.items[j].id)) j++;
      if (!l.items[j] || l.items[j].type !== 'song') return;   // leerer Block
      setHead();
      parts.push({ type: 'block', name: blockName(it) });
      return;
    }
    const s = getSong(it.id);
    if (!s) return;
    setHead();
    parts.push({ type: 'song', title: s.title, artist: s.artist, key: transposeKey(s.key, s.transpose || 0, notation()), dur: songDur(s), lead: s.lead, no: s.no });
  });
  return { head, parts };
}
function viewListText(id) {
  const l = getList(id);
  if (!l || isStage()) { location.hash = l ? `#/liste/${l.id}` : '#/listen'; return; }
  const o = cleanListText(state.settings.listText), d = listTextData(l), mem = ui.listIntro || (ui.listIntro = {});
  const songs = d.parts.filter((p) => p.type === 'song');
  // Schalter nur anbieten, wenn es in dieser Liste etwas zu zeigen gibt
  const there = { key: songs.some((p) => p.key), sums: !!d.head.time, dur: songs.some((p) => p.dur), artist: songs.some((p) => p.artist), lead: songs.some((p) => p.lead),
    no: songs.some((p) => p.no), blocks: d.parts.some((p) => p.type === 'block'), bold: true };
  const text = () => listText({ ...d.head, intro: mem[l.id] }, d.parts, o);
  const canShare = !!navigator.share;
  shell('lists', `<div class="pdfbar">
    <a class="btn ghost backlink" href="#/liste/${l.id}">${I.left} Zur Setliste</a>
    <h1>Setliste als Text</h1>
    <div class="row">${LIST_TEXT.filter(([k]) => there[k]).map(([k, t]) => `<button type="button" class="chip${o[k] ? ' on' : ''}" data-lt="${k}" aria-pressed="${o[k]}">${t}</button>`).join('')}</div>
    <label class="f"><span>Nachricht davor (freiwillig)</span><textarea id="ltIntro" rows="2" placeholder="z. B. Treffpunkt 18 Uhr, Soundcheck 19 Uhr"></textarea></label>
    <div class="row">${canShare ? `<button class="btn primary" id="ltShare">${I.share} Teilen …</button>` : ''}<button class="btn${canShare ? '' : ' primary'}" id="ltCopy">${I.copy} Text kopieren</button></div>
    <div class="msgprev" id="ltPrev" aria-label="Vorschau"></div></div>`);
  const ta = $('#ltIntro');
  ta.value = mem[l.id] || '';
  // Vorschau wie in WhatsApp: *fett* und _kursiv_ sichtbar machen (erst nach esc, also kein fremdes HTML)
  const paint = () => {
    const t = esc(text());
    $('#ltPrev').innerHTML = o.bold ? t.replace(/^\*([^*\n]+)\*/gm, '<b>$1</b>').replace(/^_([^_\n]+)_$/gm, '<i>$1</i>') : t;
  };
  paint();
  ta.oninput = () => { mem[l.id] = ta.value; paint(); };
  app.querySelectorAll('[data-lt]').forEach((b) => b.onclick = () => {
    const k = b.dataset.lt;
    o[k] = !o[k];
    state.settings.listText = { ...o }; persist();
    b.classList.toggle('on', o[k]); b.setAttribute('aria-pressed', o[k]);
    paint();
  });
  if (canShare) $('#ltShare').onclick = () => {
    // Direkt im Klick teilen (vorher kein await), sonst lehnt Safari ab. Ohne title: manche Apps setzen ihn sonst vor den Text
    navigator.share({ text: text() }).then(() => toast('Setliste weitergegeben'))
      .catch((e) => { if (!e || e.name !== 'AbortError') toast('Teilen hat nicht geklappt – nimm „Text kopieren“', 4000, true); });
  };
  $('#ltCopy').onclick = () => copyText(text(), 'Kopieren hat nicht geklappt – markiere den Text in der Vorschau');
}

function viewList(id) {
  const l = getList(id);
  if (!l) { location.hash = '#/listen'; return; }
  const gig = l.kind === 'gig';
  // Bearbeiten-Modus (seit 0.1.81, mit dem Nutzer entschieden): Griff, ▲ ▼ ✕, Name/Datum, „Hinzufügen“ und Stände
  // erscheinen erst nach „Bearbeiten“ – vorher ist die Liste nur zum Lesen und Öffnen. Nie auf der Bühne.
  const editing = !isStage() && ui.listEdit === l.id;
  const sets = setsOf(l);
  const total = sets.reduce((a, x) => a + x.sec, 0), totalNo = sets.reduce((a, x) => a + x.noDur, 0), totalGuess = sets.reduce((a, x) => a + x.guess, 0);
  const inList = new Set(songItems(l).map((it) => it.id));
  const q = (ui.listSearch || '').toLowerCase();
  const pick = sortedSongs().filter((s) => !inList.has(s.id) && (!q || hay(s).includes(q)));
  // Nach einer Nummer gesucht (Zuruf in der Probe: „die 12“) → der Song mit genau dieser Nummer steht vorn
  const qNo = /^\d+$/.test(q.trim()) ? +q.trim() : 0;
  if (qNo) pick.sort((a, b) => (b.no === qNo) - (a.no === qNo));
  const grip = editing ? `<span class="drag">${I.grip}</span>` : '';
  const edit = !editing ? '' : `<span class="ed"><button class="btn ghost" data-up aria-label="Nach oben">${I.up}</button><button class="btn ghost" data-down aria-label="Nach unten">${I.down}</button><button class="btn ghost danger" data-rm aria-label="Aus der Liste nehmen">${I.close}</button></span>`;
  // Einfügeziel (seit 0.1.57): ein Block oder eine Pause, an deren Stelle neue Songs aus „Hinzufügen“ kommen; sonst Ende
  // der Liste. Gemerkt wird das Listenelement selbst (Ziehen/▲▼ behalten es), nicht die Position. Gilt nur in dieser Liste.
  if (ui.addTo && (ui.addTo.list !== l.id || !l.items.includes(ui.addTo.item))) ui.addTo = null;
  const target = ui.addTo ? ui.addTo.item : null;
  const targetText = !target ? 'ans Ende der Liste'
    : target.type === 'block' ? `ans Ende von „${blockName(target)}“` : `ans Ende des Sets vor „${target.name || 'Pause'}“`;
  /** Stelle für einen neuen Song: Block → vor dem nächsten Block bzw. der nächsten Pause; Pause → direkt davor. */
  const insertAt = () => {
    const t = target ? l.items.indexOf(target) : -1;
    if (t < 0) return l.items.length;
    if (target.type === 'break') return t;
    let j = t + 1;
    while (j < l.items.length && l.items[j].type === 'song') j++;
    return j;
  };
  const tgtBtn = (it, i) => !editing ? '' : `<button class="btn ghost tgt${it === target ? ' on' : ''}" data-tgt="${i}" title="Neue Songs aus „Hinzufügen“ kommen hierher">${it === target ? I.check + ' Einfügeziel' : I.plus + ' hier einfügen'}</button>`;
  let setNo = 0, songNo = 0;
  const setHead = (name) => {
    const st = sets[setNo++];
    // Nach einer „Zugabe“ heißt der Block so, sonst wird durchgezählt
    return gig && st ? `<div class="sethead"><span>${name ? esc(name) : `Set ${setNo}`} <span class="muted">· ${st.songs.length} ${st.songs.length === 1 ? 'Song' : 'Songs'} · ${durText(st.sec, st.noDur, st.guess)}</span></span>${moodCurve(st.songs)}</div>` : '';
  };
  // Eine Set-Überschrift steht nur vor einem Song (zwei Pausen hintereinander ergeben kein leeres Set).
  // Beginnt das Set mit einem Block, steht sie vor dem Block.
  const isSongAt = (i) => {
    while (l.items[i] && l.items[i].type === 'block') i++;
    const it = l.items[i];
    return !!(it && it.type === 'song' && getSong(it.id));
  };
  const head0 = isSongAt(0) ? setHead('') : '';
  const insts = shows('mine') ? listInsts(l) : new Map();
  const casts = listCast(l);
  // Blöcke (seit 0.1.50): Auswertung pro Block, Gesangswechsel innerhalb eines Blocks markieren
  const blockAt = new Map(blocksOf(l.items, (it) => (it.type === 'song' ? getSong(it.id) || null : null)).map((b) => [b.at, { ...b, r: blockCheck(b, casts) }]));
  const vocChanged = new Set([...blockAt.values()].flatMap((b) => [...b.r.vocAt]));
  // Hinweise vor einem Song (Umbau, eigenes Instrument). Am Blockanfang stehen sie vor der Block-Überschrift.
  const hintsAt = (pos) => { const cp = casts.get(pos), gi = insts.get(pos); return `${cp ? castSwitchHtml(cp.changes) : ''}${gi && gi.change ? instSwitchHtml(gi.inst) : ''}`; };
  const hintMoved = new Set();
  const rows = l.items.map((it, i) => {
    if (it.type === 'block') {
      const b = blockAt.get(i), r = b.r, kind = cleanKind(it.kind);
      const first = b.songs[0];
      if (first) hintMoved.add(first.pos);
      return `${first ? hintsAt(first.pos) : ''}<div class="lrow blk${it === target ? ' target' : ''}" data-i="${i}">${grip}<span class="bk-ic">${I.block}</span>
        <div class="bmain">
          ${editing ? `<div class="bedit">
            <input type="text" data-bname="${i}" value="${esc(it.name || '')}" placeholder="${esc(blockName(it))}" aria-label="Name des Blocks">
            <select data-bkind="${i}" aria-label="Charakter des Blocks">${Object.entries(BLOCK_KINDS).map(([k, v]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${k ? v : 'frei (nur Wechsel zählen)'}</option>`).join('')}</select>
            ${kind === 'stimme' ? `<input type="text" data-bwho="${i}" list="bwho-list" value="${esc(it.who || '')}" placeholder="Wer singt?" aria-label="Wer singt in diesem Block">` : ''}
          </div>` : `<b class="bname">${esc(blockName(it))}</b>`}
          <div class="binfo">${kind ? `<span class="badge bkind">${kind === 'stimme' ? `${I.mic} ${esc(it.who || 'Lead')}` : esc(BLOCK_KINDS[kind])}</span>` : ''}<span>${b.songs.length} ${b.songs.length === 1 ? 'Song' : 'Songs'} · ${durText(r.sec, r.noDur, r.guess)}</span>${moodCurve(b.songs.map((x) => x.song))}${b.songs.length > 1 ? `<span class="prep-only">${changesHtml(r)}</span>` : ''}</div>
          <div class="prep-only">${notesHtml(r.notes)}</div>
        </div>${tgtBtn(it, i)}${edit}</div>`;
    }
    if (it.type === 'break') {
      return `<div class="lrow brk${it === target ? ' target' : ''}" data-i="${i}">${grip}<span class="pz">${I.pause}</span>
        ${editing ? `<input type="text" data-brk="${i}" value="${esc(it.name)}" placeholder="Pause">` : `<b>${esc(it.name || 'Pause')}</b>`}${tgtBtn(it, i)}${edit}</div>${isSongAt(i + 1) ? setHead(!it.name || /pause/i.test(it.name) ? '' : it.name) : ''}`;
    }
    const s = getSong(it.id);
    if (!s) return '';
    songNo++;
    const gi = insts.get(i), cp = casts.get(i);
    const sub = [s.artist ? esc(s.artist) : '', vocHtml(s, vocChanged.has(i))].filter(Boolean).join(' · ');
    // Die Hinweise sind keine .lrow: Ziehen und ▲/▼ zählen nur Songs und Pausen
    return `${hintMoved.has(i) ? '' : hintsAt(i)}<div class="lrow" data-i="${i}">${grip}<span class="no">${songNo}</span>
      <a class="lt" href="#/song/${s.id}" data-open="${i}"><span class="t">${esc(s.title)}${noTag(s)}</span><span class="a">${sub}</span>${cp && cp.dev.length ? `<span class="cdev">${esc(castText(cp.dev))}</span>` : ''}${rehLine(s)}</a>
      <span class="meta"><span class="ext">${gi ? instBadge(gi.inst) : ''}${moodHtml(s.mood) || s.bpm ? `<span class="tmp">${moodHtml(s.mood)}${s.bpm ? `<span class="bpm" title="Tempo">${s.bpm}</span>` : ''}</span>` : ''}${snapBadge(s)}</span>${colsHtml(s)}</span>${edit}</div>`;
  }).join('');

  const n = songItems(l).length;
  const info = [KIND[l.kind] || 'Liste', l.date ? new Date(l.date).toLocaleDateString('de-DE') : '', `${n} ${n === 1 ? 'Song' : 'Songs'}`, durText(total, totalNo, totalGuess)].filter(Boolean).join(' · ');
  shell('lists', `
    <a class="btn ghost backlink" href="#/listen">${I.left} Alle Setlisten</a>
    <div class="lhead">
      <div class="ltitles"><h1 id="lTitle">${esc(l.name)}</h1><div class="muted">${info}</div></div>
      <div class="row">
        <button class="btn prep-only${editing ? ' primary' : ''}" id="editList">${editing ? I.check + ' Fertig' : I.edit + ' Bearbeiten'}</button>
        ${moreMenu(`<button class="btn ghost" id="toSnap">${I.pin} Stand festhalten / zurückholen</button>
          <button class="btn ghost" id="copyList" title="Neue Liste mit derselben Reihenfolge, z. B. als Vorlage für den nächsten Auftritt">${I.copy} Kopie anlegen</button>
          ${n ? `<a class="btn ghost" href="#/listentext/${l.id}">${I.chat} Als Text teilen (WhatsApp)</a>` : ''}
          ${n ? `<a class="btn ghost" id="pdfList" href="#/pdf/liste/${l.id}">${I.doc} Blätter als PDF / drucken</a>` : ''}
          <button class="btn ghost danger" id="delList">${I.trash} Liste löschen</button>`)}
        ${n && !editing ? '<button class="btn live" id="startList">' + I.play + ' <span class="lbl-long">Ab dem ersten Song</span><span class="lbl-short">Start</span></button>' : ''}
      </div>
    </div>
    ${editing ? `<div class="card stack">
      <div class="grid2">
        <label class="f"><span>Name</span><input type="text" id="l-name" value="${esc(l.name)}"></label>
        <label class="f"><span>Datum (optional)</span><input type="date" id="l-date" value="${esc(l.date || '')}"></label>
      </div>
      <div class="row"><span class="chip ${gig ? 'on' : ''}" data-kind="gig">Auftritt (mit Sets und Pausen)</span><span class="chip ${gig ? '' : 'on'}" data-kind="probe">Probe</span></div>
    </div>` : ''}
    ${l.missing && l.missing.length ? `<div class="notice small prep-only">Nicht in der App gefunden und deshalb ausgelassen: ${esc(l.missing.join(', '))}. <button class="btn ghost" id="missOk">Hinweis ausblenden</button></div>` : ''}
    ${editing ? '' : missingHtml(l)}
    <datalist id="bwho-list">${singerNames().map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
    <div class="listrows${editing ? ' editing' : ''}" id="rows">${head0}${rows}</div>
    ${l.items.length ? '' : '<p class="muted">Die Liste ist noch leer.</p>'}
    ${editing ? '' : `<button class="btn prep-only addmore" id="addMore">${I.plus} Songs hinzufügen</button>`}

    ${!editing ? '' : `<div>
      <h2 id="addHead">Hinzufügen</h2>
      <div class="card stack">
        <div class="addto${target ? ' on' : ''}">→ Neue Songs kommen <b>${esc(targetText)}</b>.
          ${target ? '<button class="btn ghost" id="tgtOff">Stattdessen ans Ende der Liste</button>'
            : '<span class="muted small">Mit „' + I.plus + ' hier einfügen“ an einem Block oder einer Pause wählst du eine andere Stelle.</span>'}</div>
        <div class="row"><input type="search" id="l-q" placeholder="Song oder Nummer – Enter fügt hinzu" value="${esc(ui.listSearch || '')}" style="flex:1;min-width:200px" enterkeyhint="done" autocomplete="off">
          <button class="btn" id="addBlock" title="Block-Überschrift, z. B. „Party-Block“ – kommt ans Ende, am Griff links an die richtige Stelle ziehen">+ Block</button>
          ${gig ? '<button class="btn" id="addBreak">+ Pause</button>' : ''}</div>
        <div class="row">${pick.map((s) => `<span class="chip" data-add="${s.id}">+ ${esc(s.title)}</span>`).join('') || '<span class="muted small">Kein weiterer Song gefunden.</span>'}</div>
      </div>

      <h2 id="snapHead">Stand festhalten</h2>
      <div class="card stack">
        <p class="small muted" style="margin:0">Speichert die Reihenfolge von jetzt als Kopie, z. B. am Ende einer Probe. Ohne Namen wird Datum und Uhrzeit verwendet. Du arbeitest danach normal weiter und kannst jeden Stand zurückholen.</p>
        <div class="row"><input type="text" id="snapName" placeholder="Stand ${esc(fmtDate(new Date().toISOString()))}" style="flex:1;min-width:200px">
          <button class="btn primary" id="snapBtn">${I.pin} Stand festhalten</button></div>
        ${(l.snapshots || []).map((x) => `
          <div class="snap"><div style="flex:1"><b>${esc(x.name)}</b><div class="small muted">${fmtDate(x.created)} · ${plural(x.items.filter((it) => it.type === 'song' && getSong(it.id)).length, 'Song', 'Songs')}</div>
            ${ui.snapOpen === x.id ? `<ol class="small">${x.items.map((it) => (it.type === 'break' ? `<li class="muted" style="list-style:none">${I.pause} ${esc(it.name || 'Pause')}</li>`
              : it.type === 'block' ? `<li class="muted" style="list-style:none">${I.block} ${esc(blockName(it))}</li>` : (getSong(it.id) ? `<li>${esc(getSong(it.id).title)}</li>` : ''))).join('')}</ol>` : ''}</div>
            <button class="btn ghost" data-snapshow="${x.id}">${ui.snapOpen === x.id ? I.up + ' Zuklappen' : I.eye + ' Ansehen'}</button>
            <button class="btn" data-snapback="${x.id}">${I.undo} Zurückholen</button>
            <button class="btn ghost danger" data-snapdel="${x.id}">${I.close}</button></div>`).join('')}
      </div>
      <div class="row" style="margin-top:18px"><button class="btn primary" id="editDone">${I.check} Fertig</button></div>
    </div>`}`);

  const redraw = () => keepY(() => viewList(id));
  const change = (fn) => { fn(); persist(); redraw(); };
  const move = (from, to) => { if (to < 0 || to >= l.items.length || from === to) return; const [x] = l.items.splice(from, 1); l.items.splice(to, 0, x); };
  // Song aus der Liste öffnen → ◀/▶ folgt ab jetzt dieser Liste
  const openAt = (pos) => { state.settings.navList = { id: l.id, pos }; persist(); };
  app.querySelectorAll('[data-open]').forEach((a) => a.addEventListener('click', () => openAt(+a.dataset.open)));
  // Bearbeiten an/aus; „Songs hinzufügen“ und „Stand festhalten“ schalten ein und springen gleich an die Stelle
  const setEdit = (on, to) => {
    ui.listEdit = on ? l.id : null;
    if (!on) { ui.addTo = null; ui.listSearch = ''; }
    viewList(id);
    const h = to && $(to);
    if (h) h.scrollIntoView({ block: 'start' });
  };
  $('#editList').onclick = () => { setEdit(!editing); window.scrollTo(0, 0); };
  const ed = $('#editDone'); if (ed) ed.onclick = () => { setEdit(false); window.scrollTo(0, 0); };
  const am = $('#addMore'); if (am) am.onclick = () => { setEdit(true, '#addHead'); $('#l-q').focus({ preventScroll: true }); };
  const ts = $('#toSnap'); if (ts) ts.onclick = () => setEdit(true, '#snapHead');
  const start = $('#startList');
  if (start) start.onclick = () => { const pos = l.items.findIndex((it) => it.type === 'song' && getSong(it.id)); openAt(pos); location.hash = `#/song/${l.items[pos].id}`; };

  app.querySelectorAll('.lrow').forEach((row) => {
    const i = +row.dataset.i;
    const b = (sel, fn) => { const el = $(sel, row); if (el) el.onclick = fn; };
    b('[data-up]', () => change(() => move(i, i - 1)));
    b('[data-down]', () => change(() => move(i, i + 1)));
    b('[data-rm]', () => change(() => l.items.splice(i, 1)));
  });
  app.querySelectorAll('[data-brk]').forEach((el) => el.onchange = () => change(() => { l.items[+el.dataset.brk].name = el.value.trim(); }));
  app.querySelectorAll('[data-bname]').forEach((el) => el.onchange = () => change(() => { l.items[+el.dataset.bname].name = el.value.trim(); }));
  app.querySelectorAll('[data-bkind]').forEach((el) => el.onchange = () => change(() => { l.items[+el.dataset.bkind].kind = cleanKind(el.value); }));
  app.querySelectorAll('[data-bwho]').forEach((el) => el.onchange = () => change(() => { l.items[+el.dataset.bwho].who = el.value.trim(); }));
  const abk = $('#addBlock');
  if (abk) abk.onclick = () => { change(() => l.items.push({ type: 'block', name: '', kind: '' })); toast('Block steht am Ende – am Griff links an die richtige Stelle ziehen', 3500); };
  bindMissing(l);
  // Kopie (seit 0.1.59): gleiche Reihenfolge mit Pausen und Blöcken, ohne Datum und ohne festgehaltene Stände
  $('#copyList').onclick = () => {
    if (!readyToSave()) return;
    const items = JSON.parse(JSON.stringify(l.items.filter((it) => it.type !== 'song' || getSong(it.id))));
    const c = newList(l.kind, `${l.name} (Kopie)`, items);
    ui.listEdit = c.id;
    toast(`Kopie angelegt: „${c.name}“ – Name und Datum oben ändern`, 3500);
    location.hash = `#/liste/${c.id}`;
  };
  $('#delList').onclick = () => { if (confirm(`Liste „${l.name}“ mit allen festgehaltenen Ständen löschen? Die Songs selbst bleiben erhalten.`)) { deleteList(id); location.hash = '#/listen'; } };
  const mo = $('#missOk'); if (mo) mo.onclick = () => change(() => { l.missing = []; });

  if (!editing) return;   // ab hier nur Felder des Bearbeiten-Modus
  enableDrag($('#rows'), (from, to) => change(() => move(from, to)));
  $('#l-name').onchange = (e) => { l.name = e.target.value.trim() || l.name; persist(); $('#lTitle').textContent = l.name; };
  $('#l-date').onchange = (e) => { l.date = e.target.value; persist(); redraw(); };
  app.querySelectorAll('[data-kind]').forEach((c) => c.onclick = () => change(() => { l.kind = c.dataset.kind; }));
  const qi = $('#l-q');
  qi.oninput = () => { ui.listSearch = qi.value; const pos = qi.selectionStart; redraw(); const n = $('#l-q'); n.focus(); n.setSelectionRange(pos, pos); };
  // Hinzufügen leert die Suche, damit das Feld frei für den nächsten Zuruf ist; kurze Bestätigung, weil die Liste oben steht
  const addSong = (s, refocus) => {
    ui.listSearch = '';
    change(() => l.items.splice(insertAt(), 0, { type: 'song', id: s.id }));
    toast(`${s.no ? `${s.no} · ` : ''}„${s.title}“ ${targetText} gesetzt`, 2500);
    if (refocus) $('#l-q').focus();   // Enter: Tastatur bleibt offen für die nächste Nummer
  };
  // „＋ hier einfügen“: Ziel setzen (nochmal tippen = zurück auf Ende der Liste), dann zum Hinzufügen springen
  app.querySelectorAll('[data-tgt]').forEach((b) => b.onclick = () => {
    const it = l.items[+b.dataset.tgt];
    ui.addTo = it === target ? null : { list: l.id, item: it };
    redraw();
    if (ui.addTo) { const h = $('#addHead'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  const tOff = $('#tgtOff'); if (tOff) tOff.onclick = () => { ui.addTo = null; redraw(); };
  qi.onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // Reine Zahl: nur der Song mit genau dieser Nummer – „12“ soll nie aus Versehen die 112 hinzufügen
    const hit = qNo ? pick.find((s) => s.no === qNo) : pick[0];
    if (hit) { addSong(hit, true); return; }
    const there = qNo && songByNo(qNo);
    toast(there && inList.has(there.id) ? `${qNo} · „${there.title}“ steht schon in der Liste`
      : qNo ? `Kein Song mit Nummer ${qNo}` : 'Kein Song gefunden', 3000);
  };
  app.querySelectorAll('[data-add]').forEach((c) => c.onclick = () => addSong(getSong(c.dataset.add), false));
  const ab = $('#addBreak'); if (ab) ab.onclick = () => change(() => l.items.push({ type: 'break', name: 'Pause' }));

  $('#snapBtn').onclick = () => {
    const name = $('#snapName').value.trim() || `Stand ${fmtDate(new Date().toISOString())}`;
    snapshotList(l, name); toast(`Festgehalten: ${name}`); redraw();
  };
  app.querySelectorAll('[data-snapshow]').forEach((b) => b.onclick = () => { ui.snapOpen = ui.snapOpen === b.dataset.snapshow ? null : b.dataset.snapshow; redraw(); });
  app.querySelectorAll('[data-snapback]').forEach((b) => b.onclick = () => {
    // Ohne Rückfrage, aber ohne Verlust: der jetzige Stand wird vorher automatisch festgehalten
    snapshotList(l, `Vor dem Zurückholen ${fmtDate(new Date().toISOString())}`);
    restoreSnapshot(l, b.dataset.snapback); toast('Stand zurückgeholt – der vorherige wurde festgehalten'); redraw();
  });
  app.querySelectorAll('[data-snapdel]').forEach((b) => b.onclick = () => {
    if (!confirm('Diesen festgehaltenen Stand löschen?')) return;
    change(() => { l.snapshots = l.snapshots.filter((x) => x.id !== b.dataset.snapdel); });
  });
}

/** Zeilen am Griff ≡ mit dem Finger verschieben. onDrop(from, to) bekommt die Positionen in der Liste. */
function enableDrag(box, onDrop) {
  box.querySelectorAll('.drag').forEach((h) => {
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const row = h.closest('.lrow');
      const rows = [...box.querySelectorAll('.lrow')];
      const from = rows.indexOf(row);
      let ins = from;
      h.setPointerCapture(e.pointerId);
      row.classList.add('dragging');
      const clear = () => rows.forEach((r) => r.classList.remove('drop-before', 'drop-after'));
      const onMove = (ev) => {
        ins = rows.length;
        for (let k = 0; k < rows.length; k++) { const b = rows[k].getBoundingClientRect(); if (ev.clientY < b.top + b.height / 2) { ins = k; break; } }
        clear();
        if (ins < rows.length) rows[ins].classList.add('drop-before'); else rows[rows.length - 1].classList.add('drop-after');
        if (ev.clientY < 90) window.scrollBy(0, -14); else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
      };
      const onUp = () => {
        h.removeEventListener('pointermove', onMove); h.removeEventListener('pointerup', onUp); h.removeEventListener('pointercancel', onUp);
        row.classList.remove('dragging'); clear();
        const to = ins > from ? ins - 1 : ins;
        if (to !== from) onDrop(+rows[from].dataset.i, +rows[Math.min(to, rows.length - 1)].dataset.i);
      };
      h.addEventListener('pointermove', onMove); h.addEventListener('pointerup', onUp); h.addEventListener('pointercancel', onUp);
    });
  });
}

// ---------- Lexikon ----------
function viewLexikon(focusId) {
  shell('lex', `
    <h1>Sound-Lexikon</h1>
    <p class="muted">Die wichtigsten Keyboard-Klänge im Rock/Pop – und wo du sie auf dem Electro 7 findest.</p>
    <div class="lex">${LEXICON.map((l) => `
      <div class="card stack" id="lex-${l.id}" ${l.id === focusId ? 'style="border-color:var(--trigger-bg)"' : ''}>
        <h3>${esc(l.name)}</h3>
        <div>${esc(l.text)}</div>
        <div class="small muted">Beispiele: ${l.examples.map(esc).join(' · ')}</div>
        <div class="small"><b>Am Nord:</b> ${esc(SECTIONS[l.section].name)}-Sektion, Kategorie „${esc(l.cat)}“</div>
        ${(l.nord || []).length ? `<div class="small"><b>Auf deinem Nord installiert:</b><br>${l.nord.map(esc).join('<br>')}</div>` : ''}
        <div class="small">${I.bulb} ${esc(l.tip)}</div>
        ${renderPanel(l.section, { c: l.section === 'organ' ? 'org-model' : l.section === 'piano' ? 'pno-library' : 'syn-library', sel: l.section === 'organ' ? (l.cat === 'B3' ? 'B3' : 'VOX') : undefined })}
      </div>`).join('')}</div>`);
  if (focusId) { const el = $('#lex-' + focusId); if (el) el.scrollIntoView({ block: 'start' }); }
}

// ---------- Einstellungen ----------
// ---------- Packliste (seit 0.1.62) ----------
// Am 05.12.2026 mit dem Nutzer entschieden: persönlich (jeder seine eigene), keine Vorgaben im Code.
// settings.pack = { groups: [{ id, name, items: [{ id, text, done }] }] } – reist mit der eigenen Sicherung,
// nie im Paket; bei der Sicherung einer anderen Person bleibt die eigene (importBackup). Zählt nicht für die Ampel.
function cleanPack(p) {
  const groups = p && Array.isArray(p.groups) ? p.groups : [];
  return { groups: groups.filter((g) => g && typeof g === 'object').map((g) => ({
    id: String(g.id || uid()), name: String(g.name || ''),
    items: (Array.isArray(g.items) ? g.items : []).filter((x) => x && String(x.text || '').trim())
      .map((x) => ({ id: String(x.id || uid()), text: String(x.text).trim(), done: !!x.done })),
  })) };
}
function viewPack() {
  const st = state.settings;
  const pack = st.pack = cleanPack(st.pack);
  const edit = !!ui.packEdit;
  const all = pack.groups.flatMap((g) => g.items), got = all.filter((x) => x.done).length;
  const item = (g, x) => edit
    ? `<div class="pkrow"><input type="text" data-pktext="${g.id}|${x.id}" value="${esc(x.text)}" aria-label="Eintrag">
        <button class="btn ghost" data-pkup="${g.id}|${x.id}" title="Nach oben">${I.up}</button>
        <button class="btn ghost danger" data-pkdel="${g.id}|${x.id}" title="Eintrag löschen">${I.close}</button></div>`
    : `<button type="button" class="pkitem${x.done ? ' done' : ''}" data-pk="${g.id}|${x.id}" aria-pressed="${x.done}"><span class="pkbox">${x.done ? I.check : ''}</span><span>${esc(x.text)}</span></button>`;
  const group = (g) => {
    const n = g.items.filter((x) => x.done).length;
    return `<div class="card stack pkgroup">
      ${edit ? `<div class="row"><input type="text" data-pkgname="${g.id}" value="${esc(g.name)}" placeholder="Name der Gruppe, z. B. Keyboard" style="flex:1;min-width:0;font-weight:700">
          <button class="btn ghost danger" data-pkgdel="${g.id}">${I.trash} Gruppe löschen</button></div>`
        : `<div class="row"><b style="flex:1">${esc(g.name || 'Ohne Namen')}</b><span class="muted small">${n} von ${g.items.length}</span></div>`}
      <div class="pklist">${g.items.map((x) => item(g, x)).join('') || '<span class="muted small">Noch keine Einträge.</span>'}</div>
      ${edit ? `<input type="text" data-pkadd="${g.id}" placeholder="+ Eintrag, z. B. Netzteil, Sustain-Pedal … (Enter)" autocomplete="off">` : ''}
    </div>`;
  };
  shell('lists', `
    <div class="row"><a class="btn ghost" href="#/listen">${I.left} Setlisten</a></div>
    <div class="row" style="margin:8px 0 6px">
      <h1 style="margin:0;flex:1;white-space:nowrap">${I.bag} Packliste</h1>
      ${all.length && !edit ? `<button class="btn" id="pkReset">${I.reset} Alle Haken zurücksetzen</button>` : ''}
      <button class="btn ${edit ? 'primary' : ''}" id="pkEdit">${edit ? I.check + ' Fertig' : I.edit + ' Bearbeiten'}</button>
    </div>
    <p class="muted" style="margin-top:0">Deine eigene Liste für den Auftritt – nur auf deinen Geräten, sie geht nicht im Band-Paket mit.
      ${all.length ? `<b class="${got === all.length ? 'pkall' : ''}">${got === all.length ? I.check + ' Alles eingepackt' : `${got} von ${all.length} eingepackt`}</b>` : ''}</p>
    ${pack.groups.map(group).join('')}
    ${!pack.groups.length ? '<p class="muted">Noch leer. Tippe auf „Bearbeiten“ und lege eine Gruppe an, z. B. „Keyboard“, „Kabel“ oder „Sonstiges“.</p>' : ''}
    ${edit ? '<div class="row" style="margin-top:12px"><input type="text" id="pkNewGroup" placeholder="+ Neue Gruppe (Enter)" style="flex:1;min-width:200px" autocomplete="off"></div>' : ''}`);

  const redraw = () => keepY(viewPack);
  const find = (key) => { const [gid, iid] = key.split('|'); const g = pack.groups.find((x) => x.id === gid); return { g, x: g && iid ? g.items.find((y) => y.id === iid) : null }; };
  $('#pkEdit').onclick = () => { ui.packEdit = !edit; redraw(); };
  const rs = $('#pkReset');
  if (rs) rs.onclick = () => {
    if (!confirm('Alle Haken zurücksetzen? Die Einträge bleiben, nur die Haken werden entfernt – z. B. vor dem nächsten Auftritt.')) return;
    all.forEach((x) => { x.done = false; }); persist(); redraw();
  };
  // Abhaken: nur die Zeile umschalten, nicht neu zeichnen (Liste springt nicht)
  app.querySelectorAll('[data-pk]').forEach((b) => b.onclick = () => {
    const { x } = find(b.dataset.pk); if (!x) return;
    x.done = !x.done; persist();
    b.classList.toggle('done', x.done); b.setAttribute('aria-pressed', x.done); b.querySelector('.pkbox').innerHTML = x.done ? I.check : '';
    const now = all.filter((y) => y.done).length;
    const info = app.querySelector('p.muted b'); if (info) { info.innerHTML = now === all.length ? I.check + ' Alles eingepackt' : `${now} von ${all.length} eingepackt`; info.classList.toggle('pkall', now === all.length); }
    const card = b.closest('.pkgroup'), g = find(b.dataset.pk).g, cnt = card && card.querySelector('.row .muted.small');
    if (cnt && g) cnt.textContent = `${g.items.filter((y) => y.done).length} von ${g.items.length}`;
  });
  const onEnter = (el, fn) => { el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } }; };
  const ng = $('#pkNewGroup');
  if (ng) {
    const add = () => { const name = ng.value.trim(); if (!name) return; pack.groups.push({ id: uid(), name, items: [] }); persist(); redraw(); const n = app.querySelector(`[data-pkadd="${pack.groups[pack.groups.length - 1].id}"]`); if (n) n.focus(); };
    onEnter(ng, add); ng.onchange = add;
  }
  app.querySelectorAll('[data-pkadd]').forEach((el) => {
    const add = () => { const t = el.value.trim(); if (!t) return; const { g } = find(el.dataset.pkadd); if (!g) return; g.items.push({ id: uid(), text: t, done: false }); persist(); redraw(); const n = app.querySelector(`[data-pkadd="${g.id}"]`); if (n) n.focus(); };
    onEnter(el, add);
  });
  app.querySelectorAll('[data-pktext]').forEach((el) => el.onchange = () => { const { g, x } = find(el.dataset.pktext); if (!x) return; const t = el.value.trim(); if (t) x.text = t; else g.items.splice(g.items.indexOf(x), 1); persist(); redraw(); });
  app.querySelectorAll('[data-pkgname]').forEach((el) => el.onchange = () => { const { g } = find(el.dataset.pkgname); if (g) { g.name = el.value.trim(); persist(); } });
  app.querySelectorAll('[data-pkdel]').forEach((b) => b.onclick = () => { const { g, x } = find(b.dataset.pkdel); if (!x) return; g.items.splice(g.items.indexOf(x), 1); persist(); redraw(); });
  app.querySelectorAll('[data-pkup]').forEach((b) => b.onclick = () => { const { g, x } = find(b.dataset.pkup); if (!x) return; const i = g.items.indexOf(x); if (i > 0) { g.items.splice(i, 1); g.items.splice(i - 1, 0, x); persist(); redraw(); } });
  app.querySelectorAll('[data-pkgdel]').forEach((b) => b.onclick = () => {
    const { g } = find(b.dataset.pkgdel); if (!g) return;
    if (g.items.length && !confirm(`Gruppe „${g.name || 'ohne Namen'}“ mit ${g.items.length} ${g.items.length === 1 ? 'Eintrag' : 'Einträgen'} löschen?`)) return;
    pack.groups.splice(pack.groups.indexOf(g), 1); persist(); redraw();
  });
}

// ---------- Technik: Kanalliste und Bühnenplan (seit 0.1.63, Logik in js/tech.js) ----------
// Lesen ist die Standardansicht (für den Aufbau, auch am Handy), „Bearbeiten“ schaltet auf Eingabefelder.
// settings.tech gehört der Band: geht im Band-Paket mit, zählt für die Ampel.
function viewTech() {
  const st = state.settings;
  const tech = st.tech = st.tech && typeof st.tech === 'object' ? st.tech : {};
  tech.channels = Array.isArray(tech.channels) ? tech.channels.filter((x) => x && typeof x === 'object') : [];
  tech.plot = tech.plot && typeof tech.plot === 'object' ? tech.plot : {};
  tech.channels.forEach((x) => { if (!x.id) x.id = uid(); });
  const edit = !!ui.techEdit && !isStage();
  const rows = tech.channels;
  const names = [...new Set([...cleanCast(st.lineup).map((r) => r.who), ...rows.map((r) => (r.who || '').trim())].filter(Boolean))];
  const used = CH_FIELDS.filter(([f]) => rows.some((r) => (r[f] || '').trim()));   // Lesen: nur Spalten mit Inhalt
  const cell = (k) => (tech.plot[k] || '').trim();

  const readTable = rows.length ? `<div class="techtable-wrap"><table class="techtable"><thead><tr>${used.map(([, h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${used.map(([f]) => `<td class="tc-${f}">${esc(r[f] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : '<p class="muted">Noch keine Kanäle eingetragen.</p>';
  const editTable = `<div class="stack techedit">${rows.map((r, i) => `
      <div class="techrow" data-tr="${i}">${CH_FIELDS.map(([f, h, ph]) => `<label class="f tf-${f}"><span>${esc(h)}</span><input type="text" data-tf="${f}" value="${esc(r[f] || '')}" placeholder="${esc(ph)}"${f === 'who' ? ' list="tech-who"' : ''}${f === 'ch' ? ' inputmode="numeric"' : ''}></label>`).join('')}
        <div class="row tr-btns"><button class="btn ghost" data-tup="${i}" title="Nach oben">${I.up}</button><button class="btn ghost danger" data-tdel="${i}" title="Zeile löschen">${I.close}</button></div></div>`).join('')}
      <div class="row"><button class="btn" id="techAdd">+ Kanal</button></div>
      <datalist id="tech-who">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></div>`;
  const plot = `<div class="plotgrid${edit ? ' editing' : ''}">
      <div></div>${PLOT_COLS.map(([, c]) => `<div class="pg-head">${c}</div>`).join('')}
      ${PLOT_ROWS.map(([r, rn]) => `<div class="pg-row">${rn}</div>${PLOT_COLS.map(([c]) => edit
        ? `<textarea data-plot="${r + c}" rows="2" placeholder="wer / was?">${esc(cell(r + c))}</textarea>`
        : `<div class="pg-cell${cell(r + c) ? '' : ' empty'}">${esc(cell(r + c)) || '·'}</div>`).join('')}`).join('')}
    </div>
    <div class="pg-audience">${I.down} Publikum ${I.down}</div>`;

  shell('lists', `
    <div class="row"><a class="btn ghost" href="#/listen">${I.left} Setlisten</a></div>
    <div class="row" style="margin:8px 0 6px">
      <h1 style="margin:0;flex:1;white-space:nowrap">${I.sliders} Technik</h1>
      <button class="btn prep-only ${edit ? 'primary' : ''}" id="techEdit">${edit ? I.check + ' Fertig' : I.edit + ' Bearbeiten'}</button>
    </div>
    <p class="muted" style="margin-top:0">Kanalliste und Bühnenplan für euren Aufbau. Gehört der ganzen Band und geht im Band-Paket mit.</p>
    <h2>Kanalliste</h2>
    ${edit ? editTable : readTable}
    <h2>Bühnenplan</h2>
    <p class="small muted" style="margin-top:0">Aus Sicht des Publikums: links ist von vorne gesehen links.</p>
    ${!edit && !Object.keys(tech.plot).some((k) => cell(k)) ? '<p class="muted">Noch nichts eingetragen.</p>' : plot}`);

  const redraw = () => keepY(viewTech);
  $('#techEdit').onclick = () => { ui.techEdit = !edit; redraw(); };
  if (!edit) return;
  // Textfelder speichern beim Verlassen, ohne neu zu zeichnen (Fokus bleibt beim Weiter-Tippen)
  app.querySelectorAll('.techrow').forEach((row) => {
    const r = rows[+row.dataset.tr];
    row.querySelectorAll('[data-tf]').forEach((el) => el.onchange = () => { r[el.dataset.tf] = el.value.trim(); persist(); });
  });
  app.querySelectorAll('[data-plot]').forEach((el) => el.onchange = () => {
    const v = el.value.trim();
    if (v) tech.plot[el.dataset.plot] = v; else delete tech.plot[el.dataset.plot];
    persist();
  });
  $('#techAdd').onclick = () => {
    const nums = rows.map((r) => parseInt(r.ch, 10)).filter((n) => n > 0);
    rows.push({ id: uid(), ch: String(nums.length ? Math.max(...nums) + 1 : 1), src: '', who: '', input: '', mic: '', stand: '', note: '' });
    persist(); redraw();
    const last = app.querySelector(`.techrow[data-tr="${rows.length - 1}"] [data-tf="src"]`); if (last) last.focus();
  };
  app.querySelectorAll('[data-tup]').forEach((b) => b.onclick = () => { const i = +b.dataset.tup; if (i > 0) { rows.splice(i - 1, 0, rows.splice(i, 1)[0]); persist(); redraw(); } });
  app.querySelectorAll('[data-tdel]').forEach((b) => b.onclick = () => {
    const i = +b.dataset.tdel, r = rows[i];
    const filled = CH_FIELDS.filter(([f]) => f !== 'ch' && (r[f] || '').trim()).length;
    if (filled && !confirm(`Kanal ${r.ch || ''} ${r.src ? `(${r.src}) ` : ''}löschen?`)) return;
    rows.splice(i, 1); persist(); redraw();
  });
}

// ---------- Automatische Stände in den Einstellungen (seit 0.1.60) ----------
// Liste wird nachgeladen (IndexedDB antwortet erst später). Zeigt die neuesten 5, auf Wunsch alle.
async function fillStaende(all = false) {
  const box = $('#standList');
  if (!box) return;
  let list;
  try { list = await listStaende(); } catch (e) {
    box.innerHTML = '<span class="small muted">In diesem Browser können keine automatischen Stände abgelegt werden.</span>';
    return;
  }
  if (!document.body.contains(box)) return;   // Ansicht inzwischen gewechselt
  if (!list.length) { box.innerHTML = '<span class="small muted">Noch keine Stände – der erste entsteht, sobald du etwas änderst.</span>'; return; }
  const shown = all ? list : list.slice(0, 5);
  const label = (x) => (x.kind === 'tag' ? `Stand vom ${fmtDate(x.at)}` : `${x.reason || 'Vorher'} · ${fmtDate(x.at)}`);
  box.innerHTML = shown.map((x) => `
    <div class="standrow"><div><b>${esc(label(x))}</b><div class="small muted">${x.songs} ${x.songs === 1 ? 'Song' : 'Songs'}, ${x.lists} ${x.lists === 1 ? 'Setliste' : 'Setlisten'}</div></div>
      <button class="btn" data-standback="${esc(x.id)}">${I.undo} Zurückholen</button></div>`).join('')
    + (list.length > shown.length ? `<button class="btn ghost" id="standAll">Alle ${list.length} Stände zeigen</button>` : '');
  const more = $('#standAll'); if (more) more.onclick = () => fillStaende(true);
  box.querySelectorAll('[data-standback]').forEach((b) => b.onclick = async () => {
    const x = list.find((y) => y.id === b.dataset.standback);
    if (!x || !readyToSave()) return;
    if (!confirm(`${label(x)} zurückholen (${plural(x.songs, 'Song', 'Songs')}, ${plural(x.lists, 'Setliste', 'Setlisten')})?\n\nDer jetzige Stand wird vorher selbst als Stand abgelegt – du kannst also wieder zurück. Die Sicherungs-Ampel ändert sich dadurch nicht.`)) return;
    try {
      const rec = await getStand(x.id);
      if (!rec) { toast('Dieser Stand ist nicht mehr da.', 4000, true); return; }
      await standBefore('Vor dem Zurückholen');
      toast(restoreStand(rec.data) ? `Zurückgeholt: ${label(x)}` : 'Zurückholen fehlgeschlagen', 3500);
    } catch (err) { toast(err.message || 'Zurückholen fehlgeschlagen', 6000, true); return; }
    route();
  });
}

// ---------- Startbildschirm und Kurzeinweisung (seit 0.1.52) ----------
// Am 01.12.2026 mit dem Nutzer entschieden: Der Startbildschirm erscheint nur, solange im Profil kein Name steht,
// nie auf der Bühne und nur beim Start der App auf der Songliste (nicht bei einem Link direkt in einen Song).
// Kein Pop-up, sondern eine eigene Seite. Die Kurzeinweisung (#/einweisung) ist jederzeit über die Einstellungen erreichbar.
let startPending = true;   // nur beim ersten route() nach dem Laden prüfen (siehe route())
const wantsStart = (view) => !view && !isStage() && !profile().name;

function viewStart() {
  shell('', `
    <div class="welcome">
      <div class="wlogo"><i></i>SoulTape Stage</div>
      <p>Leadsheets, Setlisten und Ablauf für die ganze Band – auf iPad, Handy und PC, auch ohne Internet.</p>
      <div class="wbtns">
        <a class="btn primary" href="#/einweisung">Kurzeinweisung (2 Minuten)</a>
        <button class="btn" id="toApp">Weiter zur App</button>
      </div>
      <p class="small muted">Diese Seite erscheint beim Start, bis du in der Einweisung oder unter Einstellungen deinen Namen eingetragen hast.</p>
    </div>`);
  $('#toApp').onclick = () => { if ((location.hash || '#/') === '#/') viewSongs(); else location.hash = '#/'; };
}

// Tipps je Rolle: nur, was die App wirklich anzeigt (Anzeige-Schalter der Rolle, siehe ROLES)
const ROLE_TIPS = {
  keyboard: 'Unter jedem Song steht der Nord-Sound mit Speicherplatz. „Anleitung am Nord“ zeigt Schritt für Schritt, welche Regler du stellst. Magenta-Balken im Blatt sind Soundwechsel.',
  vocals: 'Akkorde sind ausgeblendet, du siehst nur Text, Abschnitte und Hinweise. Schilder mit ' + I.mic + ' an den Abschnitten zeigen, wer singt.',
  guitar: 'Unter Einstellungen → „Mein Sound“ trägst du deine Gitarren und Effekte ein. Beim Song siehst du dann oben, was du wo einstellst. Dort trägst du auch einen Kapodaster ein – das Blatt zeigt dann die Griffe.',
  bass: 'Unter Einstellungen → „Mein Sound“ trägst du deine Bässe und Effekte ein. Beim Song siehst du dann oben, was du wo einstellst.',
  drums: 'Hat ein Song ein Tempo, pendelt oben ein Ball im Takt (Knopf ' + I.metro + '). Tippst du auf die Leiste, läuft er ab diesem Schlag mit der Band.',
  mixer: 'Beim Song steht oben der Wing-Snapshot, daneben der des nächsten Songs. Schilder an den Abschnitten zeigen, wer singt, wo Solos sind und welche Effekte gebraucht werden. Unter Setlisten → „' + I.sliders + ' Technik“ stehen Kanalliste und Bühnenplan.',
};
/** Tipp einer Rolle – bei Gesang abhängig davon, ob eine andere Rolle die Akkorde einschaltet (z. B. Keyboard + Gesang). */
const roleTip = (k) => (k === 'vocals' && shows('chords')
  ? 'Schilder mit ' + I.mic + ' an den Abschnitten zeigen, wer singt. Die Akkorde bleiben für deine andere Rolle an – brauchst du sie nicht, schalte sie unter Einstellungen → Anzeigen aus.'
  : ROLE_TIPS[k] || ROLE_TIPS.keyboard);
const INTRO_STEPS = 3;

function viewIntro(arg) {
  const step = Math.min(INTRO_STEPS, Math.max(1, parseInt(arg, 10) || 1));
  const st = state.settings;
  const roles = myRoles();
  const phone = isPhone();
  const chip = (k, r) => `<span class="chip ${roles.includes(k) ? 'on' : ''}" data-irole="${k}">${roles.includes(k) ? I.check + ' ' : ''}${r.name}</span>`;
  const bodies = {
    1: `<h1>Wer bist du?</h1>
      <p class="muted">Dein Name steht auf Paketen, die du verschickst. Die Rolle stellt ein, was du siehst – Akkorde, Nord-Sounds, Metronom, Mischpult. Jeder Punkt lässt sich später unter Einstellungen einzeln ändern.</p>
      <div class="card stack">
        <label class="f"><span>Vorname</span><input type="text" id="in-name" value="${esc(profile().name)}" placeholder="Vorname" autocomplete="given-name"></label>
        <div><b>Ich spiele / mache</b> <span class="muted small">(mehrere möglich, z. B. Keyboard + Gesang)</span><div class="row" style="margin-top:6px">
          ${Object.entries(ROLES).map(([k, r]) => chip(k, r)).join('')}</div></div>
      </div>`,
    2: `<h1>So bedienst du die App</h1>
      <ul class="introtips">
        <li><b>Song öffnen:</b> in der Songliste oder in einer Setliste antippen. Oben suchst du nach Titel oder Songnummer. Mit den zwei Auswahlfeldern unter der Suche grenzt du die Songliste ein und sortierst sie, z. B. nur Songs ohne Blatt oder nach Tempo. Seltenes wie Importieren und Teilen steckt hinter „${I.more}“. Solange ein Song offen ist, bleibt der Bildschirm an.</li>
        <li><b>Blättern:</b> rechts ins Blatt tippen = weiter, links tippen = zurück. Normal wischen geht natürlich auch. In der Vorbereitung springen die Knöpfe über dem Blatt (Intro, Verse, Chorus …) direkt zu einem Abschnitt; auf der Bühne sind sie ausgeblendet.</li>
        <li><b>Startton:</b> ${I.note} neben der Tonart spielt den Grundton der Tonart – zum Einsingen oder Einstimmen. Der Knopf erscheint, sobald beim Song eine Tonart eingetragen ist.</li>
        <li><b>Song zurufen:</b> Die Nummer neben dem Titel öffnet eine Ziffernreihe. Nummer tippen, Song antippen – auch auf der Bühne.</li>
        <li><b>Tonart ändern:</b> − und + neben der Tonart.${phone ? ' Am Handy' : ' Auf der Bühne'} tippst du dafür erst auf die Tonart, damit nichts aus Versehen verstellt wird.</li>
        <li><b>Automatisch scrollen:</b> „Scrollen ${I.play}“ startet, − und + machen es langsamer oder schneller${phone ? ` (am Handy hinter ${I.sliders})` : ''}. Das Tempo merkt sich die App pro Song.</li>
        <li><b>Setliste spielen:</b> Liste öffnen → „${I.play} ${phone ? 'Start' : 'Ab dem ersten Song'}“. ${phone ? `Danach führt der große Knopf über dem Blatt zum nächsten Song, ${I.left} oben zum vorigen, Pausen inklusive.` : `Danach führen ${I.left} und ${I.right} oben durch die Liste, Pausen inklusive.`}</li>
        <li><b>Setliste bauen:</b> Liste öffnen → „${I.plus} Songs hinzufügen“ oder oben „${I.edit} Bearbeiten“. Songnummer tippen und Enter drücken – der Song kommt ans Ende der Liste. Tippst du vorher an einem Block oder einer Pause auf „${I.plus} hier einfügen“, landen neue Songs direkt dort. Mit ${I.grip} ziehst du einen Song an eine andere Stelle. „${I.check} Fertig“ schließt das Bearbeiten, dann verschiebst du nichts aus Versehen.</li>
        <li><b>Für die Probe:</b> Im Song hinter „${I.more}“ → „${I.todo} Punkt für die Probe“ notierst du, was noch hakt, und ob der Song „neu“ ist, ihr ihn „üben“ müsst oder er „sitzt“. Setlisten → „${I.plus} Probe“ schlägt daraus die nächste Probe vor.</li>
        <li><b>Hörbeispiel:</b> Im Song hinter „${I.more}“ öffnet „${I.phones} Spotify“, „YouTube“ oder „Apple Music“ genau die Aufnahme, nach der ihr spielt. Den Link trägst du unter „Song bearbeiten“ ein (in der Musik-App: Teilen → Link kopieren); er geht im Band-Paket an alle.</li>
        <li><b>Neues Blatt holen:</b> In Tabs &amp; Chords beim Stück Teilen → „Open with…“ → „Copy“. Dann in der Songliste „${I.more}“ → „${I.clip} Aus Zwischenablage“ antippen (neuer Song) oder dasselbe im Song hinter „${I.more}“, Vorschau ansehen, „${I.save} Als Fassung speichern“. Dateien, z. B. aus OnSong, gehen über „${I.import} Leadsheets importieren“.</li>
        <li><b>Bühne:</b> Der Schalter oben rechts zeigt, wo du bist: „Vorbereitung“ (am Handy „Vorb.“) oder „Bühne“ – die hinterlegte Seite gilt, ein Tipp auf die andere wechselt. Auf der Bühne fehlen Bearbeiten und Einstellungen, damit nichts aus Versehen passiert. Kannst du nichts bearbeiten, steht er vermutlich auf „Bühne“.</li>
        <li><b>Wiederholungen:</b> Steht im Blatt nur „Chorus“ ohne Text, zeigt die App dort den letzten Refrain noch einmal – etwas blasser, damit man sieht, dass er so nicht im Blatt steht.</li>
        <li><b>Weitere Seiten:</b> Unter „Setlisten“ findest du die „${I.bag} Packliste“ (deine eigene Liste zum Einpacken) und „${I.sliders} Technik“ (Kanalliste und Bühnenplan der Band).</li>
        <li><b>Hell oder dunkel:</b> Unter Einstellungen → Darstellung → Farben. „Hell“ ist in der Sonne besser lesbar.</li>
        ${roles.map((k) => `<li><b>Für dich als ${esc(ROLES[k].name)}:</b> ${roleTip(k)}</li>`).join('')}
      </ul>`,
    3: `<h1>Austausch und Sicherung</h1>
      <h2 style="margin-top:0">Songs von der Band holen</h2>
      <p class="muted">Die Songliste und die Setlisten bekommst du als <b>Band-Paket</b> – eine Datei, die dir jemand aus der Band schickt (z. B. per WhatsApp, Mail oder AirDrop). Speichere sie in „Dateien“ und wähle sie hier aus. Du siehst zuerst eine Vorschau, überschrieben wird nichts.</p>
      <div class="card stack">
        <input type="file" id="introPkg" accept=".json,application/json">
        <div class="small muted">Noch kein Paket? Kein Problem – du findest das Einspielen jederzeit in der Songliste unter „${I.more}“ → „Songs teilen“.</div>
      </div>
      <h2>Selbst etwas weitergeben</h2>
      <p class="muted" style="margin-top:0">Unter „Songs teilen“ machst du aus Songs, Blättern und Setlisten ein Paket für die anderen. Auf iPad und iPhone öffnet der Knopf <b>„Teilen …“</b> gleich das Teilen-Menü: AirDrop, WhatsApp, Mail oder „In Dateien sichern“. Sonst speicherst du die Datei und schickst sie selbst weiter.</p>
      <h2>Wichtig: Sicherung</h2>
      <p class="muted" style="margin-top:0">Deine Daten liegen nur auf diesem Gerät. Der Punkt neben „Einstellungen“ zeigt, ob alles gesichert ist: grün = gesichert, gelb = neue Änderungen, rot = Sicherung fällig. Unter Einstellungen → „Sicherung speichern“ oder „Teilen …“ – die Datei am besten in iCloud Drive oder Google Drive ablegen. Den Zusatz im Dateinamen (z. B. „iPad“) stellst du dort auch ein.</p>
      <p class="muted">Zusätzlich legt die App selbst <b>automatische Stände</b> ab (Einstellungen → Automatische Stände). Damit holst du einen früheren Stand zurück, wenn etwas schiefgegangen ist. Sie liegen aber auch nur auf diesem Gerät – die Sicherungsdatei ersetzen sie nicht.</p>
      <p class="small muted">Diese Einweisung findest du jederzeit wieder über das <b>?</b> oben in der Leiste.</p>`,
  };
  shell('help', `
    <div class="intro">
      <div class="small muted">Kurzeinweisung · Schritt ${step} von ${INTRO_STEPS}</div>
      ${bodies[step]}
      <p class="small muted reportlink">Alles ausführlich: <a href="#/anleitung">${I.book} Bedienungsanleitung</a> (auch als PDF). Etwas klappt nicht oder fehlt dir? <a href="#/melden">Fehler oder Wunsch melden</a></p>
      <div class="row introbtns">
        ${step > 1 ? `<a class="btn" href="#/einweisung/${step - 1}">${I.left} Zurück</a>` : ''}
        <span style="flex:1"></span>
        ${step < INTRO_STEPS ? `<a class="btn ghost" href="#/">Überspringen</a><a class="btn primary" href="#/einweisung/${step + 1}">Weiter ${I.right}</a>`
          : '<a class="btn primary" href="#/">' + I.check + ' Fertig – zur App</a>'}
      </div>
    </div>`);
  if (step === 1) {
    $('#in-name').oninput = (e) => { st.profile = { ...profile(), name: e.target.value.trim() }; persist(); };
    app.querySelectorAll('[data-irole]').forEach((c) => c.onclick = () => {
      if (!toggleRole(c.dataset.irole)) { toast('Mindestens eine Rolle bleibt gewählt'); return; }
      const now = myRoles();
      app.querySelectorAll('[data-irole]').forEach((x) => {
        const on = now.includes(x.dataset.irole);
        x.classList.toggle('on', on);
        x.innerHTML = `${on ? I.check + ' ' : ''}${ROLES[x.dataset.irole].name}`;
      });
      // Nicht neu zeichnen (sonst verliert das Namensfeld den Fokus) – nur die Anzeige im Menü anpassen
      document.body.classList.toggle('nonord', !shows('nord'));
      document.body.classList.toggle('nowing', !shows('wing'));
    });
  }
  if (step === 3) $('#introPkg').onchange = async (e) => { const f = e.target.files[0]; if (f) openPackage(await f.text()); };
}

// ---------- Blatt aus der Zwischenablage (seit 0.1.69) ----------
// Am 07.12.2026 mit dem Nutzer entschieden: Neue Stücke kommen aus „Tabs & Chords“ über „Open with“ → „Copy“
// (kopiert den Inhalt der Textdatei, „Copy to clipboard“ dort gibt nur einen Link). Die Datei nennt weder Titel
// noch Tonart – deshalb Knopf im Song (Titel steht fest) und in der Songliste (mit Feldern für Titel/Interpret).
// Vorschau vor dem Speichern, neue Fassung wird aktiv, leere Tonart wird mit der Schätzung gefüllt.
const LINK_ONLY = /^\s*(https?:\/\/|www\.)\S+\s*$/i;
/** Liest die Zwischenablage. Muss direkt im Klick starten (iPad zeigt dann „Einsetzen“). → Promise<string | null> (null = nicht möglich) */
function readClipboard() {
  try {
    if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText().then((t) => t || '', () => null);
  } catch (e) { /* nicht erlaubt */ }
  return Promise.resolve(null);
}
/** Knopf „📋 Aus Zwischenablage“: songId = vorhandener Song, leer = neuer Song. */
function clipStart(songId) {
  const back = location.hash || '#/';
  readClipboard().then((t) => {
    ui.clip = { text: t || '', song: songId || '', denied: t === null, title: '', artist: '', back };
    const target = `#/zwischenablage${songId ? '/' + songId : ''}`;
    if (location.hash === target) route(); else location.hash = target;
  });
}
const clipBtn = (id, songId, cls = 'btn') => `<button class="${cls}" id="${id}" data-clip="${esc(songId || '')}" title="Blatt aus der Zwischenablage übernehmen – z. B. aus Tabs & Chords: Open with → Copy">${I.clip} Aus Zwischenablage</button>`;
const bindClip = () => app.querySelectorAll('[data-clip]').forEach((b) => b.onclick = () => clipStart(b.dataset.clip));

function viewClip(songId) {
  const c = ui.clip || (ui.clip = { text: '', song: songId || '', denied: false, title: '', artist: '', back: songId ? `#/song/${songId}` : '#/' });
  const s = c.song ? getSong(c.song) : null;
  if (c.song && !s) { c.song = ''; }
  const isLink = LINK_ONLY.test(c.text);
  const text = isLink ? '' : c.text.replace(/\r\n?/g, '\n');
  const has = !!text.trim();
  // Steht ein ChordPro-Titel im Text (andere Quellen), wird er vorgeschlagen
  const meta = has ? splitSongs(text)[0]?.meta : null;
  if (has && !s && !c.title && meta && meta.title) { c.title = meta.title; c.artist = c.artist || meta.artist; }
  const guess = has ? (meta && meta.key) || guessKey(text) : '';
  const a = has ? analyze(text) : null;
  const chordCount = has ? (text.match(/\[[^\]]+\]/g) || []).length + parseSheetChordLines(text) : 0;
  const keyLine = !guess ? '' : (s && s.key)
    ? `Tonart bleibt <b>${esc(transposeKey(s.key, 0, notation()))}</b>`
    : `Tonart wird eingetragen: <b>${esc(transposeKey(guess, 0, notation()))}</b> <span class="muted">(geschätzt aus den Akkorden)</span>`;
  const twin = !s && c.title.trim() ? matchSong(c.title) : null;
  const hint = isLink
    ? `<div class="notice"><b>In der Zwischenablage ist nur ein Link.</b> Aus einem Link kann die App das Blatt nicht holen. In Tabs & Chords stattdessen: <b>Teilen → „Open with…“ → „Copy“</b> – das kopiert den Songtext mit Akkorden. Dann hier noch einmal „${I.clip} Aus Zwischenablage“ – oder den Text unten einfügen.</div>`
    : c.denied && !has
      ? `<div class="notice">Die App darf die Zwischenablage hier nicht selbst lesen. Füge den Text unten von Hand ein: ins Feld tippen, gedrückt halten → <b>Einsetzen</b>.</div>`
      : !has ? `<div class="notice">Die Zwischenablage ist leer. In Tabs & Chords: <b>Teilen → „Open with…“ → „Copy“</b>, dann hier noch einmal „${I.clip} Aus Zwischenablage“ – oder den Text unten einfügen.</div>`
        : !chordCount ? '<div class="notice">In diesem Text hat die App <b>keine Akkorde</b> gefunden. Ist das wirklich das Blatt? Du kannst es trotzdem speichern.</div>' : '';
  shell('songs', `
    <div class="row noprint"><a class="btn" href="${esc(c.back)}">${I.left} Zurück</a></div>
    <h1>${I.clip} Blatt aus der Zwischenablage</h1>
    ${s ? `<p class="muted">Für <b>${esc(s.title)}</b>${s.artist ? ` · ${esc(s.artist)}` : ''} – wird als neue Fassung gespeichert und gleich angezeigt. Vorhandene Blätter bleiben erhalten.</p>`
      : `<div class="card stack">
          <p class="small muted" style="margin:0">Neuer Song. Das Blatt aus Tabs & Chords nennt weder Titel noch Interpret – bitte hier eintragen.</p>
          <label class="f"><span>Titel</span><input type="text" id="clTitle" value="${esc(c.title)}" placeholder="Titel des Songs" autocomplete="off"></label>
          <label class="f"><span>Interpret</span><input type="text" id="clArtist" value="${esc(c.artist)}" placeholder="z. B. Band oder Sänger" autocomplete="off"></label>
          <div id="clTwin">${twinHtml(twin)}</div>
        </div>`}
    ${hint}
    ${has ? `<div class="row" style="margin:10px 0">
        <span class="badge">${a.sections} ${a.sections === 1 ? 'Abschnitt' : 'Abschnitte'}</span>
        ${a.triggers ? `<span class="badge">${a.triggers} ${a.triggers === 1 ? 'Hinweis' : 'Hinweise'}</span>` : ''}
        ${a.review.length ? `<span class="badge warn">Bitte prüfen: ${esc(a.review.join(', '))}</span>` : ''}
      </div>
      ${keyLine ? `<p class="small" style="margin:0 0 10px">${keyLine}</p>` : ''}
      <div class="row" style="margin-bottom:12px"><button class="btn primary" id="clSave">${I.save} Als Fassung speichern</button><a class="btn ghost" href="${esc(c.back)}">Abbrechen</a></div>
      <div class="sheet clipsheet">${renderSheet(text, { notation: notation(), key: (s && s.key) || guess })}</div>` : ''}
    <details class="clipedit" ${has ? '' : 'open'}>
      <summary>${has ? 'Text ansehen oder ändern' : 'Text von Hand einfügen'}</summary>
      <textarea id="clText" rows="10" placeholder="Songtext mit Akkorden hier einfügen"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn" id="clApply">${has ? 'Vorschau aktualisieren' : 'Übernehmen'}</button></div>
    </details>`);
  const ta = $('#clText');
  ta.value = text;   // per value setzen: <textarea> verschluckt einen führenden Umbruch
  $('#clApply').onclick = () => { c.text = ta.value; c.denied = false; viewClip(c.song); };
  const ti = $('#clTitle'), ar = $('#clArtist');
  if (ti) {
    ti.oninput = () => { c.title = ti.value; $('#clTwin').innerHTML = twinHtml(c.title.trim() ? matchSong(c.title) : null); bindTwin(); };
    ar.oninput = () => { c.artist = ar.value; };
    bindTwin();
  }
  function bindTwin() {
    const b = $('#clUseTwin');
    if (b) b.onclick = () => { c.song = b.dataset.id; c.back = `#/song/${b.dataset.id}`; location.hash = `#/zwischenablage/${b.dataset.id}`; };
  }
  const save = $('#clSave');
  if (save) save.onclick = () => {
    if (!s && !c.title.trim()) { toast('Bitte zuerst den Titel eintragen'); ti.focus(); return; }
    if (!readyToSave()) return;
    const song = s || newSong({ title: c.title.trim(), artist: c.artist.trim(), key: guess || '' });
    if (s && !s.key && guess) s.key = guess;
    if (!song.artist && meta && meta.artist) song.artist = meta.artist;
    addSheet(song, `Aus Zwischenablage ${new Date().toLocaleDateString('de-DE')}`, text, true);
    if (!persist()) return;
    ui.clip = null;
    toast(s ? 'Blatt übernommen – neue Fassung ist aktiv' : `„${song.title}“ angelegt`);
    location.hash = `#/song/${song.id}`;
  };
}
/** Hinweis, wenn es einen Song mit ähnlichem Titel schon gibt. */
function twinHtml(t) {
  return t ? `<div class="notice small" style="margin:0">Es gibt schon <b>${esc(t.title)}</b>${t.artist ? ` (${esc(t.artist)})` : ''}. <button class="btn" id="clUseTwin" data-id="${t.id}">Blatt dort hinzufügen</button></div>` : '';
}
/** Zählt Akkordzeilen im alten Format (Akkorde über dem Text) – für die Warnung „keine Akkorde“. */
function parseSheetChordLines(text) {
  return text.split('\n').filter((l) => {
    const w = l.trim().split(/\s+/).filter(Boolean);
    return w.length && w.every((x) => /^[A-H][#b]?(m|maj|min|dim|aug|sus|add)?\d*(\/[A-H][#b]?)?$/.test(x));
  }).length;
}

// ---------- Bedienungsanleitung (seit 0.1.68) ----------
// Text in js/manual.js. Inhaltsverzeichnis springt per Skript (der Router belegt das #), Druck-Menü = „Als PDF sichern“.
function viewManual() {
  shell('help', `
    <div class="intro manual">
      <div class="row noprint"><a class="btn" href="#/einweisung">${I.left} Kurzeinweisung</a><span style="flex:1"></span>
        <button class="btn primary" id="manPrint">${I.doc} Als PDF sichern / drucken</button></div>
      <h1>SoulTape Stage – Bedienungsanleitung</h1>
      <p class="small muted">Stand: Version ${APP_VERSION}. Die Anleitung gehört zur App und ist nach jedem Update auf dem neuen Stand.</p>
      <p class="small muted noprint">„Als PDF sichern“ öffnet das Druck-Menü. Auf iPad und iPhone dort oben auf das Teilen-Symbol tippen → „In Dateien sichern“ (oder an WhatsApp/Mail). Am PC als Drucker „Als PDF speichern“ wählen.</p>
      <nav class="mantoc"><b>Inhalt</b><ol>${MANUAL.map((c) => `<li><a href="#/anleitung" data-goto="${c.id}">${esc(c.title)}</a></li>`).join('')}</ol></nav>
      ${MANUAL.map((c, i) => `<section class="manchap" id="man-${c.id}"><h2>${i + 1}. ${esc(c.title)}</h2>${c.html}
        <p class="mantop noprint"><a href="#/anleitung" data-goto="top">${I.up} Zum Inhalt</a></p></section>`).join('')}
    </div>`);
  app.querySelectorAll('[data-goto]').forEach((a) => a.onclick = (e) => {
    e.preventDefault();
    const el = a.dataset.goto === 'top' ? app.querySelector('.mantoc') : document.getElementById(`man-${a.dataset.goto}`);
    if (!el) return;
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 57;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - head - 10, behavior: 'smooth' });
  });
  $('#manPrint').onclick = () => {
    try { window.print(); } catch (e) { toast('Drucken geht hier nicht – im Browser über das Teilen-Symbol → Drucken', 4500, true); }
  };
}

// ---------- PDF und Druck (seit 0.1.88) ----------
// #/pdf/song/:id oder #/pdf/liste/:id: Vorschau auf hellem A4-Papier; das PDF macht das Druck-Menü des Geräts.
// Gedruckt wird, was die App für diese Person zeigt (Akkorde, Ablauf, „Mein Sound“, Nord) – hell und ohne Knöpfe.
let pdfRun = 0;   // läuft hoch, sobald die Seite neu gezeichnet oder verlassen wird – ein altes Einpassen hört dann auf
/** Vorschau auf die Bildschirmbreite verkleinern; gemessen und gedruckt wird immer in voller Größe. */
function zoomPaper() {
  const w = $('#paper');
  if (w) w.style.zoom = Math.min(1, w.parentElement.clientWidth / PAPER_W);
}
function paperSong(s, no, chords) {
  const sheet = activeSheet(s);
  const { tr, capo, flowBar, myPlan, markExtra, secExtra } = sheetParts(s, sheet);
  const dev = cleanCast(s.cast);
  const key = transposeKey(s.key, tr, notation());
  const facts = [key ? `Tonart <b>${esc(key)}</b>` : '', capo ? `Kapo <b>${capo}</b>${s.key ? ` (Griffe ${esc(transposeKey(s.key, tr - capo, notation()))})` : ''}` : '',
    songDur(s), s.bpm ? `${s.bpm} BPM${s.beats && s.beats !== 4 ? ` · ${s.beats}er-Takt` : ''}` : '', shows('wing') && s.wingSnap ? `Wing <b>${esc(s.wingSnap)}</b>` : ''].filter(Boolean).join(' · ');
  const sounds = shows('nord') ? (s.parts || []).filter((p) => p.summary).map((p) => `${s.parts.length > 1 ? `<b>${esc(p.name)}:</b> ` : ''}${esc(p.summary)}`).join(' · ') : '';
  const nord = shows('nord') && (s.nordSlot || sounds) ? `<div class="pnord">Nord${s.nordSlot ? ` <b class="pslot">${esc(s.nordSlot)}</b>` : ''} ${sounds}</div>` : '';
  const voc = s.lead || s.choir || dev.length ? `<div class="pvoc">${vocHtml(s)}${dev.length ? ` <span class="cdev">${esc(castText(dev))}</span>` : ''}</div>` : '';
  return `<div class="phead"><div><h2>${no ? `<span class="pno">${no}</span> ` : ''}${esc(s.title)}</h2><div class="muted">${esc(s.artist)}</div></div><div class="pfacts">${facts}${voc}</div></div>
    ${nord}${myPlan ? soundBoxHtml(s.mine, state.settings.rig, s.id) : ''}${myPlan ? soundBarHtml(myPlan.bar) : ''}${flowBar}
    <div class="sheet${chords ? '' : ' nochords'}">${renderSheet(sheet.text, { steps: tr - capo, notation: notation(), key: s.key, secExtra, markExtra })}</div>`;
}
/** Übersicht vorn in der Mappe: Sets mit Nummer, Titel, Tonart und Dauer. Nummern wie über den Blättern. */
function paperToc(l) {
  let no = 0, set = 0;
  return `<div class="phead"><div><h2>${esc(l.name)}</h2><div class="muted">${[KIND[l.kind], l.date ? new Date(l.date).toLocaleDateString('de-DE') : ''].filter(Boolean).join(' · ')}</div></div></div>
    <div class="ptoc">${setsOf(l).map((x) => { set++; return `<div class="pset">${l.kind === 'gig' ? `<h3>${x.name && !/pause/i.test(x.name) ? esc(x.name) : `Set ${set}`}</h3>` : ''}${x.songs.map((s) => `<div class="prow"><span class="pno">${++no}</span><span class="pt">${esc(s.title)}${activeSheet(s) ? '' : ' <i class="muted">(kein Blatt)</i>'}</span><b>${esc(transposeKey(s.key, s.transpose || 0, notation()))}</b><span class="pd">${s.durationSec ? fmtDur(s.durationSec) : ''}</span></div>`).join('')}</div>`; }).join('')}</div>`;
}
function viewPdf(kind, id) {
  const run = ++pdfRun;
  const l = kind === 'liste' ? getList(id) : null, one = kind === 'song' ? getSong(id) : null;
  if (!l && !one) { location.hash = '#/'; return; }
  const back = l ? `#/liste/${l.id}` : `#/song/${one.id}`;
  const o = cleanPrint(state.settings.pdf);
  const chords = o.chords ?? shows('chords');
  // Jeder Song nur einmal, auch wenn er zweimal in der Liste steht (die Übersicht nennt beide Stellen)
  const seen = new Set();
  const all = l ? setsOf(l).flatMap((x) => x.songs).map((s, i) => ({ s, no: i + 1 })) : [{ s: one, no: 0 }];
  const jobs = all.filter(({ s }) => activeSheet(s) && !seen.has(s.id) && seen.add(s.id));
  const missing = [...new Set(all.filter(({ s }) => !activeSheet(s)).map(({ s }) => s.title))];
  const chip = (attr, v, on, text) => `<button type="button" class="chip${on ? ' on' : ''}" data-${attr}="${v}" aria-pressed="${!!on}">${text}</button>`;
  shell(l ? 'lists' : 'songs', `
    <div class="noprint stack pdfbar">
      <div class="row"><a class="btn ghost backlink" href="${back}">${I.left} ${l ? 'Zur Setliste' : 'Zum Song'}</a><span style="flex:1"></span>
        <button class="btn primary" id="pdfGo" disabled>${I.doc} Als PDF sichern / drucken</button></div>
      <h1>${esc(l ? l.name : one.title)} als PDF</h1>
      <div class="row"><span class="lbl">Schrift</span>${Object.entries(PRINT_SIZES).map(([k, t]) => chip('psize', k, k === o.size, t)).join('')}</div>
      <div class="row"><span class="lbl">Inhalt</span>${chip('popt', 'chords', chords, 'Akkorde')}${l ? chip('popt', 'toc', o.toc, 'Übersicht vorn') : ''}</div>
      <p class="muted small" id="pdfInfo" style="margin:0" aria-live="polite"></p>
      ${missing.length ? `<div class="notice small">Ohne Blatt und deshalb nicht dabei: ${esc(missing.join(', '))}.</div>` : ''}
      <details class="small muted"><summary>So kommt das PDF in „Dateien“ oder zu WhatsApp</summary><p>Der Knopf öffnet das Druck-Menü. Auf iPad und iPhone dort oben auf das Teilen-Symbol tippen, dann „In Dateien sichern“ oder verschicken. Android und PC: als Drucker „Als PDF speichern“ wählen.</p></details>
    </div>
    <div class="paperbox"><div class="paper" id="paper">${l && o.toc ? `<section class="psong">${paperToc(l)}</section>` : ''}</div>
      <div class="paper pmeasure" id="measure" aria-hidden="true"></div></div>`);
  document.title = printName(l ? l.name : [one.title, one.artist].filter(Boolean).join(' – '));
  zoomPaper();
  const set = (p) => { state.settings.pdf = { ...(state.settings.pdf || {}), ...p }; persist(); keepY(() => viewPdf(kind, id)); };
  app.querySelectorAll('[data-psize]').forEach((b) => b.onclick = () => set({ size: b.dataset.psize }));
  app.querySelectorAll('[data-popt]').forEach((b) => b.onclick = () => set(b.dataset.popt === 'chords' ? { chords: !chords } : { toc: !o.toc }));
  const go = $('#pdfGo'), info = $('#pdfInfo'), paper = $('#paper'), room = $('#measure');
  go.onclick = () => { try { window.print(); } catch (e) { toast('Drucken geht hier nicht – im Browser über das Teilen-Symbol → Drucken', 4500, true); } };
  if (!jobs.length) { info.textContent = 'Es gibt noch kein Blatt zum Drucken.'; return; }
  // Song für Song einpassen, dazwischen kurz Luft holen: Eine ganze Setliste soll das iPad nicht einfrieren
  let i = 0, pages = l && o.toc ? 1 : 0;
  const step = () => {
    if (run !== pdfRun) return;
    const until = Date.now() + 60;
    while (i < jobs.length && Date.now() < until) {
      const { s, no } = jobs[i++];
      const el = document.createElement('section');
      el.className = 'psong';
      el.innerHTML = paperSong(s, no, chords);
      room.appendChild(el);
      pages += fitSong(el, o.size);
      paper.appendChild(el);
    }
    if (i < jobs.length) { info.textContent = `Wird vorbereitet … ${i} von ${jobs.length}`; setTimeout(step, 0); return; }
    room.remove();
    info.textContent = `${l ? plural(jobs.length, 'Song', 'Songs') + ' auf etwa ' : 'Etwa '}${plural(pages, 'Seite', 'Seiten')} A4.`;
    go.disabled = false;
  };
  info.textContent = 'Wird vorbereitet …';
  const ready = document.fonts && document.fonts.load ? document.fonts.load('600 20px "Barlow Condensed"') : Promise.resolve();
  ready.catch(() => {}).then(step);   // erst mit der Titelschrift messen, sonst stimmt die Höhe nicht
}

// ---------- Fehler oder Wunsch melden (seit 0.1.64) ----------
// Kein Server: Die Meldung geht als Text über das Teilen-Menü, per Mail oder über die Zwischenablage.
// Der Entwurf liegt unter einem eigenen Schlüssel (nicht in der Sicherung, zählt nicht für die Ampel).
const REPORT_KEY = 'soultape-stage-meldung';
function reportDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(REPORT_KEY) || '{}') || {};
    return { kind: cleanReportKind(d.kind), text: typeof d.text === 'string' ? d.text : '', info: d.info !== false };
  } catch (e) { return { kind: 'fehler', text: '', info: true }; }
}
function keepDraft(d) {
  try { if (d.text.trim()) localStorage.setItem(REPORT_KEY, JSON.stringify(d)); else localStorage.removeItem(REPORT_KEY); } catch (e) { /* Speicher voll – Entwurf geht verloren, Meldung bleibt im Feld */ }
}
/** Lesbarer Name der zuletzt offenen Seite, z. B. Song „Titel“. */
function pageName(h) {
  const [, view, arg] = (h || '#/').split('/');
  const song = (id) => { const s = getSong(id); return s ? ` „${s.title}“` : ''; };
  const list = (id) => { const l = getList(id); return l ? ` „${l.name}“` : ''; };
  if (view === 'song') return 'Song' + song(arg);
  if (view === 'bearbeiten') return 'Bearbeiten' + song(arg);
  if (view === 'liste') return 'Setliste' + list(arg);
  if (view === 'pdf') return 'PDF / Drucken';
  if (view === 'listentext') return 'Setliste als Text' + list(arg);
  const names = { '': 'Songliste', listen: 'Setlisten', teilen: 'Songs teilen', import: 'Import', eintragen: 'Schnell eintragen', probe: 'Nächste Probe',
    packliste: 'Packliste', technik: 'Technik', zwischenablage: 'Blatt aus Zwischenablage', lexikon: 'Lexikon', einstellungen: 'Einstellungen' };
  return names[view || ''] || h;
}
function reportInfo() {
  return {
    version: APP_VERSION,
    name: profile().name,
    roles: myRoles().map((k) => ROLES[k].name).join(', '),
    mode: `${isStage() ? 'Bühne' : 'Vorbereitung'}${isPhone() ? ' · Handy-Ansicht' : ''}${isLight() ? ' · hell' : ''}`,
    page: ui.reportFrom ? pageName(ui.reportFrom) : '',
    device: deviceInfo(),
    songs: state.songs.length,
    lists: state.lists.length,
  };
}

function viewReport() {
  const d = reportDraft();
  const back = ui.reportFrom || '#/einstellungen';
  const canShare = !!navigator.share;
  const kindChip = (k) => `<span class="chip ${d.kind === k ? 'on' : ''}" data-rk="${k}">${{ fehler: I.alert, wunsch: I.bulb, frage: I.help }[k] || ''} ${REPORT_KINDS[k].name}</span>`;
  shell('set', `
    <div class="intro report">
      <h1>Fehler oder Wunsch melden</h1>
      <p class="muted">Beschreib kurz, worum es geht. Abgeschickt wird über ${canShare ? 'das Teilen-Menü – z. B. per WhatsApp, Mail oder Nachrichten –' : 'dein Mailprogramm oder die Zwischenablage'} an den, der die App für eure Band betreut. Es gibt keinen Server: Ohne dein Abschicken verlässt nichts das Gerät.</p>
      <div class="card stack">
        <div class="row">${Object.keys(REPORT_KINDS).map(kindChip).join('')}</div>
        <textarea id="rpText" rows="7" placeholder="${esc(REPORT_KINDS[d.kind].hint)}"></textarea>
        <label class="row"><input type="checkbox" id="rpInfo" ${d.info ? 'checked' : ''} style="width:22px;height:22px"> Technische Angaben anhängen <span class="small muted">(hilft, Fehler zu finden)</span></label>
        <pre class="rpinfo" id="rpPrev"></pre>
        <div class="row">
          ${canShare ? '<button class="btn primary" id="rpShare">' + I.share + ' Teilen …</button>' : ''}
          <button class="btn${canShare ? '' : ' primary'}" id="rpMail">${I.mail} Per Mail</button>
          <button class="btn" id="rpCopy">${I.copy} Text kopieren</button>
          <span style="flex:1"></span>
          <button class="btn ghost" id="rpClear">Leeren</button>
        </div>
        <div class="small muted">Nicht dabei sind deine Songs, Blätter, Setlisten und Sicherungen. Hilft ein Bildschirmfoto beim Erklären, schick es einfach hinterher.</div>
      </div>
      <div class="row introbtns"><a class="btn" href="${esc(back)}">${I.left} Zurück</a></div>
    </div>`);
  const ta = $('#rpText'), cb = $('#rpInfo'), prev = $('#rpPrev');
  ta.value = d.text;   // per value setzen: <textarea> verschluckt einen führenden Umbruch
  const msg = () => reportText({ kind: d.kind, text: ta.value, withInfo: cb.checked, info: reportInfo() });
  const showPrev = () => {
    prev.hidden = !cb.checked;
    prev.textContent = cb.checked ? msg().text.split('– – –\n')[1] || '' : '';
  };
  const store = () => { d.text = ta.value; d.info = cb.checked; keepDraft(d); };
  showPrev();
  ta.oninput = store;
  cb.onchange = () => { store(); showPrev(); };
  app.querySelectorAll('[data-rk]').forEach((c) => c.onclick = () => {
    d.kind = c.dataset.rk;
    app.querySelectorAll('[data-rk]').forEach((x) => x.classList.toggle('on', x === c));
    ta.placeholder = REPORT_KINDS[d.kind].hint;
    store();
  });
  const ready = () => {
    if (ta.value.trim()) return true;
    toast('Bitte zuerst kurz beschreiben, worum es geht');
    ta.focus();
    return false;
  };
  const done = () => { ta.value = ''; store(); };
  if (canShare) $('#rpShare').onclick = () => {
    if (!ready()) return;
    const m = msg();
    // Direkt im Klick teilen (vorher kein await), sonst lehnt Safari ab
    navigator.share({ title: m.title, text: m.text }).then(() => { done(); toast('Danke! Die Meldung ist unterwegs.'); })
      .catch((e) => { if (!e || e.name !== 'AbortError') toast('Teilen hat nicht geklappt – nimm „Per Mail“ oder „Text kopieren“', 4000, true); });
  };
  $('#rpMail').onclick = () => {
    if (!ready()) return;
    const m = msg();
    location.href = `mailto:?subject=${encodeURIComponent(m.title)}&body=${encodeURIComponent(m.text)}`;
  };
  $('#rpCopy').onclick = () => { if (ready()) copyText(msg().text, 'Kopieren hat nicht geklappt – nimm „Per Mail“'); };
  $('#rpClear').onclick = () => {
    if (ta.value.trim() && !confirm('Den Text der Meldung löschen?')) return;
    done(); ta.focus();
  };
}

// Schreibweise der schwarzen Tasten (seit 0.1.79): automatisch nach Tonart oder pro Taste fest gewählt
const GER_NAME = { 'C#': 'Cis', Db: 'Des', 'D#': 'Dis', Eb: 'Es', 'F#': 'Fis', Gb: 'Ges', 'G#': 'Gis', Ab: 'As', 'A#': 'Ais', Bb: 'B' };
const SPELL_PAIRS = [['C#', 'Db'], ['D#', 'Eb'], ['F#', 'Gb'], ['G#', 'Ab'], ['A#', 'Bb']];
function spellHtml(st) {
  const own = cleanSpell(st.spell);
  const de = (st.notation || 'de') === 'de';
  const label = (n) => de ? (n === 'Bb' ? 'B' : `${n}&nbsp;<span class="muted">(${GER_NAME[n]})</span>`) : n;
  const pairs = !own ? '' : SPELL_PAIRS.map(([a, b], i) => {
    // Deutsch schreibt Ais/Bb immer als B – dort gibt es nichts zu wählen
    if (de && i === 4) return '<div class="row spellrow"><span class="chip on" aria-disabled="true">B</span><span class="small muted">im Deutschen immer B</span></div>';
    return `<div class="row spellrow">${[a, b].map((n) => `<span class="chip ${own[i] === n ? 'on' : ''}" data-spell="${i}" data-name="${n}">${label(n)}</span>`).join('<span class="or">oder</span>')}</div>`;
  }).join('');
  return `<div><b>Kreuz oder b</b> <span class="muted small">(schwarze Tasten, z. B. Fis oder Ges – klingt gleich)</span><div class="row" style="margin-top:6px">
      <span class="chip ${own ? '' : 'on'}" data-spellmode="auto">Automatisch nach Tonart</span>
      <span class="chip ${own ? 'on' : ''}" data-spellmode="own">Eigene Auswahl</span></div>
    ${own ? `<div class="spellgrid">${pairs}</div>
      <div class="small muted" style="margin-top:4px">Gilt überall im Blatt, auch beim Transponieren, bei Moll-Akkorden und Bassnoten (D/F#). Die Blätter selbst bleiben unverändert.</div>`
      : '<div class="small muted" style="margin-top:4px">Ohne Transponieren bleibt die Schreibweise des Blatts, beim Transponieren richtet sie sich nach der Tonart.</div>'}</div>`;
}

function viewSettings() {
  const st = state.settings;
  const bk = backupStatus();
  const prev = previousInfo();
  const names = () => myRoles().map((k) => ROLES[k].name).join(' + ');
  const count = (n) => `${n} von ${state.songs.length}`;
  if (['broken', 'access'].includes(storageProblem())) setFold('s-backup', true);   // Rettung nie zugeklappt
  if (ui.lineupFrom) setFold('s-lineup', true);
  shell('set', `
    <h1>Einstellungen</h1>
    ${foldOpen('s-profil', 'Mein Profil', () => `${esc(profile().name) || 'Name fehlt'} · ${names()}`, { open: !profile().name })}
    <div class="card stack">
      <p class="small muted" style="margin:0">Wer nutzt die App auf diesem Gerät? Die Rolle stellt ein, was angezeigt wird. Darunter kannst du jeden Punkt einzeln an- und ausschalten.</p>
      <label class="f"><span>Name</span><input type="text" id="set-name" value="${esc(profile().name)}" placeholder="Vorname"></label>
      <div><b>Rolle</b><div class="row" style="margin-top:6px">
        ${Object.entries(ROLES).map(([k, r]) => `<span class="chip ${myRoles().includes(k) ? 'on' : ''}" data-role="${k}">${myRoles().includes(k) ? I.check + ' ' : ''}${r.name}</span>`).join('')}</div>
        <div class="small muted" style="margin-top:4px">Mehrere möglich, z. B. Keyboard + Gesang. Angezeigt wird alles, was eine der Rollen braucht.</div></div>
      <div><b>Anzeigen</b><div class="row" style="margin-top:6px">
        ${Object.entries(SHOW).map(([k, name]) => `<span class="chip ${shows(k) ? 'on' : ''}" data-show="${k}">${shows(k) ? I.check + ' ' : ''}${name}</span>`).join('')}</div></div>
      <div class="row"><a class="btn" href="#/einweisung">${I.help} Kurzeinweisung ansehen</a><a class="btn" href="#/anleitung">${I.book} Bedienungsanleitung</a><a class="btn" href="#/melden">${I.chat} Fehler oder Wunsch melden</a></div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-backup', 'Sicherung & Übertragung', () => { const b = backupStatus(); return `<i class="bk bk-${b.level}"></i> ${esc(backupText(b))}`; }, { open: bk.level === 'alert' || hasRescue() })}
    ${rescueHtml()}
    <div class="card stack">
      <p class="small muted" style="margin:0">Deine Daten liegen nur auf diesem Gerät. Zum Übertragen auf ein anderes Gerät (z. B. vom PC aufs iPad): hier die Sicherung speichern, die Datei aufs andere Gerät bringen (z. B. per Mail, AirDrop oder iCloud) und dort einspielen.</p>
      <div class="bkline"><i class="bk bk-${bk.level}"></i><span>${esc(backupText(bk))}</span></div>
      <p class="small muted" style="margin:0">Grün = alles gesichert · Gelb = es gibt neue Änderungen · Rot = seit ${BACKUP_DUE_DAYS} Tagen ungesichert. Die Sicherungsdatei am besten in iCloud Drive ablegen – liegt sie nur auf dem iPad, hilft sie nicht, wenn das iPad ausfällt.
        Wohin die Datei kommt, stellst du einmal im Browser ein: auf dem iPad unter Einstellungen → Safari → Downloads (z. B. ein Ordner in iCloud Drive), am PC in den Download-Einstellungen des Browsers.</p>
      <div class="small muted" id="persistInfo"></div>
      <label class="f"><span>Zusatz im Dateinamen <span class="muted">(z. B. „iPad“ oder „PC“ – merkt sich dieses Gerät)</span></span>
        <input type="text" id="set-bktag" value="${esc(st.backupTag || '')}" placeholder="z. B. iPad" maxlength="40" autocomplete="off"></label>
      <div class="small muted" style="margin-top:4px">Dateiname: <code id="bkName">${esc(backupFileName(st.backupTag))}</code></div>
      <div class="row"><button class="btn primary" id="exp"${['broken', 'access'].includes(storageProblem()) ? ' disabled title="Erst die unlesbaren Daten retten"' : ''}>${I.save} Sicherung speichern</button>${['broken', 'access'].includes(storageProblem()) ? '' : shareBtn('expShare', 'x.json', 'application/json')}
        <label class="btn">${I.import} Sicherung einspielen<input type="file" id="imp" accept=".json,application/json" hidden></label>
        <button class="btn" id="expCho">${I.doc} Alle Leadsheets als ChordPro</button></div>
      ${prev ? `<div class="prevbox"><div><b>Beiseitegelegter Stand vom ${fmtDate(prev.saved)}</b><div class="small muted">${plural(prev.songs, 'Song', 'Songs')}, ${plural(prev.lists, 'Liste', 'Listen')} – so sah dieses Gerät aus, bevor zuletzt eine Sicherung eingespielt oder ein Stand zurückgeholt wurde.</div></div><button class="btn" id="undoImp">${I.undo} Diesen Stand zurückholen</button></div>` : ''}
    </div>
    ${FOLD_END}

    ${foldOpen('s-staende', 'Automatische Stände')}
    <div class="card stack">
      <p class="small muted" style="margin:0">Die App legt selbst Stände ab: einen pro Tag, an dem sich etwas geändert hat (die letzten ${KEEP_DAYS} solcher Tage), und einen direkt vor dem Einspielen eines Pakets oder einer Sicherung. Geht etwas schief, holst du hier einen früheren Stand zurück – der jetzige wird vorher selbst abgelegt. <b>Diese Stände liegen nur auf diesem Gerät</b> und ersetzen nicht die Sicherungsdatei.</p>
      <div id="standList" class="standlist"><span class="small muted">Wird geladen …</span></div>
    </div>
    ${FOLD_END}

    ${shows('mine') ? `${foldOpen('s-mine', 'Mein Sound')}<div class="card stack" id="rigCard"></div>${FOLD_END}` : ''}

    ${foldOpen('s-lineup', 'Stamm-Besetzung der Band', () => { const n = cleanCast(st.lineup).length; return n ? plural(n, 'Eintrag', 'Einträge') : 'noch leer'; }, { id: 'lineupHead' })}
    <div class="card stack">
      <p class="small muted" style="margin:0">Wer spielt normalerweise was? Beim Song trägst du dann nur ein, was anders ist (Bearbeiten → Besetzung). Die Setliste zeigt so, wo zwischen zwei Songs umgebaut wird. Statt Namen gehen auch Rollen wie „Gitarre 1“. Die Stamm-Besetzung geht im Band-Paket mit.</p>
      ${castEditHtml(Array.isArray(st.lineup) ? st.lineup : [], { add: '+ Musiker', who: 'Name oder Rolle', plays: 'spielt (z. B. Gitarre)' })}
    </div>
    ${FOLD_END}

    ${foldOpen('s-look', 'Darstellung', () => `${THEMES[st.theme || 'dark']} · ${st.notation === 'de' ? 'Akkorde deutsch' : 'Akkorde englisch'}`)}
    <div class="card stack">
      <div><b>Farben</b> <span class="muted small">(Hell ist in der Sonne besser lesbar)</span><div class="row" style="margin-top:6px">
        ${Object.entries(THEMES).map(([k, name]) => `<span class="chip ${(st.theme || 'dark') === k ? 'on' : ''}" data-theme="${k}">${name}</span>`).join('')}</div>
        <div class="small muted" style="margin-top:4px">„Wie das Gerät“ folgt dem Dunkelmodus des iPad – so schaltest du auch auf der Bühne schnell über das Kontrollzentrum um. Gilt nur für dieses Gerät.</div></div>
      <div><b>Akkord-Schreibweise</b><div class="row" style="margin-top:6px">
        <span class="chip ${st.notation === 'de' ? 'on' : ''}" data-not="de">Deutsch (H, B = Bb)</span>
        <span class="chip ${st.notation === 'en' ? 'on' : ''}" data-not="en">Englisch (B, Bb)</span></div></div>
      ${spellHtml(st)}
      <div><b>Ansicht</b> <span class="muted small">(Handy: schmale Leisten, großer Text, nächster Song immer oben erreichbar)</span><div class="row" style="margin-top:6px">
        ${Object.entries(LAYOUTS).map(([k, name]) => `<span class="chip ${(st.layout || 'auto') === k ? 'on' : ''}" data-layout="${k}">${name}</span>`).join('')}</div>
        <div class="small muted" style="margin-top:4px">Automatisch: Auf einem Handy hochkant erscheint die Handy-Ansicht, auf Tablet und PC die volle Ansicht. Gerade aktiv: ${isPhone() ? 'Handy' : 'Tablet'}.</div></div>
      <div><b>Zwei Spalten</b> <span class="muted small">(iPad quer)</span><div class="row" style="margin-top:6px">
        <span class="chip ${st.cols ? 'on' : ''}" data-cols>${st.cols ? I.check + ' ' : ''}Kurze Songs im Querformat zweispaltig zeigen</span></div>
        <div class="small muted" style="margin-top:4px">Nur, wenn der ganze Song dann auf einen Bildschirm passt – sonst bleibt es bei einer Spalte. Nicht auf dem Handy und nicht beim Ändern im Blatt.</div></div>
      <div><b>Blättern beim Tippen</b> <span class="muted small">(wie schnell das Leadsheet weiterläuft)</span><div class="row" style="margin-top:6px">
        ${Object.entries(PAGE_SPEEDS).map(([ms, name]) => `<span class="chip ${(st.pageMs || 1400) === +ms ? 'on' : ''}" data-page="${ms}">${name}</span>`).join('')}</div></div>
      <div><b>Schriftgröße Leadsheet:</b> ${st.fontSize}px <span class="muted small">(in der Song-Ansicht mit A−/A+ änderbar)</span></div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-metro', 'Metronom', () => (shows('metro') ? 'an' : 'aus'))}
    <div class="card stack">
      <p class="small muted" style="margin:0">Ein Ball pendelt im Songtempo hin und her, jede Umkehr ist ein Schlag. Dafür braucht der Song ein Tempo (unter „Bearbeiten“ oder aus <code>{tempo: …}</code> in der ChordPro-Datei). In der Song-Ansicht schaltet der Knopf ${I.metro} das Metronom ein und aus. <b>Tippen auf die Leiste</b> setzt den Schlag neu: Tippe auf einen Schlag der Band, und der Ball läuft ab da mit ihr – mit hervorgehobener Eins tippst du auf die Eins.</p>
      <div class="row">
        <span class="chip ${shows('metro') ? 'on' : ''}" data-show="metro">${shows('metro') ? I.check + ' ' : ''}In der Song-Ansicht anzeigen</span>
        <span class="chip ${metroCfg().accent ? 'on' : ''}" data-metro="accent">${metroCfg().accent ? I.check + ' ' : ''}Eins hervorheben</span>
        <span class="chip ${metroCfg().click ? 'on' : ''}" data-metro="click">${metroCfg().click ? I.check + ' ' : ''}Klick hörbar</span>
      </div>
      <div><b>Position der Leiste</b><div class="row" style="margin-top:6px">
        <span class="chip ${!metroCfg().bottom ? 'on' : ''}" data-mpos="top">Oben (unter den Knöpfen)</span>
        <span class="chip ${metroCfg().bottom ? 'on' : ''}" data-mpos="bottom">Unten am Bildschirm</span></div></div>
      <div class="small muted">${state.songs.filter((x) => x.bpm).length} von ${state.songs.length} ${state.songs.length === 1 ? 'Song hat' : 'Songs haben'} ein Tempo.</div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-no', 'Songnummern', () => count(state.songs.filter((x) => x.no).length))}
    <div class="card stack">
      <p class="small muted" style="margin:0">Jeder Song kann eine feste Nummer bekommen, die ihr euch in der Probe zurufen könnt („die 12“). Damit keine Nummer doppelt vergeben wird, sollte <b>nur eine Person</b> in der Band Nummern vergeben – alle anderen bekommen sie über „Songs teilen“ mit dem Paket. Eine vergebene Nummer bleibt bei ihrem Song und wird nicht neu vergeben.</p>
      <div class="small muted">${state.songs.filter((x) => x.no).length} von ${state.songs.length} ${state.songs.length === 1 ? 'Song hat' : 'Songs haben'} eine Nummer${st.numbering ? ' · neue Songs bekommen auf diesem Gerät automatisch die nächste freie Nummer' : ''}</div>
      <div class="row"><button class="btn" id="numAll">Allen Songs ohne Nummer eine Nummer geben</button></div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-nord', 'Mein Nord – Lautstärke', () => esc(st.nordMaster || ''), { cls: 'nord-only' })}
    <div class="card stack nord-only">
      <p class="small muted" style="margin:0">Der MASTER LEVEL-Regler wird nicht im Programm gespeichert – es gilt immer die Stellung des Knopfs. Deshalb: einmal festlegen, markieren und nicht mehr anfassen. Der Mischer stellt seinen Eingang einmal auf den Referenz-Sound ein. Die Lautstärke pro Song regelst du über die LEVEL-Regler von Piano, Orgel und Synth (die werden gespeichert) und vergleichst jedes Programm vor dem Speichern mit dem Referenz-Sound.</p>
      <div class="grid2">
        <label class="f"><span>Feste Master-Stellung (z. B. 3 Uhr)</span><input type="text" id="set-master" value="${esc(st.nordMaster || '')}" placeholder="3 Uhr"></label>
        <label class="f"><span>Referenz-Sound (Programm zum Vergleichen)</span><input type="text" id="set-ref" value="${esc(st.nordRef || '')}" placeholder="z. B. White Grand, kräftig gespielt"></label>
      </div>
      <div class="small muted">Abgeglichen: ${state.songs.filter((x) => x.levelOk).length} von ${state.songs.length} Songs</div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-seed', 'Startdaten', undefined, { cls: 'nord-only' })}
    <div class="card stack nord-only">
      <p class="small muted" style="margin:0">Fehlende Start-Songs wieder ergänzen und Soundvorschläge für Songs nachtragen, die noch keinen haben. Optional die Soundvorschläge der Start-Songs auf den Auslieferungsstand zurücksetzen (Leadsheets bleiben erhalten).</p>
      <div class="row"><button class="btn" id="seedAdd">Fehlende Start-Songs ergänzen</button><button class="btn danger" id="seedReset">${I.reset} Soundvorschläge zurücksetzen</button></div>
    </div>
    ${FOLD_END}

    ${foldOpen('s-ki', 'KI-Unterstützung', () => 'geplant')}
    <div class="card"><span class="muted">Geplant, noch ohne Termin: Soundvorschläge für neue Songs, Aufräumen von Leadsheets, Setlist-Vorschläge. Dafür wird ein API-Schlüssel benötigt.</span></div>
    ${FOLD_END}

    ${foldOpen('s-app', 'Als App installieren')}
    <div class="card small stack">
      <div><b>iPad und iPhone:</b> In Safari diese Seite öffnen → Teilen-Symbol (Kästchen mit Pfeil nach oben) → „Zum Home-Bildschirm“.</div>
      <div><b>Android:</b> In Chrome diese Seite öffnen → Menü ⋮ oben rechts → „Zum Startbildschirm hinzufügen“ bzw. „App installieren“.</div>
      <div>Danach startet die App wie eine normale App und funktioniert auch ohne Internet. Für die Bühne zusätzlich „Nicht stören“ einschalten.</div></div>
    ${FOLD_END}

    <p class="small muted" style="margin-top:24px">SoulTape Stage · Version ${APP_VERSION}</p>`);
  const rigCard = $('#rigCard');
  if (rigCard) mountRig(rigCard);
  bindCastEdit(() => (Array.isArray(st.lineup) ? st.lineup : (st.lineup = [])), () => keepY(viewSettings));
  // Aus dem Song kommend („Stamm-Besetzung ändern“): gleich dorthin springen
  if (ui.lineupFrom) { ui.lineupFrom = null; $('#lineupHead').scrollIntoView({ block: 'start' }); }
  $('#set-name').onchange = (e) => { st.profile = { ...profile(), name: e.target.value.trim() }; persist(); };
  app.querySelectorAll('[data-role]').forEach((c) => c.onclick = () => {
    if (!toggleRole(c.dataset.role)) { toast('Mindestens eine Rolle bleibt gewählt'); return; }
    keepY(viewSettings);
  });
  app.querySelectorAll('[data-show]').forEach((c) => c.onclick = () => {
    st.show = { ...(st.show || {}), [c.dataset.show]: !shows(c.dataset.show) };
    persist(); keepY(viewSettings);
  });
  app.querySelectorAll('[data-not]').forEach((c) => c.onclick = () => { st.notation = c.dataset.not; persist(); keepY(viewSettings); });
  app.querySelectorAll('[data-spellmode]').forEach((c) => c.onclick = () => {
    st.spell = c.dataset.spellmode === 'own' ? (cleanSpell(st.spellLast) || [...SPELL_DEFAULT]) : null;
    if (st.spell) st.spellLast = st.spell;   // eigene Auswahl merken, falls zwischendurch „Automatisch“ gewählt wird
    persist(); keepY(viewSettings);
  });
  app.querySelectorAll('[data-spell]').forEach((c) => c.onclick = () => {
    const cur = cleanSpell(st.spell) || [...SPELL_DEFAULT];
    cur[+c.dataset.spell] = c.dataset.name;
    st.spell = cur; st.spellLast = cur; persist(); keepY(viewSettings);
  });
  app.querySelectorAll('[data-page]').forEach((c) => c.onclick = () => { st.pageMs = +c.dataset.page; persist(); keepY(viewSettings); });
  app.querySelectorAll('[data-layout]').forEach((c) => c.onclick = () => { st.layout = c.dataset.layout; persist(); keepY(viewSettings); });
  const colsChip = app.querySelector('[data-cols]');
  if (colsChip) colsChip.onclick = () => { st.cols = !st.cols; persist(); keepY(viewSettings); };
  app.querySelectorAll('[data-theme]').forEach((c) => c.onclick = () => { st.theme = c.dataset.theme; persist(); keepY(viewSettings); });
  app.querySelectorAll('[data-metro]').forEach((c) => c.onclick = () => { const k = c.dataset.metro; st.metro = { ...metroCfg(), [k]: !metroCfg()[k] }; persist(); keepY(viewSettings); });
  app.querySelectorAll('[data-mpos]').forEach((c) => c.onclick = () => { st.metro = { ...metroCfg(), bottom: c.dataset.mpos === 'bottom' }; persist(); keepY(viewSettings); });
  $('#numAll').onclick = () => {
    const open = state.songs.filter((x) => !x.no).length;
    if (!open) { toast('Alle Songs haben schon eine Nummer'); return; }
    if (!confirm(`${plural(open, 'Song bekommt', 'Songs bekommen')} eine Nummer (alphabetisch, ab ${nextNo()}). Neue Songs werden auf diesem Gerät künftig automatisch nummeriert. Nur fortfahren, wenn du die Nummern für die Band vergibst.`)) return;
    const n = numberAllSongs();
    if (lastSaveOk()) toast(`${plural(n, 'Song', 'Songs')} nummeriert`);
    keepY(viewSettings);
  };
  $('#set-master').onchange = (e) => { st.nordMaster = e.target.value.trim(); persist(); };
  $('#set-ref').onchange = (e) => { st.nordRef = e.target.value.trim(); persist(); };
  const bt = $('#set-bktag');
  const showName = () => { $('#bkName').textContent = backupFileName(bt.value); };
  bt.oninput = () => { st.backupTag = cleanTag(bt.value); persist(); showName(); };
  bt.onchange = () => { bt.value = st.backupTag || ''; showName(); };
  bindRescue();
  const backupNow = async (share) => {
    checkStored();
    const p = storageProblem();
    // 'failed' darf exportieren: Dann ist die Datei die einzige Kopie der letzten Änderung
    if (p && p !== 'failed') { saveWarning(); return; }
    // Teilen abgebrochen → nicht als gesichert zählen (Ampel bleibt, wie sie ist)
    const r = await deliver(share, backupFileName(st.backupTag), exportBackup(), 'application/json');
    if (!r) return;
    markBackupDone();
    if (r === 'shared') toast('Sicherung weitergegeben');
    // Bei der Gelegenheit den Browser bitten, die Daten dauerhaft zu behalten (kein Dialog in Safari)
    try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* nicht unterstützt */ }
    setTimeout(() => { if (location.hash === '#/einstellungen') keepY(viewSettings); }, 600);
  };
  $('#exp').onclick = () => backupNow(false);
  const exs = $('#expShare'); if (exs) exs.onclick = () => backupNow(true);
  try {
    navigator.storage?.persisted?.().then((ok) => {
      const el = $('#persistInfo');
      if (el && ok) el.textContent = 'Der Browser hat zugesagt, die Daten auf diesem Gerät dauerhaft zu behalten.';
    }).catch(() => {});
  } catch (e) { /* nicht unterstützt */ }
  $('#imp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!confirm('Sicherung einspielen? Die Daten auf diesem Gerät werden durch die Sicherung ersetzt. Der jetzige Stand wird beiseitegelegt und lässt sich hier zurückholen.\n\nAnsicht, Schriftgröße, Blätter-Tempo, Metronom, Songnummern-Vergabe und der Zusatz im Dateinamen bleiben, wie sie auf diesem Gerät eingestellt sind.')) return;
    try {
      const text = await f.text();
      standBefore('Vor dem Einspielen einer Sicherung');
      const r = importBackup(text, {
        askMine: () => confirm('Die Sicherung und dieses Gerät haben beide persönliche Angaben („Mein Sound“ oder eigener Übe-Stand).\n\nOK = Es ist meine Sicherung, ihre Angaben übernehmen.\nAbbrechen = Meine Angaben von diesem Gerät behalten.'),
      });
      if (lastSaveOk()) toast((r.kept ? 'Sicherung eingespielt – bisheriger Stand beiseitegelegt' : 'Sicherung eingespielt (bisheriger Stand konnte nicht beiseitegelegt werden)')
          + (r.ownProfile ? '. Die Sicherung stammt von jemand anderem – dein Profil bleibt.' : '')
          + (r.mineStayed ? ' Deine persönlichen Angaben („Mein Sound“, eigener Übe-Stand) bleiben, wie sie auf diesem Gerät waren.' : ''), r.ownProfile || r.mineStayed ? 6000 : 2200);
      route();
    } catch (err) { toast(err.message || 'Import fehlgeschlagen', 6000, true); }
  };
  fillStaende();
  const undo = $('#undoImp');
  if (undo) undo.onclick = () => {
    if (!confirm(`Stand vom ${fmtDate(prev.saved)} zurückholen? Der jetzige Stand wird dafür beiseitegelegt – du kannst also wieder zurück.`)) return;
    standBefore('Vor dem Zurückholen');
    try { toast(restorePrevious() ? 'Stand zurückgeholt' : 'Zurückholen fehlgeschlagen'); } catch (err) { toast(err.message, 6000, true); return; }
    route();
  };
  $('#expCho').onclick = () => {
    const parts = sortedSongs().filter(activeSheet).map((s) => toChordPro(s, activeSheet(s)));
    if (!parts.length) { toast('Noch keine Leadsheets vorhanden'); return; }
    download(`soultape-leadsheets-${new Date().toISOString().slice(0, 10)}.chopro`, parts.join('\n{new_song}\n'));
  };
  $('#seedAdd').onclick = () => { const r = refreshSeeds(); toast(`${plural(r.added, 'Song', 'Songs')} ergänzt, ${plural(r.filled, 'Soundvorschlag', 'Soundvorschläge')} nachgetragen`); };
  $('#seedReset').onclick = () => { if (confirm('Soundvorschläge der Start-Songs zurücksetzen? Eigene Änderungen an diesen Sounds gehen verloren.')) { const r = refreshSeeds({ overwriteSounds: true }); toast(`${plural(r.updated, 'Song', 'Songs')} zurückgesetzt`); } };
}

/** Karte zum Retten unlesbarer Daten (Einstellungen). */
function rescueHtml() {
  if (storageProblem() === 'broken') {
    return `<div class="card stack rescue"><b>Unlesbare Daten retten</b>
      <p class="small muted" style="margin:0">1. Speichere die Rettungsdatei und hebe sie auf, vielleicht lässt sich daraus noch etwas holen.<br>
        2. Spiele dann deine letzte Sicherung mit „Sicherung einspielen“ ein. Ohne Sicherung kannst du mit den Startdaten neu beginnen.</p>
      <div class="row"><button class="btn primary" id="rescueSave">${I.save} Rettungsdatei speichern</button>
        <button class="btn danger" id="rescueFresh">Mit Startdaten neu beginnen</button></div></div>`;
  }
  if (hasRescue()) {
    return `<div class="card stack rescue"><b>Aufgehobener unlesbarer Stand</b>
      <p class="small muted" style="margin:0">Er belegt Speicherplatz. Lösche ihn erst, wenn wieder alles da ist.</p>
      <div class="row"><button class="btn" id="rescueSave">${I.save} Rettungsdatei speichern</button>
        <button class="btn danger" id="rescueDel">${I.trash} Löschen</button></div></div>`;
  }
  return '';
}
function bindRescue() {
  const on = (sel, fn) => { const el = $(sel); if (el) el.onclick = fn; };
  on('#rescueSave', () => {
    const t = rescueText();
    if (t !== null) download(`soultape-rettung-${new Date().toISOString().slice(0, 10)}.txt`, t);
  });
  on('#rescueFresh', () => {
    if (!confirm('Mit den Startdaten neu beginnen? Der unlesbare Stand wird aufgehoben.')) return;
    try { if (startOver()) toast('Neu begonnen, der alte Stand ist aufgehoben'); } catch (err) { toast(err.message, 6000, true); return; }
    route();
  });
  on('#rescueDel', () => {
    if (!confirm('Den unlesbaren Stand endgültig löschen? Lade ihn vorher als Rettungsdatei herunter, wenn du nicht sicher bist.')) return;
    deleteRescue(); route();
  });
}

// ---------- Router ----------
// ---------- Nächste Probe (seit 0.1.89) ----------
// Drei Ansichten: „Vorschlag“ = Songs, die noch nicht sitzen oder offene Punkte haben, zum Abwählen → normale Probenliste;
// „Übe-Stand“ = Stand aller Songs auf einer Seite eintragen; „Abgleichen“ (seit 0.1.90) = Proben-Stand teilen und einspielen. ui.probe merkt Auswahl und Filter für die Sitzung.
function viewProbe(tab) {
  if (isStage()) { location.hash = '#/listen'; return; }   // auf der Bühne wird nichts geplant oder geändert
  const f = ui.probe || (ui.probe = { list: '', pick: {}, none: false, q: '' });
  if (f.list && !getList(f.list)) f.list = '';
  const tabNow = ['stand', 'abgleich'].includes(tab) ? tab : '';
  const l = f.list ? getList(f.list) : null;
  const all = l ? [...new Map(songItems(l).map((it) => [it.id, getSong(it.id)])).values()] : sortedSongs();
  const scope = `<select id="pbList" aria-label="Welche Songs"><option value="">Alle Songs</option>${state.lists.map((x) => `<option value="${x.id}" ${x.id === f.list ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  const head = `<a class="btn ghost backlink" href="#/listen">${I.left} Alle Setlisten</a>
    <div class="lhead"><div class="ltitles"><h1>Nächste Probe</h1></div>
      <div class="modesw viewsw" role="group" aria-label="Ansicht">${[['', 'Vorschlag'], ['stand', 'Übe-Stand'], ['abgleich', 'Abgleichen']].map(([k, n]) => `<a class="seg prep${tabNow === k ? ' on' : ''}" href="#/probe${k ? '/' + k : ''}">${n}</a>`).join('')}</div></div>`;
  const titleHtml = (s) => `<span class="t">${esc(s.title)}${noTag(s)}</span><span class="a">${esc(s.artist)}</span>`;

  if (tabNow === 'abgleich') {
    const n = songsWithStand().length, me = (profile().name || '').trim();
    shell('lists', `${head}
      <h2>Deinen Proben-Stand teilen</h2>
      <div class="card stack">
        ${n ? `<p style="margin:0">Übe-Stand und Punkte der Band von <b>${plural(n, 'Song', 'Songs')}</b> in einer kleinen Datei. Sonst ändert sich bei den anderen nichts.</p>`
    : `<p style="margin:0">Noch nichts für die Band eingetragen. <a href="#/probe/stand">Übe-Stand eintragen</a></p>`}
        <p class="small muted" style="margin:0">Was du nur für dich eingetragen hast und deine Stecknadeln bleiben bei dir.</p>
        ${me ? '' : '<p class="small muted" style="margin:0">Trag unter <a href="#/einstellungen">Einstellungen</a> deinen Namen ein, dann sehen die anderen, von wem der Stand ist.</p>'}
        ${n ? `<div class="row"><button class="btn primary" id="abSave">${I.box} Proben-Stand erstellen</button>${shareBtn('abShare', 'x.json', 'application/json')}</div>` : ''}
      </div>
      <h2>Stand eines anderen einspielen</h2>
      <div class="card stack">
        <p class="small muted" style="margin:0">Datei wählen. Du siehst zuerst, was sich ändert. Pro Eintrag gewinnt der neuere.</p>
        <input type="file" id="abFile" accept=".json,application/json" aria-label="Datei mit dem Proben-Stand">
      </div>
      <h2>So habt ihr alle denselben Stand</h2>
      <ol class="muted abhow"><li>Nach der Probe schickt jeder seinen Proben-Stand an eine Person.</li><li>Sie spielt alle Dateien nacheinander ein.</li><li>Dann teilt sie ihren eigenen Stand, und die anderen spielen ihn ein.</li></ol>`);
    const give = async (share) => {
      const name = ['soultape-probenstand', cleanTag(me), new Date().toLocaleDateString('sv-SE')].filter(Boolean).join('-') + '.json';
      const r = await deliver(share, name, exportStands({ from: me, made: APP_VERSION }), 'application/json');
      if (r) toast(r === 'shared' ? 'Proben-Stand weitergegeben' : 'Proben-Stand erstellt');
    };
    if (n) $('#abSave').onclick = () => give(false);
    const sb = $('#abShare'); if (sb) sb.onclick = () => give(true);
    $('#abFile').onchange = async (e) => { const file = e.target.files[0]; if (file) { const t = await file.text(); e.target.value = ''; openPackage(t); } };
    return;
  }

  if (tabNow === 'stand') {
    const q = f.q.toLowerCase();
    const songs = all.filter((s) => (!f.none || !cleanReh(s.reh).band.st) && (!q || hay(s).includes(q)));
    const count = () => { const n = {}; all.forEach((s) => { const k = cleanReh(s.reh).band.st; n[k] = (n[k] || 0) + 1; }); return `Band: ${[...Object.entries(STANDS).map(([k, v]) => `${n[k] || 0} ${v}`), `${n[''] || 0} ohne Stand`].join(' · ')}`; };
    shell('lists', `${head}
      <div class="card stack fillbar"><div class="row">${scope}
        <span class="chip ${f.none ? 'on' : ''}" id="pbNone">${f.none ? I.check + ' ' : ''}nur ohne Stand</span>
        <input type="search" id="pbQ" placeholder="Suchen …" value="${esc(f.q)}" style="flex:1;min-width:140px"></div>
        <div class="small muted" id="pbCount">${count()}</div></div>
      <div class="pbhead small muted"><span>Song</span><span>Band</span><span>Nur ich</span></div>
      <div id="pbRows">${songs.map((s) => `<div class="pbrow" data-id="${s.id}"><div class="pt">${titleHtml(s)}</div>
        <div class="pw"><span class="lbl">Band</span>${standHtml(s.reh, 'band', 'Übe-Stand der Band')}</div>
        <div class="pw"><span class="lbl">Nur ich</span>${standHtml(s.reh, 'own', 'Dein eigener Übe-Stand')}</div></div>`).join('') || `<p class="muted">${f.none && !q ? 'Alle Songs haben einen Stand. ' + I.check : 'Kein Song gefunden.'}</p>`}</div>`);
    const redraw = () => keepY(() => viewProbe('stand'));
    $('#pbList').onchange = (e) => { f.list = e.target.value; redraw(); };
    $('#pbNone').onclick = () => { f.none = !f.none; redraw(); };
    const qi = $('#pbQ');
    qi.oninput = () => { f.q = qi.value; const pos = qi.selectionStart; redraw(); const n = $('#pbQ'); n.focus(); n.setSelectionRange(pos, pos); };
    // Speichert sofort, zeichnet nicht neu: Die Zeile bleibt stehen, auch mit „nur ohne Stand“
    app.querySelectorAll('.pbrow [data-stand]').forEach((b) => b.onclick = () => {
      const s = getSong(b.closest('.pbrow').dataset.id), [who, st] = b.dataset.stand.split(':');
      paintStand(b.parentElement, setStand(s, who, st, profile().name));
      persist();
      $('#pbCount').textContent = count();
    });
    return;
  }

  const p = rehPlan(all);
  // Was die Band betrifft, ist angehakt; was nur bei dir offen ist, hakst du bei Bedarf selbst an
  const on = (s, def) => f.pick[s.id] ?? def;
  const chosen = () => [...p.band.filter((s) => on(s, true)), ...p.own.filter((s) => on(s, false))];
  const sum = () => { const c = chosen(); return c.length ? `<b>${plural(c.length, 'Song', 'Songs')}</b> · ${durText(c.reduce((a, s) => a + (s.durationSec || 0), 0), c.filter((s) => !s.durationSec).length, c.filter(isGuess).length)}` : 'Kein Song ausgewählt'; };
  const row = (s, def) => `<label class="pbrow pick"><input type="checkbox" data-pick="${s.id}" ${on(s, def) ? 'checked' : ''}>
    <span class="pt">${titleHtml(s)}<span class="rsts">${rehBadges(s.reh)}</span>${openPoints(s.reh).map((x) => `<span class="ppt">${esc(x.text)}${x.scope === 'own' ? ' <i>(nur ich)</i>' : ''}</span>`).join('')}</span>
    <span class="cd">${songDur(s)}</span></label>`;
  const group = (title, songs, def) => (songs.length ? `<h2>${title}</h2>${songs.map((s) => row(s, def)).join('')}` : '');
  const any = p.band.length || p.own.length;
  shell('lists', `${head}
    <div class="card stack fillbar"><div class="row">${scope}<span class="spacer" style="flex:1"></span>
      ${any ? `<button class="btn primary" id="pbMake">${I.plus} Probenliste anlegen</button>` : ''}<button class="btn" id="pbEmpty">Leere Liste</button></div>
      ${any ? `<div class="small" id="pbSum">${sum()}</div>` : ''}</div>
    ${any ? group('Noch nicht fertig', p.band, true) + group('Nur bei dir offen', p.own, false)
    : `<div class="card stack"><b>${all.some((s) => hasReh(s.reh)) ? 'Alles sitzt, es gibt keine offenen Punkte.' : 'Noch kein Übe-Stand eingetragen.'}</b>
        <div class="muted">Hier schlägt die App Songs vor, die bei der Band auf „neu“ oder „üben“ stehen oder offene Punkte haben.</div>
        <div><a class="btn" href="#/probe/stand">${I.todo} Übe-Stand eintragen</a></div></div>`}`);
  $('#pbList').onchange = (e) => { f.list = e.target.value; keepY(() => viewProbe('')); };
  $('#pbEmpty').onclick = () => openNewList('probe', `Probe ${today()}`);
  if (!any) return;
  const make = $('#pbMake');
  const paint = () => { $('#pbSum').innerHTML = sum(); make.disabled = !chosen().length; };
  app.querySelectorAll('[data-pick]').forEach((c) => c.onchange = () => { f.pick[c.dataset.pick] = c.checked; paint(); });
  make.onclick = () => {
    const c = chosen();
    f.pick = {};   // nächstes Mal beginnt der Vorschlag wieder frisch
    openNewList('probe', `Probe ${today()}`, c.map((s) => ({ type: 'song', id: s.id })));
    ui.listEdit = null;   // die Liste ist fertig, also zum Lesen öffnen
  };
  paint();
}

// ---------- Schnell eintragen (seit 0.1.51) ----------
// Alle Songs als Tabelle: Stimmung, Lead, Chor, Tempo, Dauer, Tonart direkt ausfüllen, ohne jeden Song zu öffnen.
// Jedes Feld speichert sofort; die Tabelle wird dabei nicht neu gezeichnet (Fokus und Zeilen bleiben stehen).
// Geschätzte Dauer zählt hier nicht als Lücke (sonst wäre fast jeder Start-Song „unvollständig“); sie ist grau-kursiv markiert
const hasGap = (s) => MISSING.some(([k, , test]) => k !== 'guess' && test(s));
function viewFill() {
  const f = ui.fill || (ui.fill = { list: '', gaps: false });
  if (f.list && !getList(f.list)) f.list = '';
  const l = f.list ? getList(f.list) : null;
  const q = (f.q || '').toLowerCase();
  const all = l ? [...new Map(songItems(l).map((it) => [it.id, getSong(it.id)])).values()] : sortedSongs();
  const songs = all.filter((s) => (!f.gaps || hasGap(s)) && (!q || hay(s).includes(q)));
  const done = () => all.filter((s) => !hasGap(s)).length;
  const voc = [...new Set([...singerNames(), ...state.songs.map((s) => (s.lead || '').trim()).filter(Boolean)])];
  const row = (s) => {
    const m = cleanMood(s.mood), guess = !!(s.durationSec && s.durGuess);
    return `<div class="frow${hasGap(s) ? '' : ' done'}" data-id="${s.id}">
      <div class="ft"><a href="#/bearbeiten/${s.id}" data-fedit="${s.id}">${noTag(s)}${esc(s.title)}</a><span class="a">${esc(s.artist)}</span></div>
      <div class="fmood" role="group" aria-label="Stimmung">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="m${n}${m === n ? ' on' : ''}" data-fmood="${n}" title="${n} – ${MOODS[n]}">${n}</button>`).join('')}</div>
      <input type="text" data-ff="lead" list="fill-voc" value="${esc(s.lead || '')}" placeholder="Lead" aria-label="Lead-Gesang">
      <input type="text" data-ff="choir" list="fill-voc" value="${esc(s.choir || '')}" placeholder="Chor" aria-label="Chor">
      <input type="text" data-ff="bpm" inputmode="numeric" value="${s.bpm || ''}" placeholder="BPM" aria-label="Tempo">
      <input type="text" data-ff="dur" inputmode="numeric" class="${guess ? 'guess' : ''}" value="${esc(fmtDur(s.durationSec))}" placeholder="m:ss" aria-label="Dauer"${guess ? ' title="Schätzwert der App – eigenen Wert eintragen"' : ''}>
      <input type="text" data-ff="key" value="${esc(s.key || '')}" placeholder="Tonart" aria-label="Tonart">
    </div>`;
  };
  shell('songs', `
    <div class="row"><a class="btn ghost" href="${l ? `#/liste/${l.id}` : '#/'}">${I.left} ${l ? 'Setliste' : 'Songs'}</a></div>
    <h1>Schnell eintragen</h1>
    <p class="small muted" style="margin-top:0">Jedes Feld speichert sofort. Mit <b>Enter</b> springst du ins selbe Feld beim nächsten Song – so füllst du eine ganze Spalte schnell aus.
      Stimmung: ${[1, 2, 3, 4, 5].map((n) => `${n} ${MOODS[n]}`).join(' · ')} (noch einmal tippen = leer). Grau-kursive Dauer = Schätzwert der App.</p>
    <div class="card stack fillbar">
      <div class="row">
        <select id="fillList" aria-label="Welche Songs"><option value="">Alle Songs</option>${state.lists.map((x) => `<option value="${x.id}" ${x.id === f.list ? 'selected' : ''}>Setliste: ${esc(x.name)}</option>`).join('')}</select>
        <span class="chip ${f.gaps ? 'on' : ''}" id="fillGaps">${f.gaps ? I.check + ' ' : ''}nur Songs mit Lücken</span>
        <input type="search" id="fillQ" placeholder="Suchen …" value="${esc(f.q || '')}" style="flex:1;min-width:140px">
      </div>
      <div class="small muted" id="fillCount">${done()} von ${all.length} Songs vollständig</div>
    </div>
    <datalist id="fill-voc">${voc.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
    <div class="fhead small muted"><span>Song</span><span>Stimmung</span><span>Lead</span><span>Chor</span><span>Tempo</span><span>Dauer</span><span>Tonart</span></div>
    <div id="fillRows">${songs.map(row).join('') || `<p class="muted">${f.gaps ? 'Keine Lücken mehr – alles eingetragen. ' + I.check : 'Kein Song gefunden.'}</p>`}</div>`);

  const redraw = () => keepY(viewFill);
  $('#fillList').onchange = (e) => { f.list = e.target.value; redraw(); };
  $('#fillGaps').onclick = () => { f.gaps = !f.gaps; redraw(); };
  const qi = $('#fillQ');
  qi.oninput = () => { f.q = qi.value; const pos = qi.selectionStart; redraw(); const n = $('#fillQ'); n.focus(); n.setSelectionRange(pos, pos); };
  // Aus der Tabelle ins Formular: „Zurück“ und „Fertig“ führen wieder hierher
  app.querySelectorAll('[data-fedit]').forEach((a) => a.addEventListener('click', () => { ui.backTo = { id: a.dataset.fedit, hash: '#/eintragen' }; }));

  const mark = (rowEl, s) => { rowEl.classList.toggle('done', !hasGap(s)); $('#fillCount').textContent = `${done()} von ${all.length} Songs vollständig`; };
  app.querySelectorAll('.frow').forEach((rowEl) => {
    const s = getSong(rowEl.dataset.id);
    rowEl.querySelectorAll('[data-fmood]').forEach((b) => b.onclick = () => {
      const n = +b.dataset.fmood;
      s.mood = cleanMood(s.mood) === n ? null : n;
      persist();
      rowEl.querySelectorAll('[data-fmood]').forEach((x) => x.classList.toggle('on', +x.dataset.fmood === s.mood));
      mark(rowEl, s);
    });
    rowEl.querySelectorAll('[data-ff]').forEach((el) => {
      el.onchange = () => {
        const v = el.value.trim();
        switch (el.dataset.ff) {
          case 'lead': s.lead = v; break;
          case 'choir': s.choir = v; break;
          case 'key': s.key = v; break;
          case 'bpm': {
            const n = readBpm(v);
            if (v && !n) { toast('Bitte ein Tempo von 30 bis 300 BPM eingeben'); el.value = s.bpm || ''; return; }
            s.bpm = n; break;
          }
          case 'dur': {
            const n = parseDur(v);
            if (v && !n) { toast('Dauer bitte als Minuten:Sekunden, z. B. 3:45'); el.value = fmtDur(s.durationSec); return; }
            s.durationSec = n; delete s.durGuess; el.classList.remove('guess'); el.removeAttribute('title'); break;
          }
        }
        persist();
        mark(rowEl, s);
      };
      // Enter: gleiches Feld im nächsten Song (der Fokuswechsel löst das Speichern aus)
      el.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const next = rowEl.nextElementSibling && rowEl.nextElementSibling.querySelector(`[data-ff="${el.dataset.ff}"]`);
        if (next) { next.focus(); next.select(); } else el.blur();
      };
    });
  });
}

// ---------- Scrollposition der Listen merken (seit 0.1.70) ----------
// Wunsch aus der Bandprobe am 09.12.2026: Wer aus der Songliste oder einer Setliste einen Song öffnet und
// zurückgeht, soll wieder genau an der Stelle stehen, an der er die Liste verlassen hat. Nur im Speicher
// dieser Sitzung – nichts davon landet in Sicherungen oder Paketen.
const listScroll = new Map();   // Hash der Liste → window.scrollY beim Verlassen
let routeHash = null;           // Hash der zuletzt gezeichneten Ansicht
let lastSongId = null;          // zuletzt geöffneter Song (auch nach ◀/▶ im Song)
try { history.scrollRestoration = 'manual'; } catch (e) { /* egal */ }   // der Browser soll nicht dazwischenfunken
const routeKey = () => { const h = location.hash || '#/'; return h === '#' ? '#/' : h; };
const isListKey = (h) => ['', 'listen', 'liste'].includes(h.split('/')[1] || '');

function restoreListScroll(h, fromSong) {
  const y = listScroll.get(h);
  window.scrollTo(0, y || 0);
  // Den zuletzt geöffneten Song nur zeigen, wenn man direkt aus einem Song zurückkommt. Kommt man aus
  // Lexikon, Einstellungen o. Ä., bleibt die Liste genau dort, wo man sie verlassen hat (Fehler im ersten Entwurf).
  if (!fromSong) return;
  // Zuletzt geöffneter Song: in der Setliste über die Position (Songs können doppelt vorkommen), sonst über den Link
  const [, view, arg] = h.split('/');
  const nav = state.settings.navList;
  let a = null;
  if (view === 'liste' && nav && nav.id === arg) a = app.querySelector(`[data-open="${nav.pos}"]`);
  if (!a && lastSongId) a = app.querySelector(`a[href="#/song/${CSS.escape(lastSongId)}"]`);
  if (!a) return;
  const row = a.closest('li, .lrow') || a;
  const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 57;
  const r = row.getBoundingClientRect();
  // Liegt er außerhalb des Bildes (z. B. weil im Song weitergeblättert wurde), ins obere Drittel holen
  if (r.top < head || r.bottom > window.innerHeight) window.scrollTo(0, Math.max(0, window.scrollY + r.top - head - (window.innerHeight - head) / 3));
  row.classList.remove('lastopen'); void row.offsetWidth; row.classList.add('lastopen');
  setTimeout(() => row.classList.remove('lastopen'), 2200);
}

function route() {
  const h = routeKey();
  if (routeHash && routeHash !== h && isListKey(routeHash)) listScroll.set(routeHash, window.scrollY);
  const from = routeHash;
  routeHash = h;
  drawRoute();
  // Nur beim Zurückkommen aus einer anderen Ansicht – Neuzeichnen derselben Liste behält die Stelle ohnehin
  if (from !== h && isListKey(h) && routeKey() === h) restoreListScroll(h, !!from && from.startsWith('#/song/'));
}

function drawRoute() {
  // Hat ein anderes Fenster gespeichert? Beim Wechsel der Ansicht ist der sichere Moment zum Übernehmen
  checkStored();
  adoptStored();
  const h = location.hash || '#/';
  const [, view, arg] = h.split('/');
  const first = startPending;   // Startbildschirm nur beim ersten Zeichnen nach dem Laden
  startPending = false;
  if (view !== 'song') { keepAwake(false); stopMetro(); stopAuto(); document.body.classList.remove('metro-bottom'); }
  if (view !== 'teilen') ui.pkg = null;
  if (view !== 'zwischenablage') ui.clip = null;
  if (view !== 'pdf') { document.title = 'SoulTape Stage'; pdfRun++; }   // Seitentitel = Dateiname im Druck-Menü
  if (view !== 'liste') ui.addTo = null;   // Einfügeziel gilt nur, solange die Setliste offen ist
  if (!['melden', 'einweisung', 'anleitung'].includes(view)) ui.reportFrom = h;   // für „Zuletzt offen“ in der Meldung
  if (view === 'song' && arg) return viewSong(arg);
  if (view === 'bearbeiten' && arg) return viewEdit(arg);
  if (view === 'import') return viewImport();
  if (view === 'teilen') return viewShare();
  if (view === 'eintragen') return viewFill();
  if (view === 'probe') return viewProbe(arg);
  if (view === 'listen') return viewLists();
  if (view === 'packliste') return viewPack();
  if (view === 'technik') return viewTech();
  if (view === 'liste' && arg) return viewList(arg);
  if (view === 'lexikon') return viewLexikon(arg);
  if (view === 'einstellungen') return viewSettings();
  if (view === 'einweisung') return viewIntro(arg);
  if (view === 'melden') return viewReport();
  if (view === 'anleitung') return viewManual();
  if (view === 'zwischenablage') return viewClip(arg);
  if (view === 'listentext') return viewListText(arg);
  if (view === 'pdf') return viewPdf(arg, h.split('/')[3]);
  if (first && wantsStart(view)) return viewStart();
  ui.importItems = view === 'import' ? ui.importItems : null;
  return viewSongs();
}
window.addEventListener('hashchange', route);
whenSaveChanges((ok) => (ok ? showProblem() : saveWarning()));
window.addEventListener('storage', otherWindow);
window.addEventListener('pageshow', otherWindow);
window.addEventListener('focus', otherWindow);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') otherWindow(); });
route();
// Beim Start einmal: Ist seit dem letzten Tages-Stand etwas anders (z. B. nach einem Update), wird er angelegt
scheduleStand(8000);

// ---------- Offline-Betrieb ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Update bequemer machen: Ist kurz nach dem Start eine neue Version fertig geladen, lädt sich die App
  // einmal selbst neu – dann reicht einmal Öffnen statt zweimal. Streng begrenzt, damit auf der Bühne
  // und mitten in der Arbeit nie etwas neu lädt: nur Vorbereitungsmodus, nur in den ersten 30 Sekunden,
  // nur auf Übersichtsseiten, nicht während einer Eingabe, höchstens einmal pro Start.
  const hadWorker = !!navigator.serviceWorker.controller;   // beim allerersten Start gibt es nichts zu aktualisieren
  const startedAt = Date.now();
  let reloaded = false;
  try { reloaded = sessionStorage.getItem('st-reloaded') === '1'; sessionStorage.removeItem('st-reloaded'); } catch (e) { /* egal */ }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker || reloaded || isStage()) return;
    if (Date.now() - startedAt > 30000 || document.visibilityState !== 'visible') return;
    const view = (location.hash || '#/').split('/')[1] || '';
    if (!['', 'listen', 'lexikon', 'einstellungen'].includes(view)) return;
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    reloaded = true;
    try { sessionStorage.setItem('st-reloaded', '1'); } catch (e) { return; }   // ohne Merker lieber nicht neu laden
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
