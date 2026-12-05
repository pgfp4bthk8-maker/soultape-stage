// Fehler oder Wunsch melden (seit 0.1.64). Am 05.12.2026 mit dem Nutzer entschieden: kein Server – die Meldung
// geht als Text über das Teilen-Menü des Geräts (WhatsApp, Mail, Nachrichten …), per Mail oder über die Zwischenablage.
// Gesendet wird nur, was der Nutzer eintippt, plus technische Angaben, die er vorher sieht und abwählen kann.
// Nie Songs, Blätter oder Sicherungen. Empfänger stehen nie im Code.

export const REPORT_KINDS = {
  fehler: { name: 'Fehler', icon: '🐞', hint: 'Was hast du gemacht? Was ist passiert? Was hättest du erwartet?' },
  wunsch: { name: 'Wunsch', icon: '💡', hint: 'Was fehlt dir? Wobei würde es helfen (Probe, Bühne, Vorbereitung)?' },
  frage: { name: 'Frage', icon: '❓', hint: 'Was möchtest du wissen?' },
};
export const cleanReportKind = (k) => (REPORT_KINDS[k] ? k : 'fehler');

/** Gerät, System und Browser in Kurzform, z. B. „iPad · iPadOS 18.1 · Safari · 820 × 1180 · als App“. */
export function deviceInfo(nav = navigator, win = window) {
  const ua = nav.userAgent || '';
  const touchMac = /Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1;   // iPad meldet sich seit iPadOS 13 als Mac
  // iPad im Mac-Gewand verrät die Version nur über Safari („Version/18.1“) – die passt zur iPadOS-Version
  const ios = (touchMac ? ua.match(/Version\/(\d+)\.(\d+)/) : ua.match(/OS (\d+)[_.](\d+)/) || []) || [];
  const iosv = ios.slice(1, 3).join('.');
  let dev = '', os = '';
  if (/iPad/.test(ua) || touchMac) { dev = 'iPad'; os = iosv ? `iPadOS ${iosv}` : 'iPadOS'; }
  else if (/iPhone/.test(ua)) { dev = 'iPhone'; os = iosv ? `iOS ${iosv}` : 'iOS'; }
  else if (/Android/.test(ua)) { dev = /Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet'; os = `Android ${(ua.match(/Android ([\d.]+)/) || [])[1] || ''}`.trim(); }
  else if (/Windows/.test(ua)) { dev = 'PC'; os = 'Windows'; }
  else if (/Macintosh/.test(ua)) { dev = 'Mac'; os = 'macOS'; }
  else if (/Linux/.test(ua)) { dev = 'PC'; os = 'Linux'; }
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  const scr = win.screen ? `${win.screen.width} × ${win.screen.height}` : '';
  let app = false;
  try { app = !!(nav.standalone || (win.matchMedia && win.matchMedia('(display-mode: standalone)').matches)); } catch (e) { /* egal */ }
  return [dev, os, browser, scr, app ? 'als App' : 'im Browser'].filter(Boolean).join(' · ');
}

/**
 * Text der Meldung. info = { version, name, roles, mode, page, device, songs, lists } – nur, wenn withInfo.
 * → { title, text }
 */
export function reportText({ kind, text, withInfo, info = {} }) {
  const k = REPORT_KINDS[cleanReportKind(kind)];
  const title = `SoulTape Stage – ${k.name}`;
  const lines = [`${k.icon} ${title}`, '', (text || '').trim()];
  if (withInfo) {
    const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
    lines.push('', '– – –');
    if (info.name) lines.push(`Von: ${info.name}${info.roles ? ` (${info.roles})` : ''}`);
    lines.push(`App: Version ${info.version || '?'}${info.mode ? ` · ${info.mode}` : ''}`);
    if (info.page) lines.push(`Zuletzt offen: ${info.page}`);
    if (info.device) lines.push(`Gerät: ${info.device}`);
    if (info.songs != null) lines.push(`Daten: ${n(info.songs, 'Song', 'Songs')}, ${n(info.lists || 0, 'Setliste', 'Setlisten')}`);
  }
  return { title, text: lines.join('\n') };
}
