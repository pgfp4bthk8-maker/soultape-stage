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

- [x] **Songliste: Scrollposition merken** (erledigt 09.12. tagsüber, Pull Request #1) (Wunsch aus der Bandprobe am 09.12.2026).
      Wer aus einer langen Liste (Songliste `#/`, Setliste `#/liste/:id`) einen Song öffnet und wieder
      zurückgeht, landet heute oben bzw. an einer zufälligen Stelle. Gewünscht: Die Liste steht wieder
      genau dort, wo man sie verlassen hat.
      - Scrollposition pro Listen-Ansicht (Hash) beim Verlassen merken, nach dem Zeichnen wiederherstellen
        (nur im Speicher der Sitzung, nichts in Sicherungen oder Paketen).
      - Wurde im Song mit ◀ ▶ weitergeblättert, zusätzlich den zuletzt geöffneten Song in der Liste
        sichtbar machen und kurz hervorheben, falls er außerhalb des Bildes liegt.
      - Auf der Bühne und am Handy genauso; Suchfeld/Filter dürfen nichts kaputt machen.
      - Testen in iPad- und Handy-Größe, mit langer Liste (erfundene Songs). Neue Version nach den Regeln
        in `CLAUDE.md` vorbereiten, aber Version/Tag nicht setzen.

## Notizen der letzten Nacht

(noch keine)
