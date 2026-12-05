# Nachtschicht – Aufgaben

Diese Datei steuert die automatische Nachtschicht. Ein geplanter Lauf liest sie jede Nacht,
erledigt die **erste offene Aufgabe** und öffnet einen Pull Request. Aufgaben pflegt der Mensch.

## Regeln für den Lauf

- Nur auf dem Branch `nachtschicht` arbeiten. Nie auf `main` pushen, nie Tags setzen, `APP_VERSION`/`CACHE` nicht ändern.
- Pro Nacht genau **eine** Aufgabe. Danach abhaken (`[x]` + Datum) und unten eine kurze Notiz schreiben.
- Alle Regeln aus `CLAUDE.md` gelten, besonders: keine Songtexte, keine privaten Daten, kein Build-Schritt, keine Frameworks.
- Fremde Apps dienen nur als Ideenquelle: Funktionen beschreiben, keinen fremden Code, kein fremdes Design, keine Markennamen in der App übernehmen. Bei Open-Source-Code zuerst die Lizenz prüfen.
- Ist eine Aufgabe unklar: nicht raten, die Frage unten notieren und die Nacht beenden.

## Aufgaben

- [ ] **Recherche: vergleichbare Apps.** Erst die eigene App analysieren (was kann sie heute?).
      Dann vergleichbare Bühnen-, Setlisten- und Leadsheet-Apps im Netz ansehen (z. B. OnSong, forScore,
      BandHelper, Setlist Maker, Songbook) und Bandsoftware allgemein. Ergebnis als `docs/RECHERCHE.md`:
      1. Kurzprofil der eigenen App.
      2. Je Vergleichs-App: Zielgruppe, Stärken, auffällige Funktionen, Quelle (Link).
      3. Ideenliste als Tabelle: Idee · Nutzen (hoch/mittel/niedrig) · Aufwand (hoch/mittel/niedrig) ·
         passt zu den Regeln? (ja / nein, weil …). Die besten Ideen mit ⭐ kennzeichnen.
      Nichts am Code ändern – nur der Bericht.

## Notizen der letzten Nacht

(noch keine)
