// Hörbeispiele pro Song (seit 0.1.58): Links zu Spotify, YouTube oder Apple Music (am 01.12.2026 mit dem Nutzer
// entschieden: allgemein „Hörbeispiel“, weil nicht alle in der Band Spotify haben). So ist klar, nach welcher
// Aufnahme die Band spielt. Keine Anbindung an die Dienste (kein Konto, kein Server): Ein Tipp öffnet den Link,
// auf iPad/iPhone/Android in der jeweiligen App. song.listen = ['https://…', …] gehört zur Band → geht im Band-Paket mit.

import { I } from './icons.js';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const LISTEN_MAX = 6;
export const LISTEN_KINDS = { spotify: 'Spotify', youtube: 'YouTube', apple: 'Apple Music' };

const hostOf = (u) => u.hostname.toLowerCase().replace(/^(www|m)\./, '');

/**
 * Link aufräumen → saubere https-Adresse oder '' (kein Link).
 * Nimmt auch geteilten Text („Hör dir … an: https://…“) und Spotify-Adressen wie spotify:track:ID.
 * Entfernt Kennungen, die verraten, wer geteilt hat (Spotify „si“, YouTube „si“/„feature“ …);
 * behalten wird nur, was die Aufnahme bestimmt (YouTube v und t, Apple Music i = Titel im Album).
 */
export function cleanUrl(raw) {
  const s = String(raw || '').trim();
  const sp = s.match(/spotify:(track|album|playlist|artist|episode):([A-Za-z0-9]+)/i);
  if (sp) return `https://open.spotify.com/${sp[1].toLowerCase()}/${sp[2]}`;
  const m = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (!m) return '';
  let u;
  try { u = new URL(m[0]); } catch (e) { return ''; }
  const host = hostOf(u);
  const keep = (names) => {
    const p = new URLSearchParams();
    for (const n of names) if (u.searchParams.has(n)) p.set(n, u.searchParams.get(n));
    u.search = p.toString();
  };
  if (host === 'open.spotify.com') { keep([]); u.pathname = u.pathname.replace(/^\/intl-[a-z]{2}(-[a-z]{2})?\//i, '/'); u.hash = ''; }
  else if (host === 'spotify.link') { keep([]); u.hash = ''; }
  else if (host === 'youtube.com' || host === 'music.youtube.com') keep(['v', 't']);
  else if (host === 'youtu.be') keep(['t']);
  else if (host === 'music.apple.com') { keep(['i']); u.hash = ''; }
  u.protocol = 'https:';
  return u.toString();
}

/** Liste der Hörbeispiele: aufgeräumt, ohne doppelte, höchstens LISTEN_MAX. Fehlt das Feld (ältere Stände) → []. */
export function cleanListen(v) {
  const out = [];
  for (const x of Array.isArray(v) ? v : []) {
    const u = cleanUrl(x);
    if (u && !out.includes(u)) out.push(u);
  }
  return out.slice(0, LISTEN_MAX);
}

/** 'spotify' | 'youtube' | 'apple' | 'link' */
export function listenKind(url) {
  let h = '';
  try { h = hostOf(new URL(url)); } catch (e) { return 'link'; }
  if (h === 'open.spotify.com' || h === 'spotify.link') return 'spotify';
  if (h === 'youtube.com' || h === 'youtu.be' || h === 'music.youtube.com') return 'youtube';
  if (h === 'music.apple.com') return 'apple';
  return 'link';
}

/** Anzeigename: Dienst oder bei anderen Links die Adresse ohne www. */
export function listenLabel(url) {
  const k = listenKind(url);
  if (LISTEN_KINDS[k]) return LISTEN_KINDS[k];
  try { return hostOf(new URL(url)); } catch (e) { return 'Link'; }
}

/** Suche in den drei Diensten nach Titel + Interpret – für Songs ohne Hörbeispiel. */
export function searchLinks(title, artist) {
  const q = encodeURIComponent(`${title || ''} ${artist || ''}`.trim());
  return [
    { kind: 'spotify', url: `https://open.spotify.com/search/${q}` },
    { kind: 'youtube', url: `https://www.youtube.com/results?search_query=${q}` },
    { kind: 'apple', url: `https://music.apple.com/de/search?term=${q}` },
  ];
}

const linkAttrs = 'target="_blank" rel="noopener noreferrer"';

/** Zeile in der Song-Ansicht (nur Vorbereitung): Knöpfe zu den Hörbeispielen oder, ohne Link, Suche. */
export function listenHtml(song) {
  const list = cleanListen(song.listen);
  if (list.length) {
    return `<div class="listen prep-only"><span class="lh">${I.phones} Hörbeispiel</span>${list.map((u) =>
      `<a class="btn lk lk-${listenKind(u)}" href="${esc(u)}" ${linkAttrs}>${I.play} ${esc(listenLabel(u))}</a>`).join('')}</div>`;
  }
  return `<div class="listen none prep-only"><span class="lh">${I.phones} Noch kein Hörbeispiel – suchen in</span>${searchLinks(song.title, song.artist).map((x) =>
    `<a class="lk-search" href="${esc(x.url)}" ${linkAttrs}>${LISTEN_KINDS[x.kind]}</a>`).join('<span class="muted">·</span>')}
    <span class="muted small">Gefunden? Link unter „Bearbeiten“ eintragen.</span></div>`;
}
