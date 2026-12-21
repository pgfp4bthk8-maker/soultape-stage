# Plan: Nachtschicht für vier Apps

Abgestimmt am 13.12.2026. Die Anweisung für den Lauf selbst steht in [`nachtschicht.md`](nachtschicht.md).

**Ziel:** Nachts arbeitet Claude reihum an den Apps, findet Fehler und entwickelt Ideen. Gebaut wird nur, was der
Besitzer freigegeben hat – immer auf eigenem Branch mit Pull Request zum Prüfen.

**Entscheidungen:**
- Apps: soultape-stage, notenfink, kochfuchs, holzwurm – jede Nacht eine, reihum, gegen 3 Uhr. Sonnenfenster war bis 21.12.2026 dabei und ist auf Wunsch des Besitzers herausgenommen.
- Freigaben zuerst: Gibt es ein Issue mit Etikett `bauen`, baut die Nacht genau eines (das älteste) auf einem
  frischen Branch `nacht/…` vom neuesten `main` und öffnet einen Pull Request. Ist noch einer offen, wird für
  diese App nichts Neues gebaut.
- Sonst Analyse: höchstens 3 neue Vorschläge als Issues – je 1 Fehler, 1 Bedienung, 1 Idee; ohne echten Fehler
  eine zweite Idee; ernste Fehler immer. Keine doppelten, keine abgelehnten (geschlossen als „not planned“).
- Etiketten: `nachtschicht`, `fehler`, `bedienung`, `idee`, `bauen` (setzt nur der Besitzer), `bericht`.
- `main` ist in allen fünf Repos per Ruleset geschützt, ohne Ausnahme: Änderungen nur über Pull Request.
- Bericht: angeheftetes Issue „Nachtschicht-Bericht“ in soultape-stage (letzte 7 Nächte), zum Vorlesen geschrieben.
- Es gelten alle Regeln der Apps (keine Songtexte, keine privaten Daten, keine Links in Commits und Pull Requests).

**Bewusst später oder gar nicht:**
- Die Nachtschicht übernimmt nie selbst einen Pull Request und setzt keine Tags.
- Kein extra Lauf am Morgen. Weitere Repos erst nach Absprache.

**Offene Punkte:**
- Verbrauch nach einer Woche prüfen, ggf. seltener laufen lassen.
- Ob der Bericht im Sprachmodus unterwegs abrufbar ist, wird mit dem ersten Bericht getestet.
