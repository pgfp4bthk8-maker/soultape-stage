// Technik: Kanalliste und Bühnenplan (seit 0.1.63). Am 05.12.2026 mit dem Nutzer entschieden: für den eigenen Aufbau
// der Band (nicht als Techrider für Fremde), Bühnenplan als 3 × 3-Raster statt Ziehen, geht im Band-Paket an alle.
// settings.tech = { channels: [{ id, ch, src, who, input, mic, stand, note }], plot: { hl, hm, hr, ml, mm, mr, vl, vm, vr } }
// Namen stehen nie im Code – nur, was die Band einträgt.

const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** Spalten der Kanalliste: [Feld, Überschrift, Platzhalter] */
export const CH_FIELDS = [
  ['ch', 'Kanal', 'z. B. 7'],
  ['src', 'Quelle', 'z. B. Gesang 1, Keys L'],
  ['who', 'Wer', 'Name'],
  ['input', 'Eingang', 'z. B. A3'],
  ['mic', 'Mikro / DI', 'z. B. SM58, DI-Box'],
  ['stand', 'Stativ', 'z. B. Galgen kurz'],
  ['note', 'Notiz', ''],
];

/** Bühnenplan-Felder aus Sicht des Publikums: hinten / Mitte / vorne × links / Mitte / rechts */
export const PLOT_ROWS = [['h', 'hinten'], ['m', 'Mitte'], ['v', 'vorne (Publikum)']];
export const PLOT_COLS = [['l', 'links'], ['m', 'Mitte'], ['r', 'rechts']];
export const PLOT_CELLS = PLOT_ROWS.flatMap(([r]) => PLOT_COLS.map(([c]) => r + c));

/** Liest settings.tech tolerant: fehlt oder ist kaputt → leer. Leere Kanalzeilen fallen weg. */
export function cleanTech(t) {
  const o = t && typeof t === 'object' ? t : {};
  const channels = (Array.isArray(o.channels) ? o.channels : []).filter((x) => x && typeof x === 'object').map((x) => {
    const row = { id: str(x.id) || Math.random().toString(36).slice(2, 10) };
    for (const [f] of CH_FIELDS) row[f] = str(x[f]);
    return row;
  }).filter((x) => CH_FIELDS.some(([f]) => x[f]));
  const p = o.plot && typeof o.plot === 'object' ? o.plot : {};
  const plot = {};
  for (const k of PLOT_CELLS) if (str(p[k])) plot[k] = str(p[k]);
  return { channels, plot };
}

export const hasTech = (t) => { const c = cleanTech(t); return c.channels.length > 0 || Object.keys(c.plot).length > 0; };

/** Vergleichsform ohne IDs (für „gleich wie bei dir?“ beim Paket). */
export function techKey(t) {
  const c = cleanTech(t);
  return JSON.stringify({ ch: c.channels.map((x) => CH_FIELDS.map(([f]) => x[f])), plot: c.plot });
}

/** Kurzbeschreibung, z. B. „12 Kanäle, Bühnenplan mit 5 Feldern“. */
export function techText(t) {
  const c = cleanTech(t), n = c.channels.length, p = Object.keys(c.plot).length;
  return [n ? `${n} ${n === 1 ? 'Kanal' : 'Kanäle'}` : '', p ? `Bühnenplan mit ${p} ${p === 1 ? 'Feld' : 'Feldern'}` : ''].filter(Boolean).join(', ') || 'leer';
}
