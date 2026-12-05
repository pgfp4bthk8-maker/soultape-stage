// Automatische Stände (seit 0.1.60, Vorbild „automatische Sicherung mit Zurückrollen“ anderer Band-Apps;
// am 05.12.2026 mit dem Nutzer entschieden): ein Stand pro Tag mit Änderungen, die letzten 14 solcher Tage,
// dazu ein Stand direkt vor großen Aktionen (Paket oder Sicherung einspielen, Stand zurückholen).
// Liegen in IndexedDB – dort ist mehr Platz als in localStorage (dort liegen die eigentlichen Daten).
// Sie ersetzen keine Sicherungsdatei: Wird die App gelöscht oder fällt das Gerät aus, sind sie weg.
//
// Eintrag: { id, kind: 'tag' | 'vor', reason, at, day, mark, songs, lists, data }
//   kind 'tag': id = 'tag-JJJJ-MM-TT', wird an diesem Tag mit dem jeweils neuesten Stand überschrieben
//   kind 'vor': id = 'vor-<Zeit>', bleibt, wie er ist

const DB_NAME = 'soultape-stage-staende';
const STORE = 'staende';
export const KEEP_DAYS = 14;    // so viele Tage mit Änderungen
export const KEEP_BEFORE = 10;  // so viele Stände vor großen Aktionen

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Kein IndexedDB')); return; }
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    dbp.catch(() => { dbp = null; });
  }
  return dbp;
}
const done = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
async function tx(mode, fn) {
  const d = await db();
  const t = d.transaction(STORE, mode);
  // Erst auf das Ende horchen, dann arbeiten – sonst kann „complete“ schon vorbei sein
  const finished = new Promise((resolve, reject) => {
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Abgebrochen'));
  });
  finished.catch(() => {});   // Fehler meldet unten das await
  const out = await fn(t.objectStore(STORE));
  await finished;
  return out;
}

/** Datum des Geräts als JJJJ-MM-TT (nicht UTC – sonst zählt der Abend zum nächsten Tag). */
export function dayOf(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Alle Stände ohne Inhalt, neueste zuerst. */
export async function listStaende() {
  const all = await tx('readonly', (s) => done(s.getAll()));
  return all.map(({ data, ...rest }) => rest).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** Ein Stand mit Inhalt (Text) oder null. */
export async function getStand(id) {
  return (await tx('readonly', (s) => done(s.get(id)))) || null;
}

/** Löscht alte Stände: die neuesten KEEP_DAYS Tages-Stände und KEEP_BEFORE Vorher-Stände bleiben. */
async function prune() {
  const all = await listStaende();
  const drop = [
    ...all.filter((x) => x.kind === 'tag').slice(KEEP_DAYS),
    ...all.filter((x) => x.kind !== 'tag').slice(KEEP_BEFORE),
  ];
  if (drop.length) await tx('readwrite', (s) => Promise.all(drop.map((x) => done(s.delete(x.id)))));
}

/**
 * Legt einen Stand ab. stand = Ergebnis von standNow() aus store.js.
 * kind 'tag': nur, wenn sich seit dem letzten Tages-Stand etwas geändert hat (mark).
 * Ist der Speicher voll, werden die ältesten Stände gelöscht und es wird noch einmal versucht.
 */
export async function putStand(stand, kind = 'tag', reason = '') {
  if (!stand) return false;
  const now = new Date();
  const rec = {
    id: kind === 'tag' ? `tag-${dayOf(now)}` : `vor-${now.toISOString()}`,
    kind, reason, at: now.toISOString(), day: dayOf(now), mark: stand.mark, songs: stand.songs, lists: stand.lists, data: stand.data,
  };
  if (kind === 'tag') {
    const last = (await listStaende()).find((x) => x.kind === 'tag');
    if (last && last.mark === stand.mark) return false;   // nichts geändert
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await tx('readwrite', (s) => done(s.put(rec)));
      await prune();
      return true;
    } catch (e) {
      // Speicher voll: den ältesten Stand opfern und noch einmal versuchen
      const all = await listStaende().catch(() => []);
      const oldest = all[all.length - 1];
      if (!oldest || oldest.id === rec.id) return false;
      await tx('readwrite', (s) => done(s.delete(oldest.id))).catch(() => {});
    }
  }
  return false;
}
