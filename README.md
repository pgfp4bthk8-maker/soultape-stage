# SoulTape Stage

Bühnen- und Vorbereitungs-App für die Band **SoulTape**: Leadsheets, Setlisten und Song-Ablauf für die ganze Band. Sie läuft auf iPad, Handy und PC, auch ohne Internet. Für das Keyboard (Nord Electro 7 73 HP) gibt es dazu Soundvorschläge mit Schritt-für-Schritt-Anleitung.

**Version:** 0.1.91 – was sich in jeder Version geändert hat, steht in [`CHANGELOG.md`](CHANGELOG.md).

## Was die App kann

**Für alle Musiker**
- **Profil mit Rolle** (Keyboard, Gesang, Gitarre, Bass, Schlagzeug, Mischpult, auch mehrere): Jeder sieht, was er braucht, z. B. Akkorde, Nord-Sounds, Metronom oder Wing-Snapshot.
- **Leadsheets im ChordPro-Format**: Import (auch mehrere Songs pro Datei, z. B. aus OnSong) oder direkt aus der Zwischenablage, z. B. aus Tabs & Chords; Akkorde über dem Text, Abschnitte farbig, Spielhinweise wie „(Lauf)“ orange. Wiederholungen wie „Chorus“ ohne Text schreibt die App aus.
- **Jeder hat sein eigenes Blatt**: Das importierte Original bleibt immer erhalten, Änderungen werden als neue Fassung gespeichert. Fehler lassen sich direkt im Blatt korrigieren.
- **Transponieren**, deutsche (H) oder englische (B) Schreibweise, Kapodaster, Startton.
- **Song-Ablauf**: wer wo singt, Solos, Effekte für den Mischer, als Schilder an den Abschnitten.
- **Bühnenmodus**: Tippen rechts/links blättert sanft weiter/zurück, automatisches Scrollen im Tempo des Songs, Sprung zu Abschnitten, Bildschirm bleibt an. Keine Pop-ups.
- **Visuelles Metronom** mit optionalem Klick.
- **Hörbeispiele**: Links zu Spotify, YouTube oder Apple Music pro Song.
- **Handy-Ansicht** für Sänger am Mikrofonständer, **Hell-Modus** für Sonne, **zwei Spalten** auf dem iPad quer.
- **Mein Sound** für Gitarre und Bass: Instrument, Pickup, Preset und Effekte pro Song und Abschnitt.

**Setlisten**
- Auftritte und Proben mit Sets, Pausen und **Blöcken** (ruhig, Party, Mitsingen …), Spieldauer und Stimmungskurve.
- Reihenfolge per Finger ändern, Songs über Nummer oder Titel hinzufügen, „Stand festhalten“, Liste kopieren.
- Hinweise auf Umbauten, Gesangs- und Instrumentenwechsel zwischen zwei Songs.
- Die Bühnenansicht blättert in Listen-Reihenfolge.
- **Proben-Begleiter**: Übe-Stand und offene Punkte pro Song, für die Band und für sich selbst; daraus der Vorschlag für die nächste Probe. Den Stand der Band gleicht ihr über eine kleine Datei ab.
- **Packliste** (persönlich) und **Technik** (Kanalliste und Bühnenplan der Band).

**Austausch in der Band (ohne Server)**
- **Band-Paket**: Songliste, Setlisten, Stamm-Besetzung und Technik als eine Datei für alle. Beim Einspielen sieht jeder zuerst, was sich ändert.
- **Pakete** mit einzelnen Songs und Blättern, **ChordPro-Export** für OnSong.
- Weitergeben über das Teilen-Menü von iPad und Handy (WhatsApp, Mail, AirDrop).
- **Fehler oder Wunsch melden** direkt aus der App, ebenfalls über das Teilen-Menü.
- **Setliste als Text** für WhatsApp, mit wählbarem Inhalt.
- **PDF und Druck**: einzelne Leadsheets oder eine ganze Setliste als helle A4-Mappe.
- **Bedienungsanleitung** in der App (offline), als PDF sicherbar.

**Für das Keyboard**
- **Soundvorschläge** für das Nord Electro 7 mit kurzer Beschreibung und Schritt-für-Schritt-Anleitung, mehrere Sounds pro Song.
- **Bedienfeld-Landkarten** von Orgel, Piano, Synth, Effekten und Programmbereich, in denen der gemeinte Regler aufleuchtet.
- **Soundwechsel-Marken** im Leadsheet, Speicherplatz am Nord, alter Kawai-Code.
- **Sound-Lexikon** mit Erklärungen der wichtigsten Keyboard-Klänge.

**Daten sicher halten**
- **Sicherung** als Datei, mit Ampel, die an fällige Sicherungen erinnert.
- **Automatische Stände** auf dem Gerät: einer pro Tag mit Änderungen und einer vor jedem Einspielen.
- **Offline-fähig** (Progressive Web App), auf iPad, iPhone und Android installierbar.

## Datenschutz

Songtexte und eigene Daten werden **nur lokal im Browser** des jeweiligen Geräts gespeichert. Es gibt keinen Server. Im Repository liegen keine Songtexte und keine privaten Daten.

## Lokal starten (Windows)

Die App muss über einen kleinen Webserver laufen (ein Doppelklick auf `index.html` reicht nicht, weil sie ES-Module nutzt). Im Projektordner in Git Bash:

```
node tools/server.js
```

Dann im Browser `http://localhost:8000` öffnen. Beenden mit Strg+C.

## Veröffentlichen (GitHub Pages)

Repository → **Settings** → **Pages** → Branch `main`, Ordner `/ (root)` → **Save**.
Nach ein bis zwei Minuten ist die App unter `https://<benutzername>.github.io/soultape-stage/` erreichbar.

## Neue Version veröffentlichen

1. In `js/app.js` `APP_VERSION` und in `sw.js` `CACHE` hochzählen, neue Dateien in die `FILES`-Liste von `sw.js` eintragen.
2. `CHANGELOG.md` ergänzen.
3. Commit, Tag (z. B. `v0.1.66`) und Push.

## Aufbau

Reines HTML, CSS und JavaScript ohne Build-Schritt und ohne Frameworks.

| Datei | Inhalt |
|---|---|
| `index.html` | Einstieg |
| `css/app.css` | Gestaltung (dunkles Bühnen-Design, Hell-Modus, Handy-Ansicht) |
| `js/icons.js` | Symbole auf Knöpfen und Schildern |
| `fonts/` | Titelschrift Barlow Condensed (SIL Open Font License, siehe `fonts/OFL.txt`) |
| `js/app.js` | Oberfläche und Navigation, alle Ansichten |
| `js/store.js` | Speichern, Fassungen, Sicherung, Pakete, Speicherschutz |
| `js/history.js` | Automatische Stände (IndexedDB) |
| `js/chordpro.js` | ChordPro einlesen, darstellen, transponieren, Zeilen ordnen |
| `js/chordpad.js` | Akkord-Knöpfe und Steuerkreuz beim Ändern im Blatt |
| `js/flow.js` | Song-Ablauf und Zuordnung zu den Abschnitten |
| `js/mine.js`, `js/mine-edit.js` | „Mein Sound“ für Gitarre und Bass |
| `js/cast.js` | Stimmung, Lead-Gesang, Besetzung |
| `js/blocks.js` | Blöcke in der Setliste |
| `js/listen.js` | Hörbeispiele |
| `js/listtext.js` | Setliste als Text für WhatsApp |
| `js/tech.js` | Kanalliste und Bühnenplan |
| `js/report.js` | Fehler oder Wunsch melden |
| `js/manual.js` | Text der Bedienungsanleitung |
| `js/metronome.js` | Visuelles Metronom |
| `js/autoscroll.js` | Automatisch scrollen |
| `js/data.js` | Start-Songs mit Soundvorschlägen, Sound-Lexikon |
| `js/panel.js` | Bedienfeld-Landkarten des Nord Electro 7 |
| `sw.js` | Offline-Betrieb |
| `tools/server.js` | Kleiner Webserver zum lokalen Testen |
| `CLAUDE.md` | Übergabe-Infos für Claude Code |
| `docs/ANFORDERUNGEN.md` | Ursprüngliches Anforderungsdokument (Version 0.2, November 2026) |
| `docs/NORD-ELECTRO-7.md` | Fakten zum Instrument aus dem Handbuch |

## Rechte und Lizenz

© 2026 pgfp4bthk8-maker. **Alle Rechte vorbehalten.**

Der Code von SoulTape Stage liegt öffentlich auf GitHub, damit die App über GitHub Pages kostenlos erreichbar ist. Das ist **keine Open-Source-Lizenz**. Ansehen und die App benutzen ist erlaubt. Kopieren, Verändern, Weitergeben oder Veröffentlichen – ganz oder in Teilen, auch als Grundlage für eine eigene App – nur mit schriftlicher Erlaubnis.

Ausgenommen ist die mitgelieferte Schrift Barlow Condensed in `fonts/`: Für sie gilt die SIL Open Font License (siehe `fonts/OFL.txt`). Songtexte und Akkorde enthält das Repository nicht; sie bleiben auf den Geräten der Nutzer.
