# Plan: Blatt-Ansicht beim Ändern (Version 0.1.86, 27.12.2026)

**Ziel:** Akkorde direkt im Blatt antippen, tauschen, verschieben, einfügen und löschen, ohne Klammern und ohne Tastatur.

**Entscheidungen**
- Direkt im ganzen Blatt; Akkord-Knöpfe, Pfeile und Papierkorb stehen als feste Leiste unten.
- Verschieben: Akkord antippen, dann das Zielwort, auch in einer anderen Zeile.
- Der Akkord landet am Wortanfang, ◀ ▶ schiebt ihn Buchstabe für Buchstabe weiter.
- Sofort gespeichert in der Arbeitsfassung; „Rückgängig“ nimmt jeden Schritt einzeln zurück.
- Umschalter „Blatt | Text“; das Gerät merkt sich die letzte Wahl, beim ersten Mal kommt „Blatt“.

**Bewusst später oder gar nicht**
- Akkorde mit dem Finger ziehen.
- Text ändern oder Zeilen anlegen in der Blatt-Ansicht (dafür „Text“).

**Verhalten im Einzelnen**
- Überschriften, Hinweise und Soundwechsel öffnen beim Antippen das Textfeld.
- Transponierte Songs: Die Knöpfe zeigen die Akkorde wie im Blatt, gespeichert wird die Schreibweise des Blatts.
- Akkordzeile über einer Textzeile wird beim ersten Ändern in der Arbeitsfassung zur Klammer-Schreibweise.
- Reine Akkordzeilen: tauschen, löschen, ◀ ▶ ändert die Reihenfolge.
- Tabulatur und blasse Wiederholungen sind nicht antippbar.
- Würde eine Änderung den Songtext oder die Art einer Zeile verändern, lehnt die App sie ab.
