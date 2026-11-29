// Automatisch scrollen (seit 0.1.34)
// Das Blatt läuft gleichmäßig nach unten, so dass es zum Liedende unten ankommt.
// Gespeichert wird pro Song nur der Faktor (song.scrollRate, 1 = genau nach Liedlänge) – die eigentliche
// Geschwindigkeit wird in jedem Bild aus der aktuellen Länge des Blatts neu gerechnet. Ändert sich das Blatt,
// die Schrift oder die Bildschirmgröße, passt sich das Tempo also von selbst an.
// Wischen und Tipp-Blättern bleiben, wie sie sind: Danach läuft das Scrollen an der neuen Stelle weiter.

export const AUTO_DEFAULT_SEC = 210;   // ohne eingetragene Dauer wird mit 3:30 gerechnet
export const AUTO_STEP = 0.1;          // − / + ändern um 10 %
export const AUTO_MIN = 0.3, AUTO_MAX = 3;

/** Faktor auf eine Nachkommastelle, in erlaubten Grenzen; fehlt er, gilt 1. */
export const cleanRate = (r) => {
  const n = Math.round((+r || 1) * 10) / 10;
  return Math.min(AUTO_MAX, Math.max(AUTO_MIN, n));
};
export const stepRate = (r, dir) => cleanRate(cleanRate(r) + dir * AUTO_STEP);
export const rateText = (r) => cleanRate(r).toFixed(1).replace('.', ',') + '×';
export const autoSec = (sec) => (+sec > 0 ? +sec : AUTO_DEFAULT_SEC);

/** Geschwindigkeit in Pixel pro Sekunde: Strecke ÷ Liedlänge × Faktor (reine Rechnung). */
export const autoSpeed = (span, sec, rate) => Math.max(0, span) / autoSec(sec) * cleanRate(rate);

/**
 * Strecke, die das Blatt laufen muss: vom Blattanfang (direkt unter Kopf- und Notenleiste)
 * bis ganz nach unten. Wird in jedem Bild neu gemessen.
 */
export function autoGeometry() {
  const sh = document.getElementById('sheet');
  if (!sh) return null;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const bar = document.querySelector('.sheetbar');
  const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 0;
  const top = sh.getBoundingClientRect().top + window.scrollY - head - (bar ? bar.offsetHeight : 0);
  const y0 = Math.min(max, Math.max(0, top));
  return { y0, max, span: max - y0 };
}

// ---------- Ablauf ----------
let run = null;   // { key, sec, rate, pos, last, lastSet, hold, raf, busy, onStop }
let touching = false;

export const autoRunning = (key) => !!run && (key === undefined || run.key === key);
export const autoRate = () => (run ? run.rate : null);

// Eigenes Wischen (Finger, Schwung danach, Mausrad) erkennen: Dann folgt das Scrollen der neuen Stelle.
window.addEventListener('touchstart', () => { touching = true; }, { passive: true });
window.addEventListener('touchend', () => { touching = false; if (run) run.hold = performance.now() + 250; }, { passive: true });
window.addEventListener('touchcancel', () => { touching = false; }, { passive: true });
window.addEventListener('scroll', () => {
  if (run && Math.abs(window.scrollY - run.lastSet) > 2) run.hold = performance.now() + 250;
}, { passive: true });
// War die App im Hintergrund (anderes Programm, Bildschirm aus), geht es ohne Sprung weiter
document.addEventListener('visibilitychange', () => { if (run) run.last = performance.now(); });

function tick(now) {
  if (!run) return;
  const r = run;
  // Liefert der Browser kurz keine Bilder (Ruckler), wird die Zeit nachgeholt – aber höchstens 1 s auf einmal
  const dt = Math.min(1, Math.max(0, (now - r.last) / 1000));
  r.last = now;
  const g = autoGeometry();
  if (!g) { stopAuto(); return; }
  const y = window.scrollY;
  if (touching || now < r.hold || r.busy()) {
    // Jemand scrollt oder blättert gerade selbst: nicht dagegenhalten, nur mitlesen
    r.pos = y; r.lastSet = y;
  } else {
    if (Math.abs(y - r.lastSet) > 2) r.pos = y;
    r.pos = Math.min(g.max, r.pos + autoSpeed(g.span, r.sec, r.rate) * dt);
    window.scrollTo(0, r.pos);
    r.lastSet = window.scrollY;
    if (r.pos >= g.max - 0.5) { const cb = r.onStop; stopAuto(); if (cb) cb(); return; }   // unten angekommen
  }
  r.raf = requestAnimationFrame(tick);
}

/**
 * Startet das Scrollen. key = Song-ID (beim Neuzeichnen desselben Songs läuft es weiter),
 * busy = läuft gerade eine eigene Bewegung (Tipp-Blättern)?, onStop = unten angekommen.
 */
export function startAuto({ key, sec, rate, busy = () => false, onStop = null }) {
  stopAuto();
  const g = autoGeometry();
  if (!g) return false;
  // Steht das Blatt schon ganz unten, beginnt es wieder am Anfang
  if (window.scrollY >= g.max - 2 && g.y0 < g.max) window.scrollTo(0, g.y0);
  const y = window.scrollY;
  run = { key, sec, rate: cleanRate(rate), pos: y, lastSet: y, last: performance.now(), hold: 0, raf: 0, busy, onStop };
  run.raf = requestAnimationFrame(tick);
  return true;
}
export function setAutoRate(rate) { if (run) run.rate = cleanRate(rate); }
export function setAutoSec(sec) { if (run) run.sec = sec; }
export function setAutoStop(onStop) { if (run) run.onStop = onStop; }
export function stopAuto() {
  if (run && run.raf) cancelAnimationFrame(run.raf);
  run = null;
}
