// Setliste als Text für WhatsApp & Co. (seit 0.1.91), reine Rechnung. Seite: viewListText() in js/app.js.
// *fett* und _kursiv_ versteht WhatsApp; abschaltbar, weil Mail und Notizen die Zeichen stehen lassen.

/** Was im Text steht: [Schalter, Beschriftung, Vorgabe] */
export const LIST_TEXT = [['key', 'Tonart', true], ['sums', 'Spielzeit', true], ['dur', 'Dauer je Song', false], ['artist', 'Interpret', false],
  ['lead', 'Lead-Gesang', false], ['no', 'Songnummer', false], ['blocks', 'Blöcke', true], ['bold', 'Fett für WhatsApp', true]];
/** Tolerant gelesen: fehlende oder fremde Werte = Vorgabe. */
export const cleanListText = (x) => Object.fromEntries(LIST_TEXT.map(([k, , def]) => [k, x && typeof x[k] === 'boolean' ? x[k] : def]));

const flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
/** Auszeichnung nur, wenn gewünscht; Sternchen im Namen selbst würden sie abbrechen. */
const wrap = (on, c, t) => (on && flat(t) ? c + flat(t).split(c).join('').trim() + c : flat(t));

/**
 * head: { intro, name, info: [Text], time }
 * parts: [{ type: 'set', name, n, time } | { type: 'block' | 'break', name } | { type: 'song', title, artist, key, dur, lead, no }]
 * Die Songs sind durchgezählt, auch über Pausen hinweg.
 */
export function listText(head, parts, opts) {
  const o = cleanListText(opts), out = [];
  const gap = () => { if (out.length && out[out.length - 1]) out.push(''); };
  if (String(head.intro || '').trim()) out.push(String(head.intro).replace(/\r\n?/g, '\n').trim(), '');
  out.push(wrap(o.bold, '*', head.name));
  const info = [...head.info, o.sums ? head.time : ''].filter(Boolean).join(' · ');
  if (info) out.push(info);
  let n = 0, first = true;
  for (const p of parts) {
    if (p.type === 'song') {
      if (first) gap();
      first = false;
      const add = [o.key ? p.key : '', o.dur ? p.dur : '', o.lead && p.lead ? `Lead: ${flat(p.lead)}` : '', o.no && p.no ? `Nr. ${p.no}` : ''].filter(Boolean).join(', ');
      out.push(`${++n}. ${flat(p.title)}${o.artist && flat(p.artist) ? ` – ${flat(p.artist)}` : ''}${add ? ` (${add})` : ''}`);
      continue;
    }
    if (p.type === 'block') { if (o.blocks) { if (first) gap(); first = false; out.push(wrap(o.bold, '_', p.name)); } continue; }
    gap();
    first = false;
    if (p.type === 'break') { out.push(`– ${flat(p.name) || 'Pause'} –`, ''); continue; }
    out.push(`${wrap(o.bold, '*', p.name)} (${[`${p.n} ${p.n === 1 ? 'Song' : 'Songs'}`, o.sums ? p.time : ''].filter(Boolean).join(', ')})`);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out.join('\n');
}
