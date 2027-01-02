// PDF und Druck (seit 0.1.88): Leadsheets hell auf A4, einzeln oder eine ganze Setliste als Mappe.
// Es gibt keinen eigenen PDF-Schreiber: Die Seite #/pdf/… zeigt die Blätter wie auf Papier, das PDF macht das Druck-Menü
// des Geräts (offline, ohne Zusatzbibliothek). Hier steht nur das Einpassen; Inhalt und Bedienung stehen in js/app.js.

// Leere Akkordzeilen umgebrochener Zeilen ausblenden (Klasse nc) – am Bildschirm und auf Papier gleich
export function tidyRows(sh) {
  sh.querySelectorAll('.nc').forEach((e) => e.classList.remove('nc'));
  const plan = [...sh.querySelectorAll('.ln.pair')].map((p) => {
    const rows = new Map();
    for (const k of p.children) { const t = k.offsetTop; if (!rows.has(t)) rows.set(t, []); rows.get(t).push(k); }
    return [...rows.values()].filter((r) => !r.some((k) => k.querySelector('.ch')));
  });
  plan.forEach((rows) => rows.forEach((r) => r.forEach((k) => k.classList.add('nc'))));
}

export const PRINT_SIZES = { auto: 'Automatisch', s: 'Klein', m: 'Mittel', l: 'Groß' };
const FIXED = { s: 10, m: 12, l: 15 };          // Schriftgröße in pt
const PX = 96 / 25.4;                            // CSS-Pixel je Millimeter
export const PAPER_W = 210 * PX;                 // Breite des Blatts in der Vorschau
// Nutzbare Höhe: A4 (297 mm) minus Ränder aus @page (2 × 16 mm) minus Reserve, weil Geräte minimal anders rechnen
export const PAGE_H = 255 * PX;

/** Einstellungen fürs PDF (settings.pdf, pro Gerät). chords fehlt = wie in der App. */
export function cleanPrint(x) {
  const p = x && typeof x === 'object' ? x : {};
  return { size: PRINT_SIZES[p.size] ? p.size : 'auto', chords: typeof p.chords === 'boolean' ? p.chords : null, toc: p.toc !== false };
}

/** Dateiname im Druck-Menü (kommt aus dem Seitentitel): Zeichen weg, die in Dateinamen nicht gehen. */
export const printName = (t) => String(t || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'SoulTape Stage';

function setSize(el, pt, two) {
  const sh = el.querySelector('.sheet');
  if (!sh) return el.offsetHeight;
  sh.style.fontSize = pt + 'pt';
  sh.classList.toggle('cols2', !!two);
  // Tabulatur lässt sich auf Papier nicht seitlich schieben: so weit verkleinern, dass sie ganz passt
  sh.querySelectorAll('.tab').forEach((t) => {
    t.style.fontSize = '';
    const over = t.scrollWidth / t.clientWidth;
    if (over > 1) t.style.fontSize = (0.55 / over * 0.97).toFixed(3) + 'em';
  });
  tidyRows(sh);
  return el.offsetHeight;
}
/** Größte Schrift (in halben pt), mit der der Song auf eine Seite passt; 0 = passt nicht. */
function largest(el, lo, hi, two) {
  let a = lo * 2, b = hi * 2, best = 0;
  while (a <= b) {
    const m = (a + b) >> 1;
    if (setSize(el, m / 2, two) <= PAGE_H) { best = m / 2; a = m + 1; } else b = m - 1;
  }
  return best;
}
/** Umgebrochene Zeilen (zählt Zeilen, die höher sind als eine einzelne ihrer Art). */
function wraps(el) {
  const em = parseFloat(getComputedStyle(el.querySelector('.sheet')).fontSize);
  let n = 0;
  el.querySelectorAll('.ln.pair, .ln.lyr, .ln.vocal').forEach((x) => { if (x.offsetHeight > em * (x.classList.contains('pair') ? 3.2 : 1.9)) n++; });
  return n;
}
/** Zwei schmale Spalten: lieber etwas kleiner als lauter einzelne Wörter in der nächsten Zeile. */
function fewestWraps(el, best) {
  let pt = best, min = Infinity;
  for (let p = best; p >= Math.min(best, 10); p -= 0.5) {
    setSize(el, p, true);
    const n = wraps(el);
    if (n < min) { min = n; pt = p; }
    if (!n) break;
  }
  return pt;
}

/** Passt einen Song (.psong, liegt zum Messen in voller Größe im Dokument) an. Liefert die Zahl der Seiten.
 *  Automatisch: eine Seite, wenn es lesbar geht – erst eine Spalte, sonst zwei, sonst mehrere Seiten in 11 pt. */
export function fitSong(el, size) {
  let pt = FIXED[size] || 0, two = false;
  if (!pt) {
    // Erst einmal in 11 pt messen: Das sagt schon, welcher Weg in Frage kommt (jede Probe kostet Zeit, besonders auf dem iPad)
    pt = 11;
    const h = setSize(el, pt, false) / PAGE_H;
    if (h <= 1) pt = largest(el, 11, 14, false);
    else if (h < 2.4) {
      const one = h < 1.25 ? largest(el, 9, 10.5, false) : 0, dbl = largest(el, 9, 13, true);
      two = dbl > one;
      pt = two ? fewestWraps(el, dbl) : one || 11;
    }
  }
  return Math.max(1, Math.ceil(setSize(el, pt, two) / PAGE_H));
}
