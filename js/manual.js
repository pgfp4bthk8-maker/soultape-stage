// Bedienungsanleitung (seit 0.1.68). Am 05.12.2026 mit dem Nutzer entschieden: als Seite in der App (#/anleitung),
// offline verfügbar, „Als PDF sichern / drucken“ über das Druck-Menü des Geräts. Gehört zur App-Version –
// ändert sich die Bedienung, diesen Text mitziehen (wie die Kurzeinweisung in viewIntro()).
// Keine Namen, keine Songtexte: Beispiele nur mit Rollen und ausgedachten Zeilen.

import { I } from './icons.js';

/** Kapitel: { id, title, html }. Reine Inhalte, die Seite baut viewManual() in js/app.js. */
export const MANUAL = [
  {
    id: 'ueberblick', title: 'Überblick',
    html: `
<p>SoulTape Stage ist die App der Band für Leadsheets, Setlisten und den Ablauf der Songs. Sie läuft auf iPad, iPhone, Android-Handy und PC – im Browser oder als App vom Home-Bildschirm – und funktioniert auch <b>ohne Internet</b>.</p>
<h3>Zwei Modi</h3>
<ul>
  <li><b>Vorbereitung</b> – zu Hause und in der Probe: Songs anlegen, Blätter importieren und korrigieren, Setlisten bauen, Pakete austauschen, Einstellungen.</li>
  <li><b>Bühne</b> – beim Auftritt: nur lesen, blättern und durch die Setliste gehen. Bearbeiten, Einstellungen und Hinweise sind ausgeblendet, damit nichts aus Versehen passiert. Es erscheinen keine Pop-ups.</li>
</ul>
<p>Umgeschaltet wird mit dem <b>Schalter oben rechts</b>. Er hat zwei Seiten, „Vorbereitung“ (am Handy „Vorb.“) und „Bühne“: Die farbig hinterlegte Seite ist der Modus, in dem du gerade bist – auf der Bühne rot. Ein Tipp auf die andere Seite wechselt, ein Tipp auf die hinterlegte Seite bewirkt nichts. Im Bühnenmodus steht über Song- und Setlisten zusätzlich eine Zeile „Bühnenmodus – Bearbeiten nur in der Vorbereitung“. Kannst du etwas nicht bearbeiten, schau zuerst auf diesen Schalter.</p>
<h3>Wo liegen meine Daten?</h3>
<p>Alles, was du einträgst, liegt <b>nur auf deinem Gerät</b>. Es gibt keinen Server und kein Konto. Deshalb gilt:</p>
<ul>
  <li>Austausch mit der Band läuft über Dateien (<b>Band-Paket</b>), die ihr euch per WhatsApp, Mail oder AirDrop schickt.</li>
  <li>Vor Datenverlust schützt dich nur die <b>Sicherung</b> – eine Datei, die du regelmäßig speicherst (siehe Kapitel „Sicherung und Stände“).</li>
  <li>Songtexte bleiben bei dir. Sie gehen nur mit, wenn du ein Blatt ausdrücklich in ein Paket packst.</li>
</ul>
<h3>Hilfe in der App</h3>
<p>Das runde <b>?</b> oben öffnet die Kurzeinweisung (3 Schritte). Von dort und unter Einstellungen → Mein Profil kommst du zu dieser Anleitung und zu „${I.chat} Fehler oder Wunsch melden“.</p>`,
  },
  {
    id: 'einrichten', title: 'Einrichten',
    html: `
<h3>Als App installieren</h3>
<ul>
  <li><b>iPad und iPhone:</b> Die Adresse der App in <b>Safari</b> öffnen → Teilen-Symbol (Kästchen mit Pfeil nach oben) → „Zum Home-Bildschirm“.</li>
  <li><b>Android:</b> In <b>Chrome</b> öffnen → Menü ⋮ oben rechts → „Zum Startbildschirm hinzufügen“ bzw. „App installieren“.</li>
  <li><b>PC:</b> einfach im Browser öffnen.</li>
</ul>
<p>Danach startet die App wie eine normale App und funktioniert auch offline. Wichtig: Die Daten der installierten App und die im Browser sind auf dem iPad <b>getrennt</b>. Bleib bei einem von beiden – am besten bei der installierten App.</p>
<h3>Updates</h3>
<p>Neue Versionen lädt die App still im Hintergrund, sobald Internet da ist. Aktiv werden sie beim nächsten Start. Auf der Bühne und in einem geöffneten Song lädt die App nie neu. Die aktuelle Version steht ganz unten in den Einstellungen, auf iPad und PC auch oben in der Leiste (z. B. „v0.1.68“).</p>
<h3>Erster Start: Profil und Rolle</h3>
<p>Beim ersten Start erscheint ein Begrüßungsbildschirm mit „Kurzeinweisung“ und „Weiter zur App“. Er kommt so lange wieder, bis du einen Namen eingetragen hast.</p>
<ul>
  <li><b>Name:</b> steht auf Paketen, die du verschickst, und auf Meldungen.</li>
  <li><b>Rolle:</b> Keyboard, Gesang, Gitarre, Bass, Schlagzeug oder Mischpult – <b>mehrere möglich</b> (z. B. Keyboard + Gesang). Die Rolle stellt ein, was du siehst.</li>
  <li><b>Anzeigen:</b> Unter Einstellungen → Mein Profil schaltest du jeden Punkt einzeln an oder aus: Akkorde im Blatt, Nord-Sounds und Anleitungen, Metronom, Ablauf, Wing-Snapshot, Mein Sound.</li>
</ul>
<h3>Songs von der Band holen</h3>
<p>Die gemeinsame Songliste und die Setlisten bekommst du als <b>Band-Paket</b> (eine Datei mit der Endung <code>.json</code>). Speichere sie in „Dateien“ und wähle sie unter Songliste → „${I.more}“ → „${I.share} Songs teilen“ → <b>Paket einspielen</b> aus. Du siehst zuerst eine Vorschau, überschrieben wird nichts ohne dein Zutun. Mehr dazu im Kapitel „Austausch in der Band“.</p>
<h3>Deine eigenen Blätter</h3>
<p>Jeder Musiker hat pro Song sein <b>eigenes Blatt</b> – Akkorde und Text unterscheiden sich je nach Instrument und Stimme. Deine Blätter holst du über „${I.import} Leadsheets importieren“ in die App, z. B. als ChordPro-Export aus OnSong, oder direkt aus <b>Tabs &amp; Chords</b> über „${I.clip} Aus Zwischenablage“ (siehe Kapitel „Leadsheets“).</p>`,
  },
  {
    id: 'songliste', title: 'Die Songliste',
    html: `
<p>Die Songliste ist die Startseite („Songs“ oben in der Leiste).</p>
<ul>
  <li><b>Suchen:</b> Titel, Interpret oder <b>Songnummer</b> ins Suchfeld tippen.</li>
  <li><b>Linkes Auswahlfeld („Alle Songs“):</b> grenzt die Liste ein, z. B. „Ohne Leadsheet“, „Ohne Hörbeispiel“, „Mit fehlenden Angaben“, nach Stimmung oder Schlagwort.</li>
  <li><b>Rechtes Auswahlfeld („Titel A–Z“):</b> sortiert nach Titel, Songnummer, Interpret, Tonart, Tempo, Stimmung oder Dauer. „${I.reset} Zurücksetzen“ stellt beides zurück. Die Auswahl gilt, solange die App offen ist.</li>
  <li><b>„${I.plus} Neuer Song“</b> (am Handy „Neu“) legt einen neuen, leeren Song an.</li>
  <li><b>Rechts in jeder Zeile:</b> Tonart, Speicherplatz am Nord und Dauer. Ist der Platz <b>gefüllt</b>, ist der Sound auf dem Nord gespeichert; nur ein <b>Umriss</b> heißt: noch nicht. Ein Strich „–“ heißt: noch keine Tonart eingetragen.</li>
</ul>
<h3>Hinter dem Knopf „${I.more}“</h3>
<ul>
  <li><b>„${I.clip} Aus Zwischenablage“</b> legt einen neuen Song mit dem kopierten Blatt an, z. B. aus Tabs &amp; Chords (Kapitel „Leadsheets“).</li>
  <li><b>„${I.table} Schnell eintragen“</b> zeigt alle Songs als Tabelle: Stimmung, Lead-Gesang, Chor, Tempo, Dauer und Tonart. Jedes Feld wird sofort gespeichert. Enter springt ins gleiche Feld der nächsten Zeile. Mit „nur Songs mit Lücken“ siehst du nur Songs, bei denen noch etwas fehlt.</li>
  <li><b>„${I.import} Leadsheets importieren“</b> und <b>„${I.share} Songs teilen“</b> – siehe die Kapitel dazu.</li>
</ul>
<p><b>Zurück zur Liste:</b> Song- und Setliste merken sich, wo du warst. Gehst du aus einem Song zurück, steht die Liste wieder an derselben Stelle. Hast du im Song mit ${I.left} ${I.right} weitergeblättert, holt sie den zuletzt geöffneten Song ins Bild und hebt ihn kurz farbig hervor. Die Stelle gilt, solange die App offen ist.</p>
<p>Steht über der Liste ein gelber oder roter Hinweis „Sicherung fällig“, tippe auf „Jetzt sichern“ – das öffnet die Einstellungen, wo du die Sicherung speicherst.</p>
<p>Eine <b>Dauer in grau-kursiv</b> oder mit „ca.“ ist ein Schätzwert der App (Länge der Originalaufnahme). Sobald du die echte Dauer einträgst, verschwindet der Hinweis.</p>`,
  },
  {
    id: 'song', title: 'Ein Song',
    html: `
<p>Antippen eines Songs öffnet ihn. Solange ein Song offen ist, <b>bleibt der Bildschirm an</b>.</p>
<h3>Oben</h3>
<ul>
  <li><b>${I.left} Titel ${I.right}</b> – zum vorigen und nächsten Song (in Reihenfolge der Setliste, wenn du aus einer Setliste kommst). ${I.pause} am Weiter-Knopf heißt: danach kommt eine Pause.
    Kommst du aus einer Setliste, steht unter dem Titel z. B. „Sommerfest · Set 1 · 4/18“ (Name der Setliste, Set, Song 4 von 18), und oben im Menü ist „Setlisten“ hinterlegt. Fehlt diese Zeile, blätterst du durch die Songliste (alphabetisch). Ein Tipp auf den Titel führt zurück zur Liste. Am Handy ersetzt der große Knopf mit dem nächsten Song darunter das ${I.right} oben.</li>
  <li><b>Nummer neben dem Titel</b> – öffnet eine Ziffernreihe: Songnummer tippen, dann den angezeigten Song antippen. Das geht auch auf der Bühne. Steht der Song in der laufenden Setliste, geht es von dort weiter. Steht er nicht darin, zeigt die Zeile unter dem Titel „Einschub“, und ${I.right} führt danach zum nächsten Song der Setliste. Ein Tipp daneben schließt die Ziffernreihe.</li>
  <li><b>Striche unter dem Titel</b> (nur aus einer Setliste): ein Strich pro Song, der helle ist der aktuelle. Eine Lücke ist eine Pause.</li>
  <li>Unter der Leiste stehen in einer Zeile Interpret, Dauer, Tempo, Stimmung und wer singt. In der Vorbereitung führt rechts <b>„Song bearbeiten ${I.right}“</b> (am Handy „Bearbeiten“) zum Formular mit allen Angaben.</li>
  <li>Je nach Rolle siehst du außerdem „Mein Sound“ oder den Wing-Snapshot.</li>
  <li><b>Nord-Programm</b> (nur mit Nord-Anzeige): Der Speicherplatz steht links in der Leiste und bleibt beim Scrollen sichtbar, am Handy steht er unter der Leiste. Der Programmname steht nur dabei, wenn er anders heißt als der Song. Rot gefüllt = auf dem Nord gespeichert, nur Umriss = noch nicht. In der Vorbereitung klappt ein <b>Tipp darauf</b> die Sounds und die Anleitung auf. Auf der Bühne stehen die Sounds mit ihren Tipps direkt unter der Leiste; am Handy zeigt ein Tipp darauf den ganzen Text.</li>
  <li><b>Hörbeispiel</b> (nur Vorbereitung): Hinter „${I.more}“ öffnet z. B. „${I.phones} Spotify“ die Aufnahme, nach der ihr spielt. Ohne Link bietet die App dort eine Suche an.</li>
  <li>Hinweise auf <b>Umbau</b> oder <b>Besetzung</b>, wenn sich gegenüber dem vorigen Song etwas ändert.</li>
</ul>
<h3>Die Leiste über dem Blatt</h3>
<ul>
  <li><b>Transponieren − / +</b> – in Halbtönen. In der Mitte steht die klingende Tonart; bei 0 steht „Tonart“. Die Einstellung merkt sich die App pro Song. <b>Auf der Bühne und am Handy</b> steht nur die Tonart da: Tippe sie an, dann erscheinen − und + für ein paar Sekunden. So verstellt sich beim Spielen nichts aus Versehen.</li>
  <li><b>${I.note} Startton</b> – spielt den Grundton der Tonart, zum Einsingen oder Einstimmen. Erscheint, sobald beim Song eine Tonart eingetragen ist.</li>
  <li><b>A− / A+</b> – Schriftgröße des Blatts (gilt für alle Songs auf diesem Gerät).</li>
  <li><b>Scrollen − ${I.play} +</b> – automatisches Scrollen (siehe unten).</li>
  <li><b>${I.sliders}</b> – nur am Handy: blendet Schriftgröße und Scroll-Tempo (− / +) ein und aus.</li>
  <li><b>${I.metro}</b> – Metronom ein/aus, wenn ein Tempo eingetragen ist. „${I.metro} Tempo fehlt“ führt zum Eintragen.</li>
  <li><b>${I.edit} Im Blatt ändern</b> – nur in der Vorbereitung (Kapitel „Leadsheets“). Am Handy steht nur das Zeichen.</li>
  <li><b>${I.more}</b> – nur in der Vorbereitung: Hörbeispiel, „${I.order} Zeilen ordnen“, „${I.clip} Aus Zwischenablage“ und die <b>Fassungen</b> des Blatts. Ein Tipp auf eine Fassung zeigt sie an; der Haken steht bei der aktiven.</li>
  <li><b>${I.doc} Als PDF / drucken</b> – ebenfalls hinter „${I.more}“, siehe „PDF und Drucken“ im Kapitel „Leadsheets“.</li>
  <li><b>Sprungknöpfe</b> (Intro, Verse, Chorus …) – nur in der Vorbereitung: springen direkt zu einem Abschnitt. Gleiche Abschnitte tragen „(2)“, „(3)“.</li>
</ul>
<h3>Blättern</h3>
<ul>
  <li><b>Rechts ins Blatt tippen</b> = weiter, <b>links tippen</b> = zurück. Das Blatt gleitet etwa zwei Drittel einer Bildschirmseite. Wie schnell, stellst du unter Einstellungen → Darstellung → „Blättern beim Tippen“ ein (Zügig, Ruhig, Langsam).</li>
  <li>Normales Wischen geht immer.</li>
  <li><b>Automatisch scrollen:</b> ${I.play} startet. Das Grundtempo ist so gewählt, dass das Blatt zum Liedende unten ankommt (ohne eingetragene Dauer nimmt die App 3:30). − und + machen es je 10 % langsamer oder schneller; den Faktor merkt sich die App pro Song. Wischst du zwischendurch, geht es danach von der neuen Stelle weiter.</li>
</ul>
<h3>Was im Blatt zu sehen ist</h3>
<ul>
  <li><b>Akkorde</b> in Kästchen über der Silbe, auf der sie wechseln. Deutsche (H, B) oder englische (B, Bb) Schreibweise stellst du unter Einstellungen → Darstellung ein.</li>
  <li><b>Abschnitte</b> (Intro, Strophe, Refrain …) farbig hervorgehoben, ggf. mit Schildern aus dem Ablauf (wer singt, Solo, Effekt). Der <b>Refrain</b> ist hinterlegt und hat links einen roten Rand.</li>
  <li><b>Orange</b>: kurze Spielhinweise in Klammern, z. B. „(Lauf)“ oder „(nur Gitarre)“.</li>
  <li><b>Grau-kursiv</b>: längere Klammertexte – meist Backing-Vocals oder Einwürfe.</li>
  <li><b>Blau</b>: Akkorde, die die App nicht sicher lesen kann – bitte prüfen.</li>
  <li><b>Magenta-Balken</b>: Soundwechsel am Keyboard (mit Speicherplatz groß hervorgehoben).</li>
  <li><b>Blasser Text mit ${I.repeat}</b>: Wiederholung. Steht im Blatt nur „Chorus“ ohne Text, zeigt die App den letzten Refrain noch einmal. Strophen werden nie kopiert. Dein Blatt bleibt dabei unverändert.</li>
  <li><b>„Ende“</b> markiert das Liedende; darunter geht es zum nächsten Song.</li>
</ul>
<h3>Metronom</h3>
<p>Mit eingetragenem Tempo pendelt ein Ball im Takt. <b>Tippen auf die Leiste</b> setzt die Eins – so läuft er ab diesem Schlag mit der Band. Unter Einstellungen → Metronom: Eins hervorheben, Klick hörbar (erst nach einem Tippen, so verlangt es das iPad), Leiste oben oder unten am Bildschirm.</p>`,
  },
  {
    id: 'leadsheets', title: 'Leadsheets',
    html: `
<p>Ein <b>Leadsheet</b> (Blatt) ist Text mit Akkorden. Die App liest das Format <b>ChordPro</b> – das, was z. B. OnSong exportiert –, ist dabei aber tolerant: Auch Akkordzeilen über dem Text, Abschnitte als normaler Text („Verse 1“, „(Chorus)“, „Ref.:“) und Taktstriche werden erkannt.</p>
<h3>Importieren</h3>
<ol>
  <li>Songliste → „${I.more}“ → <b>„${I.import} Leadsheets importieren“</b>.</li>
  <li>Datei wählen (.chopro, .cho, .txt) oder Text einfügen. Eine Datei darf viele Songs enthalten.</li>
  <li><b>„Analysieren“</b>: Für jeden Song siehst du Titel, Tonart (oder einen Vorschlag), Abschnitte, Hinweise und ggf. „Bitte prüfen“.</li>
  <li>Bei <b>„Zuordnen zu“</b> wählt die App einen vorhandenen Song mit ähnlichem Titel oder „${I.plus} Als neuen Song anlegen“. Leere Einträge einer Setliste (Pause, Zugabe) sind abgewählt.</li>
  <li><b>„${I.import} Importieren“</b>. Bei vorhandenen Songs kommt das Blatt als <b>neue Fassung</b> dazu – nichts wird überschrieben.</li>
</ol>
<p>Tipp für iPad: Wenn sich eine Datei nicht auswählen lässt, liegt sie meist noch in einer anderen App. Erst in „Dateien“ sichern, dann auswählen.</p>
<h3>Aus Tabs &amp; Chords (über die Zwischenablage)</h3>
<p>Der schnellste Weg für ein neues Stück aus der App <b>Tabs &amp; Chords</b> (Ultimate Guitar):</p>
<ol>
  <li>In Tabs &amp; Chords beim Stück <b>Teilen</b> antippen → <b>„Open with…“</b> → <b>„Copy“</b> (bzw. „Kopieren“). Damit liegt der Songtext mit Akkorden in der Zwischenablage.</li>
  <li>In SoulTape Stage <b>„${I.clip} Aus Zwischenablage“</b> antippen – in der Songliste hinter „${I.more}“ für einen <b>neuen Song</b>, im Song hinter „${I.more}“ oder unter „Song bearbeiten“ für ein weiteres Blatt zu <b>diesem Song</b>. Das iPad fragt kurz mit einer Blase <b>„Einsetzen“</b> – antippen.</li>
  <li>Die App zeigt eine <b>Vorschau</b>: Abschnitte, Akkorde, die geschätzte Tonart. Bei einem neuen Song trägst du <b>Titel und Interpret</b> ein – Tabs &amp; Chords liefert sie nicht mit. Gibt es schon einen Song mit ähnlichem Titel, bietet die App an, das Blatt dort anzuhängen.</li>
  <li><b>„${I.save} Als Fassung speichern“</b>. Das Blatt wird die aktive Fassung; vorhandene Blätter bleiben erhalten. Ist beim Song noch keine Tonart eingetragen, übernimmt die App die geschätzte.</li>
</ol>
<p>„Copy to clipboard“ direkt in Tabs &amp; Chords kopiert <b>nur einen Link</b> – daraus kann die App das Blatt nicht holen und sagt das auch. Darf die App die Zwischenablage nicht lesen, fügst du den Text unten auf der Seite von Hand ein (gedrückt halten → Einsetzen). Das klappt auch mit Text aus anderen Apps oder Webseiten.</p>
<h3>Fassungen</h3>
<p>Das importierte <b>Original bleibt immer erhalten</b>. Jede Änderung wird als neue Fassung gespeichert. Unter „${I.edit} Bearbeiten“ → <b>Leadsheet-Versionen</b> (oder schneller im Song hinter „${I.more}“) wählst du, welche Fassung aktiv ist, legst mit „${I.edit} Als neue Version bearbeiten“ eine Kopie zum Ändern an oder exportierst sie mit „${I.doc} Als ChordPro exportieren“. „${I.clip} Aus Zwischenablage“ bzw. „${I.import} Leadsheet einfügen“ nehmen ein Blatt aus der Zwischenablage auf.</p>
<h3>Im Blatt ändern</h3>
<p>Für Korrekturen direkt in der Probe: Im Song <b>„${I.edit} Im Blatt ändern“</b> antippen. Oben in der Leiste wählst du zwischen <b>„Blatt“</b> und <b>„Text“</b>; das Gerät merkt sich deine letzte Wahl. Die erste Änderung legt eine Kopie <b>„Arbeitsfassung“</b> an, das Original bleibt unberührt.</p>
<p><b>Ansicht „Blatt“</b> – Akkorde direkt im Song antippen, ohne Tastatur. Die Knöpfe stehen unten am Bildschirm, und jede Änderung ist sofort gespeichert:</p>
<ul>
  <li><b>Tauschen:</b> Akkord antippen (er wird gelb), dann den neuen Akkord-Knopf.</li>
  <li><b>Verschieben:</b> Akkord antippen, dann das Wort, über dem er stehen soll – auch in einer anderen Zeile. ${I.left} ${I.right} schiebt ihn danach Buchstabe für Buchstabe weiter; in einer Zeile nur aus Akkorden tauscht er den Platz mit dem Nachbarn.</li>
  <li><b>Neu setzen:</b> Wort antippen, dann einen Akkord-Knopf. Ein Tipp rechts neben die Zeile setzt den Akkord ans Ende.</li>
  <li><b>Löschen:</b> Akkord antippen, dann ${I.trash}. Ein zweiter Tipp auf einen gelben Akkord hebt die Wahl auf.</li>
  <li><b>„${I.edit} Als Text“</b> öffnet die gewählte Zeile im Textfeld: für einen Akkord, den es unten nicht als Knopf gibt, für Textfehler und Soundwechsel. Überschriften, Hinweise und Wechsel-Balken öffnen das Feld gleich beim Antippen.</li>
</ul>
<p><b>Ansicht „Text“</b> – die Zeile antippen, die du ändern willst. Es öffnet sich ein Feld mit dieser Zeile und den Zeilen drumherum – immer oben, direkt unter der Leiste mit Tonart und Schriftgröße. So bleibt darunter Platz für die Tastatur (am iPad am besten hochkant).</p>
<ul>
  <li><b>Akkord-Knöpfe</b> fügen Akkorde an der Cursor-Stelle ein (die Akkorde des Blatts und die passenden der Tonart). Steht der Cursor in einem Akkord oder direkt davor oder dahinter, wird er ersetzt.</li>
  <li><b>Akkord austauschen:</b> Oben im Feld stehen unter „Akkorde:“ die Akkorde der Zeile mit dem Cursor als Knöpfe. Den alten Akkord antippen (er wird gelb), dann den neuen Akkord-Knopf – fertig. Der neue Akkord bleibt gelb gewählt: Ein weiterer Knopf tauscht ihn gleich noch einmal aus. ${I.trash} löscht den gewählten Akkord, ein zweiter Tipp auf ihn hebt die Wahl auf. Daneben steht immer, was der nächste Knopf tut („Knopf ersetzt „F““ oder „Knopf fügt ein“).</li>
  <li><b>${I.undo} Rückgängig</b> steht oben in der Leiste (auf iPad hochkant und Handy nur das Zeichen). Ist ein Feld offen, nimmt der erste Tipp zurück, was du dort noch nicht gespeichert hast. Jeder weitere Tipp nimmt eine gespeicherte Änderung an der Arbeitsfassung zurück, bis zu 20. Mit „Fertig“, auf der Bühne oder bei einem anderen Song ist der Verlauf weg. Einen gespeicherten Ablauf nimmt der Knopf nicht zurück.</li>
  <li><b>Rote Abschnitts-Knöpfe</b> (Intro, Verse, Chorus …) setzen eine Überschrift.</li>
  <li><b>Steuerkreuz</b> ${I.left} ${I.right} bewegt den Cursor, ${I.up} ${I.down} wechselt die Zeile – am Rand des Felds wandert das Feld mit.</li>
  <li>Bei Keyboard-Rolle: <b>Soundwechsel setzen</b> – ein Magenta-Balken an dieser Stelle, z. B. „M 24 Strings“ (Programmwechsel) oder „Synth an“ (Handgriff).</li>
  <li>Tippst du auf eine <b>Abschnitts-Überschrift</b>, trägst du dort den <b>Ablauf</b> ein (wer singt, Solo, Effekt) – das gilt für die ganze Band. Dazu oben im Feld „Ablauf: …“ antippen; eingeklappt zeigt die Zeile, was schon eingetragen ist.</li>
  <li>„${I.save} Speichern“ übernimmt die Änderung im Feld.</li>
  <li>„${I.check} Fertig“ beendet den Ändern-Modus.</li>
</ul>
<h3>Zeilen ordnen</h3>
<p><b>„${I.order} Zeilen ordnen“</b> (im Song hinter „${I.more}“) bringt unübersichtliche Blätter in Form: wiederholte Akkordfolgen in eigene Zeilen, lange Textzeilen geteilt, Leerzeile vor jedem Abschnitt. Du siehst vorher und nachher nebeneinander (geänderte Zeilen markiert) und speicherst als neue Fassung.</p>
<h3>Eigene Akkord-Kürzel</h3>
<ul>
  <li><b>Zahl nach dem Akkord = Umkehrung:</b> „C-2“ oder „C 2“ = 2. Umkehrung, angezeigt als <b>C/G</b>; „D1“ = 1. Umkehrung = <b>D/F#</b>; „G0“ = Grundstellung.</li>
  <li><b>Ausnahme:</b> „D2“ oder „A2“ ohne Strich = Akkord mit hinzugefügter None (add2), keine Umkehrung.</li>
  <li>Andere unbekannte Kürzel bleiben blau („bitte prüfen“).</li>
</ul>
<h3>PDF und Drucken</h3>
<ul>
  <li><b>Ein Song:</b> im Song hinter „${I.more}“ → „${I.doc} Als PDF / drucken“. <b>Eine ganze Setliste</b> als Mappe: in der Setliste hinter „${I.more}“ → „${I.doc} Blätter als PDF / drucken“, mit einer Übersicht vorn und den Blättern in Spielreihenfolge.</li>
  <li>Die Seite zeigt eine Vorschau auf hellem A4-Papier. Gedruckt wird, was du auch in der App siehst: deine aktive Fassung in der eingestellten Tonart, mit Ablauf, „Mein Sound“ und Nord-Platz, je nach deinen Anzeige-Schaltern.</li>
  <li><b>Schrift:</b> „Automatisch“ bringt einen Song möglichst auf eine Seite, bei Bedarf in zwei Spalten. „Groß“ ist gut lesbar auf dem Notenständer, braucht aber mehr Seiten. <b>Akkorde</b> lassen sich für reine Textblätter abschalten.</li>
  <li><b>„${I.doc} Als PDF sichern / drucken“</b> öffnet das Druck-Menü. Auf iPad und iPhone dort oben auf das Teilen-Symbol tippen, dann „In Dateien sichern“ oder verschicken. Android und PC: als Drucker „Als PDF speichern“ wählen.</li>
  <li>Songs ohne Blatt fehlen in der Mappe; welche das sind, steht über der Vorschau.</li>
</ul>`,
  },
  {
    id: 'bearbeiten', title: 'Song bearbeiten',
    html: `
<p>Im Song rechts <b>„Song bearbeiten ${I.right}“</b> (nur Vorbereitung). Alles wird gleich gespeichert; „${I.check} Fertig“ führt zurück. Oben stehen die Eckdaten, alles Weitere steckt in <b>Gruppen zum Aufklappen</b>. Rechts in jeder Zeile siehst du, was schon eingetragen ist.</p>
<h3>Eckdaten</h3>
<p>Titel, Interpret, Tonart (z. B. Am, F#, H), <b>Songnummer</b> (zum Zurufen), Dauer (mm:ss), Tempo (BPM = Schläge pro Minute), Taktart, Stimmung, Lead-Gesang und Chor / zweite Stimme. In der Gruppe <b>„Schlagworte, Notizen, Hörbeispiel“</b> steht auch der Wing-Snapshot (mit Wing-Anzeige oben bei den Eckdaten). Für den Link eines Hörbeispiels in der Musik-App: Teilen → „Link kopieren“, dann hier einfügen.</p>
<p>Diese gemeinsamen Angaben gehen im <b>Band-Paket</b> an alle. Stimmung (1 Ballade · 2 ruhig · 3 mittel · 4 flott · 5 Vollgas) und Lead-Gesang nutzt die Setliste für Hinweise und die Stimmungskurve.</p>
<h3>Nord-Programm</h3>
<p>Programmname, Speicherplatz (z. B. „M 23“), ob es gespeichert und die Lautstärke abgeglichen ist. Steht der Platz schon bei einem anderen Song, erscheint darunter ein Hinweis. Er verbietet nichts: Zwei Songs dürfen sich einen Sound teilen.</p>
<h3>Ablauf</h3>
<p>Eine Tabelle: welcher Abschnitt, wer singt, Solo, Effekte. In der Song-Ansicht erscheint das als kleine Schilder an den passenden Abschnitten – in jedem Blatt, auch wenn die Abschnitte dort etwas anders heißen („Strophe 2“ passt zu „Verse 2“). „Abschnitte aus dem Blatt übernehmen“ füllt die Tabelle vor.</p>
<h3>Besetzung</h3>
<p>Nur eintragen, was bei diesem Song <b>anders</b> ist als die Stamm-Besetzung (Einstellungen): Mit <b>„Wer spielt mit?“</b> schaltest du Musiker für diesen Song ab; darunter trägst du Wechsel ein, z. B. „Keyboard“ oder „Akustik, Drop D“. Die Setliste zeigt dann, wo zwischen zwei Songs umgebaut wird.</p>
<h3>Weiteres</h3>
<ul>
  <li><b>Mein Sound</b> (Gitarre, Bass) und <b>Sounds und Anleitung</b> (Nord) – siehe Kapitel „Für jede Rolle“.</li>
  <li><b>Leadsheet-Versionen</b> – siehe „Leadsheets“.</li>
  <li><b>„${I.trash} Song löschen“</b> fragt vorher nach.</li>
</ul>`,
  },
  {
    id: 'setlisten', title: 'Setlisten',
    html: `
<p>„Setlisten“ oben in der Leiste. Es gibt <b>Auftritte</b> („${I.plus} Auftritt“) und <b>Proben</b> („${I.plus} Probe“, mit Vorschlag – siehe „Proben-Begleiter“), jeweils mit Name und Datum.</p>
<h3>Lesen und Bearbeiten</h3>
<p>Eine Liste öffnet sich zuerst nur <b>zum Lesen</b>: Antippen öffnet den Song, verschieben oder löschen lässt sich nichts. Mit <b>„${I.edit} Bearbeiten“</b> oben erscheinen Name und Datum, die Griffe und Pfeile, „Hinzufügen“ und die Stände. <b>„${I.check} Fertig“</b> blendet alles wieder aus. Gespeichert wird immer sofort. Eine neue Liste ist gleich im Bearbeiten.</p>
<h3>Songs hinzufügen</h3>
<ul>
  <li><b>„${I.plus} Songs hinzufügen“</b> unter der Liste springt direkt ins Eingabefeld.</li>
  <li>Unter <b>„Hinzufügen“</b> die Songnummer oder einen Teil des Titels tippen und <b>Enter</b> drücken – der Song kommt ans Ende. Bei einer Nummer steht genau dieser Song vorn. Das Feld leert sich, du kannst gleich die nächste Nummer tippen.</li>
  <li><b>„${I.plus} hier einfügen“</b> an einem Block oder einer Pause macht diese Stelle zum Einfügeziel: Neue Songs landen dann am Ende dieses Blocks bzw. direkt vor der Pause. „Stattdessen ans Ende der Liste“ hebt das auf.</li>
  <li><b>„+ Pause“</b> und <b>„+ Block“</b> kommen ans Ende.</li>
  <li><b>„${I.import} Aus Setlisten-Datei übernehmen“</b> (auf der Übersicht der Setlisten hinter „${I.more}“) übernimmt die Reihenfolge aus einer ChordPro-Datei (z. B. einer OnSong-Setliste).</li>
</ul>
<h3>Ordnen</h3>
<p>Nach „${I.edit} Bearbeiten“: am Griff <b>${I.grip}</b> ziehen oder mit <b>${I.up} ${I.down}</b> verschieben, <b>${I.close}</b> entfernt einen Eintrag aus der Liste (der Song bleibt in der Songliste).</p>
<h3>Sets, Pausen und Blöcke</h3>
<ul>
  <li><b>Pausen</b> teilen den Auftritt in Sets. Jedes Set zeigt seine Spieldauer und eine kleine <b>Stimmungskurve</b>.</li>
  <li><b>Blöcke</b> sind Überschriften innerhalb eines Sets, z. B. „Ruhiger Block“, „Party-Block“, „Mitsing-Block“ oder „Lead-Block“ (alle Songs mit einem bestimmten Lead-Gesang). Ein Block reicht bis zum nächsten Block oder zur nächsten Pause.</li>
  <li>Die App prüft Blöcke und zeigt Hinweise, z. B. ein flotter Song im ruhigen Block, ein Gesangswechsel oder ein Umbau innerhalb des Blocks.</li>
</ul>
<h3>Hinweise in der Liste</h3>
<ul>
  <li>Unter jedem Titel: ${I.mic} Lead-Gesang, Abweichungen der Besetzung, Tempo, Dauer.</li>
  <li><b>Umbau-Kasten</b> vor einem Song: wer wechselt das Instrument oder setzt aus. Für Gitarre und Bass: Instrumentwechsel aus „Mein Sound“.</li>
  <li><b>„Bei … Songs fehlen noch Angaben“</b>: „Ergänzen“ öffnet diese Songs gesammelt in einer Tabelle. „Details“ zeigt, wie viele Songs keine Stimmung, kein Tempo … haben und welche das sind. Fehlt nichts, fehlt auch die Zeile.</li>
</ul>
<h3>Setliste spielen</h3>
<p><b>„${I.play} Ab dem ersten Song“</b> (am Handy „Start“) öffnet den ersten Song. Danach führen ${I.left} und ${I.right} oben durch die Liste, Pausen inklusive. Auf dem Handy steht der nächste Song zusätzlich als Knopf über dem Blatt.</p>
<h3>Stände und Kopien</h3>
<ul>
  <li><b>„${I.pin} Stand festhalten“</b> (hinter „${I.more}“ neben dem Namen oder im Bearbeiten ganz unten) speichert die Reihenfolge von jetzt, z. B. am Ende einer Probe. Ohne Namen wird Datum und Uhrzeit verwendet. „${I.eye} Ansehen“ zeigt einen Stand, „${I.undo} Zurückholen“ stellt ihn wieder her.</li>
  <li><b>„${I.copy} Kopie anlegen“</b> macht eine neue Liste mit derselben Reihenfolge – praktisch als Vorlage für den nächsten Auftritt.</li>
  <li><b>„${I.chat} Als Text teilen (WhatsApp)“</b> (ebenfalls hinter „${I.more}“) macht aus der Liste eine Nachricht mit Sets, Songs und Spielzeit. Oben wählst du, was drinsteht, z. B. Tonart, Interpret oder Lead-Gesang, und kannst eine Zeile wie „Treffpunkt 18 Uhr“ davorsetzen. Die Empfänger brauchen die App dafür nicht. „Fett für WhatsApp“ für Mail oder Notizen abschalten, sonst stehen dort Sternchen.</li>
  <li><b>„${I.doc} Blätter als PDF / drucken“</b> macht aus allen Blättern der Liste eine Mappe, z. B. als Papier-Reserve für den Auftritt (Kapitel „Leadsheets“).</li>
  <li><b>„${I.trash} Liste löschen“</b> fragt vorher nach. Die Songs bleiben erhalten.</li>
</ul>`,
  },
  {
    id: 'proben', title: 'Proben-Begleiter',
    html: `
<p>Hier haltet ihr fest, was sitzt, was noch hakt und was in der nächsten Probe dran ist. Alles nur in der <b>Vorbereitung</b>.</p>
<h3>Übe-Stand und Punkte im Song</h3>
<ul>
  <li>Im Song öffnet <b>„${I.todo} Probe“</b> (unter der Notenleiste) den Kasten. Am Handy steht der Knopf dort erst, wenn etwas eingetragen ist. Sonst hinter „${I.more}“ → <b>„${I.todo} Punkt für die Probe“</b> – das springt gleich ins Eingabefeld.</li>
  <li><b>Stand:</b> „neu“, „üben“ oder „sitzt“ – einmal für die <b>Band</b> und einmal <b>nur für dich</b>. Noch einmal antippen leert ihn.</li>
  <li><b>Punkte:</b> kurz aufschreiben, was hakt, z. B. „Schluss unsauber“. „Band“ oder „Nur ich“ wählen, „${I.plus} Eintragen“. Ein Tipp auf den Text ändert ihn.</li>
  <li><b>Kästchen antippen</b> = erledigt. Erledigte Punkte stehen darunter zum Nachlesen; dort lassen sie sich wieder öffnen oder mit ${I.trash} endgültig löschen.</li>
  <li><b>${I.pin}</b> zeigt einen Punkt pro Song auch auf der <b>Bühne</b>, als Zeile über dem Blatt. Alles andere bleibt dort ausgeblendet.</li>
</ul>
<h3>Übe-Stand für viele Songs</h3>
<p>Songliste → „${I.more}“ → <b>„${I.todo} Übe-Stand eintragen“</b>: alle Songs auf einer Seite, ein Tipp pro Song. Oben wählst du alle Songs oder eine Setliste, „nur ohne Stand“ zeigt die Lücken.</p>
<h3>Nächste Probe</h3>
<ol>
  <li>Setlisten → <b>„${I.plus} Probe“</b>.</li>
  <li>Die App schlägt alle Songs vor, die bei der Band auf „neu“ oder „üben“ stehen oder offene Band-Punkte haben. Was nur bei dir offen ist, steht darunter und ist nicht angehakt.</li>
  <li>Häkchen anpassen; oben siehst du Anzahl und Spieldauer. <b>„${I.plus} Probenliste anlegen“</b> macht daraus eine normale Probenliste, die ihr wie jede Setliste umstellen könnt. „Leere Liste“ legt eine ohne Songs an.</li>
</ol>
<p>In der Songliste findest du offene Songs über die Auswahl „Zu proben (Band)“, „Für mich zu üben“ und „Mit offenen Punkten“.</p>
<h3>Mit der Band abgleichen</h3>
<p>Alle dürfen eintragen. Damit alle dasselbe sehen, tauscht ihr eine kleine Datei aus: Setlisten → „${I.plus} Probe“ → <b>„Abgleichen“</b>.</p>
<ol>
  <li>Nach der Probe schickt jeder seinen Stand an eine Person: <b>„${I.share} Teilen …“</b> oder „${I.box} Proben-Stand erstellen“.</li>
  <li>Sie spielt alle Dateien nacheinander ein. Die Vorschau zeigt pro Song, was sich ändert; einzelne Songs lassen sich abwählen.</li>
  <li>Dann teilt sie ihren eigenen Stand, und die anderen spielen ihn ein.</li>
</ol>
<ul>
  <li>Pro Stand und pro Punkt gewinnt der <b>neuere Eintrag</b>. Was bei dir neuer ist, bleibt. Auch gelöschte Punkte verschwinden bei den anderen.</li>
  <li>An Songs, Blättern und Setlisten ändert die Datei nichts. Songs, die dir fehlen, überspringt sie; die bekommst du mit dem Band-Paket.</li>
  <li>Was du <b>„nur ich“</b> eingetragen hast und deine Stecknadeln verlassen dein Gerät nur mit deiner Sicherung.</li>
  <li>Im <b>Band-Paket</b> ist der Proben-Stand ebenfalls dabei. Alle brauchen dafür Version 0.1.90 oder neuer.</li>
</ul>`,
  },
  {
    id: 'pack-technik', title: 'Packliste und Technik',
    html: `
<p>Beide Seiten findest du auf der Setlisten-Übersicht.</p>
<h3>${I.bag} Packliste</h3>
<ul>
  <li>Deine <b>persönliche</b> Liste fürs Einpacken, in Gruppen wie „Keyboard“, „Kabel“, „Sonstiges“.</li>
  <li>„${I.edit} Bearbeiten“: Gruppen und Einträge anlegen (Enter springt zum nächsten Eintrag), umbenennen, mit ${I.up} nach oben schieben, löschen.</li>
  <li>Ein Tipp auf einen Eintrag hakt ihn ab; oben steht „2 von 12 eingepackt“. „${I.reset} Alle Haken zurücksetzen“ macht die Liste fürs nächste Mal frisch.</li>
  <li>Die Packliste reist mit deiner Sicherung, aber nie im Band-Paket.</li>
</ul>
<h3>${I.sliders} Technik</h3>
<ul>
  <li><b>Kanalliste</b> fürs Mischpult: Kanal, Quelle, Wer, Eingang an der Stagebox, Mikro/DI, Stativ, Notiz. „+ Kanal“ legt eine Zeile an, die Kanalnummer zählt mit. Bei „Wer“ schlägt die App die Namen der Stamm-Besetzung vor.</li>
  <li><b>Bühnenplan</b> als 3 × 3-Raster aus Sicht des Publikums (hinten / Mitte / vorne × links / Mitte / rechts): in jedes Feld schreiben, wer oder was dort steht.</li>
  <li>Die Lese-Ansicht zeigt nur Spalten, in denen etwas steht. Kanalliste und Bühnenplan gehören der Band und gehen im <b>Band-Paket</b> mit.</li>
</ul>`,
  },
  {
    id: 'austausch', title: 'Austausch in der Band',
    html: `
<p>Alles läuft über <b>Dateien</b> – es gibt keinen Server. Songliste → <b>„${I.share} Songs teilen“</b>.</p>
<h3>Band-Paket</h3>
<p>„${I.box} Band-Paket erstellen“ packt die ganze Songliste, alle Setlisten, die Stamm-Besetzung, die Technik und den Proben-Stand der Band in eine Datei. Pro Song gehen die gemeinsamen Angaben mit (Titel, Interpret, Tonart, Dauer, Tempo, Taktart, Ablauf, Wing-Snapshot, Stimmung, Lead-Gesang, Chor, Besetzung, Hörbeispiel, Songnummer). <b>Blätter gehen nur mit, wenn du sie anhakst</b> („Blätter dieser Liste anhaken“ hilft dabei). „Mein Sound“ und die Packliste bleiben immer bei dir; Nord-Sounds nur, wenn du sie anhakst.</p>
<h3>Proben-Stand</h3>
<p>Zwischen zwei Proben reicht die kleine Datei nur mit Übe-Stand und Punkten: siehe „Proben-Begleiter“ → „Mit der Band abgleichen“.</p>
<h3>Paket mit einzelnen Songs</h3>
<p>Unter „Paket erstellen“ wählst du Songs und Setlisten aus – z. B. um einem Kollegen dein Blatt zu schicken. Als ChordPro-Datei („${I.doc} Als ChordPro-Datei (für OnSong)“) können es auch Kollegen nutzen, die OnSong verwenden.</p>
<h3>Weitergeben</h3>
<p>Auf iPad und iPhone öffnet <b>„${I.share} Teilen …“</b> gleich das Teilen-Menü: AirDrop, WhatsApp, Mail oder „In Dateien sichern“. Ohne diesen Knopf (z. B. Android, PC) speicherst du die Datei und schickst sie selbst weiter.</p>
<h3>Paket einspielen</h3>
<ol>
  <li>Datei in „Dateien“ sichern (aus WhatsApp: Datei antippen → Teilen → „In Dateien sichern“).</li>
  <li>„${I.share} Songs teilen“ → oben <b>„Paket einspielen“</b> → Datei wählen.</li>
  <li>Die <b>Vorschau</b> zeigt jeden Song: neu, Angaben ergänzt oder geändert. Abweichende Angaben werden standardmäßig übernommen; jeden Wert kannst du einzeln behalten. Stamm-Besetzung, Technik und Proben-Stand lassen sich abwählen.</li>
  <li>„${I.import} Einspielen“. Neue Songs werden angelegt. Mitgeschickte Blätter kommen als <b>zusätzliche Fassung</b> „Von &lt;Name&gt;, &lt;Datum&gt;“ dazu – nie aktiv, nie überschreibend. Gleichnamige Setlisten werden aktualisiert, vorher legt die App einen Stand „Vor Paket von …“ ab.</li>
</ol>
<p>Wurde das Paket mit einer neueren App-Version erstellt, sagt die App das. Dann zuerst aktualisieren: App mit WLAN öffnen, schließen, wieder öffnen.</p>
<h3>Songnummern</h3>
<p>Nummern zum Zurufen („die 17!“) vergibt <b>nur eine Person</b> der Band (Einstellungen → Songnummern). Sie reisen im Band-Paket und werden bei den anderen übernommen, wenn der Song dort noch keine hat.</p>`,
  },
  {
    id: 'sicherung', title: 'Sicherung und Stände',
    html: `
<p>Deine Daten liegen nur auf diesem Gerät. Geht das Gerät verloren oder wird der Browser-Speicher gelöscht, hilft nur eine <b>Sicherung</b>.</p>
<h3>Die Ampel</h3>
<p>Der Punkt neben „Einstellungen“ (nur in der Vorbereitung):</p>
<ul>
  <li><b>Grün</b> – alles gesichert.</li>
  <li><b>Gelb</b> – seit der letzten Sicherung gibt es Änderungen.</li>
  <li><b>Rot</b> – seit 7 Tagen ungesichert oder noch nie gesichert.</li>
</ul>
<h3>Sicherung speichern</h3>
<p>Einstellungen → Sicherung &amp; Übertragung → <b>„${I.save} Sicherung speichern“</b> oder <b>„${I.share} Teilen …“</b>. Die Datei heißt z. B. <code>soultape-backup-2026-12-05-1930-iPad.json</code>; den Zusatz („iPad“) stellst du dort ein. Lege sie am besten in iCloud Drive oder Google Drive ab – nicht nur auf dem Gerät selbst. Wohin Safari speichert, stellst du in den iPad-Einstellungen ein: Safari → Downloads.</p>
<h3>Sicherung einspielen</h3>
<p><b>„${I.import} Sicherung einspielen“</b> ersetzt Songs und Setlisten dieses Geräts durch die aus der Datei – so bringst du z. B. den Stand vom PC aufs iPad. Gerätebezogene Einstellungen (Schriftgröße, Ansicht, Farben …) bleiben. Ist es die Sicherung einer anderen Person, behältst du dein Profil, „Mein Sound“, deinen eigenen Übe-Stand mit privaten Punkten und deine Packliste.</p>
<p>Vorher legt die App den bisherigen Stand beiseite. <b>„${I.undo} Diesen Stand zurückholen“</b> macht das Einspielen rückgängig.</p>
<h3>Automatische Stände</h3>
<p>Zusätzlich legt die App selbst Stände ab: einen pro Tag, an dem sich etwas geändert hat (die letzten 14 solcher Tage), und einen direkt vor dem Einspielen eines Pakets oder einer Sicherung. Unter Einstellungen → <b>Automatische Stände</b> holst du einen früheren Stand mit „${I.undo} Zurückholen“ zurück; der jetzige wird vorher selbst abgelegt. Auf der Bühne legt die App keine Stände an.</p>
<p><b>Wichtig:</b> Auch diese Stände liegen nur auf diesem Gerät. Sie ersetzen die Sicherungsdatei nicht.</p>`,
  },
  {
    id: 'buehne', title: 'Auf der Bühne und im Proberaum',
    html: `
<ul>
  <li>Vor dem Auftritt auf <b>„Bühne“</b> umschalten (rechte Seite des Schalters oben rechts). Im Song stehen oben dann nur ${I.left} Titel ${I.right} und der Schalter.</li>
  <li>Setliste öffnen → „${I.play} Ab dem ersten Song“. Mit ${I.right} oben geht es weiter, auch über Pausen.</li>
  <li>Ruft jemand eine <b>Nummer</b> („die 17!“): oben auf die Nummer neben dem Titel tippen, 17 eingeben, Song antippen.</li>
  <li>Am Gerät <b>„Nicht stören“</b> einschalten, damit keine Nachrichten aufpoppen. Die App selbst zeigt auf der Bühne keine Hinweise.</li>
  <li>Der Bildschirm bleibt an, solange ein Song offen ist.</li>
  <li>In der Sonne hilft der <b>Hell-Modus</b> (Einstellungen → Darstellung → Farben). „Wie das Gerät“ folgt dem Dunkelmodus des iPad – so schaltest du auch auf der Bühne über das Kontrollzentrum um.</li>
  <li>Auf dem iPad quer zeigt die App ein Blatt in <b>zwei Spalten</b>, wenn es so ganz auf den Bildschirm passt (Einstellungen → Darstellung → Zwei Spalten).</li>
  <li>Im Proberaum bleibst du am besten in der <b>Vorbereitung</b>: Dann kannst du Fehler gleich mit „${I.edit} Im Blatt ändern“ korrigieren und Setlisten umstellen.</li>
</ul>
<h3>Handy-Ansicht</h3>
<p>Auf dem Handy (z. B. in der Halterung am Mikrofonständer) stellt sich die App automatisch auf eine schmale Ansicht um: weniger Knöpfe, der nächste Song als großer Knopf über dem Blatt. Schriftgröße und Scroll-Tempo stecken hinter ${I.sliders}. Unter Einstellungen → Darstellung → Ansicht kannst du „Handy“ oder „Tablet“ fest einstellen.</p>`,
  },
  {
    id: 'rollen', title: 'Für jede Rolle',
    html: `
<h3>Keyboard</h3>
<ul>
  <li>Oben im Song steht der <b>Nord-Sound</b> mit Programmname und Speicherplatz (z. B. „M 23“), ob er schon auf dem Nord gespeichert ist und ob die Lautstärke abgeglichen ist.</li>
  <li><b>„Anleitung am Nord“</b> zeigt Schritt für Schritt, welche Regler du stellst. Die <b>Landkarte</b> des Bedienfelds (Orgel, Piano, Synth, Effekte, Programm) lässt den gemeinten Regler aufleuchten, mit Zugriegel-Stellung (Drawbars – die Schieberegler der Orgel) oder Display-Wert.</li>
  <li><b>„${I.book} Was ist das für ein Klang?“</b> öffnet das <b>Lexikon</b> mit Erklärungen zu Klängen wie Rhodes (E-Piano mit Glockenklang), Wurlitzer (bissigeres E-Piano), Clavinet, Orgel mit Leslie (rotierender Lautsprecher).</li>
  <li>Mehrere <b>Sound-Teile</b> pro Song (z. B. Strophe und Refrain) legst du unter Bearbeiten → Sounds und Anleitung an.</li>
  <li><b>Soundwechsel</b> im Blatt (Magenta-Balken) setzt du mit „${I.edit} Im Blatt ändern“.</li>
  <li>Einstellungen → <b>Mein Nord – Lautstärke</b>: feste Master-Stellung und Referenz-Sound, gegen den du jeden Song abgleichst.</li>
</ul>
<h3>Gesang</h3>
<ul>
  <li>Akkorde sind ausgeblendet; du siehst Text, Abschnitte und Hinweise. Mit einer zweiten Rolle (z. B. Keyboard) bleiben die Akkorde an – ausschalten unter Einstellungen → Anzeigen.</li>
  <li>Schilder mit <b>${I.mic}</b> an den Abschnitten zeigen, wer singt. Den Startton spielt <b>${I.note}</b>.</li>
  <li>Auf dem Handy: Handy-Ansicht, nächster Song als Knopf über dem Blatt.</li>
</ul>
<h3>Gitarre und Bass</h3>
<ul>
  <li>Einstellungen → <b>Mein Sound</b>: Name deines Effektgeräts oder Amps, deine Instrumente (Name, Kürzel, Farbe, Pickup-Stellungen) und deine Effekte.</li>
  <li>Im Song unter Bearbeiten → Mein Sound: <b>Standard</b> (Instrument, Pickup, Preset, Scene, Effekte, Notiz) und <b>Parts mit Abweichung</b> – die Parts sind die Abschnitte deines Blatts.</li>
  <li>Im Song siehst du oben eine Box mit dem Standard; im Blatt zeigen Schilder nur, wo sich etwas ändert – auch den Rückweg zum Standard.</li>
  <li><b>Kapodaster</b> (Kapo 1–11) trägst du dort auch ein. Das Blatt zeigt dann die Griffe, die Tonart-Anzeige bleibt klingend.</li>
  <li>In der Setliste: Instrumentwechsel zwischen zwei Songs.</li>
</ul>
<h3>Schlagzeug</h3>
<ul>
  <li>Das <b>Metronom</b> ist an: Hat ein Song ein Tempo, pendelt oben ein Ball im Takt. Tippen auf die Leiste setzt die Eins.</li>
  <li>Akkorde sind ausgeblendet. Tempo und Taktart trägst du unter Bearbeiten oder in „${I.table} Schnell eintragen“ ein.</li>
</ul>
<h3>Mischpult</h3>
<ul>
  <li>Oben im Song steht der <b>Wing-Snapshot</b> und daneben „Danach“ – der des nächsten Songs.</li>
  <li>Schilder an den Abschnitten (<b>Ablauf</b>) zeigen, wer singt, wo Solos sind und welche Effekte gebraucht werden.</li>
  <li>Setlisten → <b>„${I.sliders} Technik“</b>: Kanalliste und Bühnenplan.</li>
</ul>`,
  },
  {
    id: 'einstellungen', title: 'Einstellungen im Überblick',
    html: `
<p>Jede Zeile ist eine Gruppe zum <b>Aufklappen</b>. Rechts steht kurz, was eingestellt ist. Ist die Sicherung fällig, ist ihre Gruppe schon offen.</p>
<ul>
  <li><b>Mein Profil</b> – Name, Rollen, Anzeigen; Kurzeinweisung, Bedienungsanleitung, Fehler oder Wunsch melden.</li>
  <li><b>Sicherung &amp; Übertragung</b> – speichern, teilen, einspielen, Zusatz im Dateinamen, alle Leadsheets als ChordPro.</li>
  <li><b>Automatische Stände</b> – frühere Stände zurückholen.</li>
  <li><b>Mein Sound</b> – nur bei Gitarre/Bass: Instrumente und Effekte.</li>
  <li><b>Stamm-Besetzung der Band</b> – wer spielt normalerweise was (Namen oder Rollen wie „Gitarre 1“). Geht im Band-Paket mit.</li>
  <li><b>Darstellung</b> – Farben (Dunkel, Hell, Wie das Gerät), Akkord-Schreibweise (Deutsch H/B oder Englisch B/Bb), Kreuz oder b (automatisch nach Tonart oder für jede schwarze Taste fest, z. B. Fis statt Ges – gilt überall im Blatt und beim Transponieren, die Blätter selbst bleiben unverändert), Ansicht (Automatisch, Handy, Tablet), Zwei Spalten, Blättern beim Tippen, Schriftgröße.</li>
  <li><b>Metronom</b> – Anzeige, Eins hervorheben, Klick, Position der Leiste.</li>
  <li><b>Songnummern</b> – nur eine Person der Band vergibt sie.</li>
  <li><b>Mein Nord – Lautstärke</b> – nur Keyboard.</li>
  <li><b>Startdaten</b> – nur Keyboard: Start-Songs und Soundvorschläge ergänzen oder zurücksetzen.</li>
  <li><b>Als App installieren</b> – Anleitung für iPad, iPhone und Android.</li>
</ul>
<p>Einstellungen wie Schriftgröße, Farben und Ansicht gelten nur für <b>dieses Gerät</b>. Sie bleiben auch beim Einspielen einer Sicherung erhalten.</p>`,
  },
  {
    id: 'fragen', title: 'Häufige Fragen',
    html: `
<dl class="faq">
  <dt>Die neue Version kommt nicht an.</dt>
  <dd>App mit WLAN öffnen, ein paar Sekunden warten, ganz schließen (auf dem iPad nach oben wegwischen) und wieder öffnen. Die Version steht ganz unten in den Einstellungen.</dd>
  <dt>Meine Songs sind weg.</dt>
  <dd>Nichts weiter ändern. Prüfe, ob du in der installierten App oder im Browser bist – die haben getrennte Daten. Sonst: Einstellungen → Automatische Stände oder deine letzte Sicherungsdatei einspielen.</dd>
  <dt>Auf dem Handy sehe ich andere Songs als auf dem iPad.</dt>
  <dd>Jedes Gerät hat seine eigenen Daten. Übertragen geht mit einer Sicherung (eigene Daten, z. B. PC → iPad) oder einem Band-Paket (gemeinsame Songliste).</dd>
  <dt>Ich kann eine Datei nicht auswählen.</dt>
  <dd>Datei erst in „Dateien“ sichern (z. B. aus WhatsApp: Teilen → „In Dateien sichern“), dann in der App auswählen.</dd>
  <dt>Ein Akkord ist blau.</dt>
  <dd>Die App kann ihn nicht sicher lesen. Mit „${I.edit} Im Blatt ändern“ korrigieren.</dd>
  <dt>Das Metronom erscheint nicht.</dt>
  <dd>Beim Song fehlt das Tempo („${I.metro} Tempo fehlt“), oder die Anzeige ist aus (Einstellungen → Anzeigen → Metronom).</dd>
  <dt>Ich höre den Metronom-Klick oder den Startton nicht.</dt>
  <dd>Stummschalter am Gerät und Lautstärke prüfen. Auf dem iPad spielt die App erst nach einem Tippen Töne ab.</dd>
  <dt>Etwas klappt nicht oder fehlt mir.</dt>
  <dd>Einstellungen → Mein Profil → „${I.chat} Fehler oder Wunsch melden“ (siehe unten).</dd>
</dl>`,
  },
  {
    id: 'melden', title: 'Fehler oder Wunsch melden',
    html: `
<p>Einstellungen → Mein Profil → <b>„${I.chat} Fehler oder Wunsch melden“</b> – oder unten auf jeder Seite der Kurzeinweisung.</p>
<ol>
  <li>Wähle ${I.alert} Fehler, ${I.bulb} Wunsch oder ${I.help} Frage und beschreibe kurz, worum es geht. Bei Fehlern hilft: Was hast du gemacht? Was ist passiert? Was hättest du erwartet?</li>
  <li>Die App hängt technische Angaben an (Name, Rolle, App-Version, zuletzt offene Seite, Gerät, Zahl der Songs und Setlisten). Du siehst sie vorher und kannst sie abwählen.</li>
  <li><b>„${I.share} Teilen …“</b> schickt die Meldung über WhatsApp, Mail oder Nachrichten an den, der die App für eure Band betreut. Alternativ „${I.mail} Per Mail“ oder „${I.copy} Text kopieren“.</li>
</ol>
<p>Songs, Blätter und Sicherungen gehen dabei nie mit. Ein Bildschirmfoto kannst du einfach hinterherschicken.</p>`,
  },
  {
    id: 'begriffe', title: 'Begriffe',
    html: `
<dl class="faq">
  <dt>Leadsheet / Blatt</dt><dd>Text mit Akkorden eines Songs. Jeder Musiker hat sein eigenes.</dd>
  <dt>Fassung</dt><dd>Eine Version eines Blatts. Das Original bleibt immer erhalten; eine Fassung ist die aktive.</dd>
  <dt>ChordPro</dt><dd>Verbreitetes Textformat für Leadsheets, Akkorde in eckigen Klammern: <code>[Am]Ein [F]ausgedachter Satz</code>. OnSong und viele andere Apps können es lesen und schreiben.</dd>
  <dt>Transponieren</dt><dd>Einen Song in eine andere Tonart verschieben, hier in Halbtönen.</dd>
  <dt>Kapodaster (Kapo)</dt><dd>Klemme am Gitarrenhals; man greift tiefer, als es klingt.</dd>
  <dt>BPM</dt><dd>Beats per Minute – Schläge pro Minute, also das Tempo.</dd>
  <dt>Band-Paket</dt><dd>Datei mit der gemeinsamen Songliste, allen Setlisten, Stamm-Besetzung, Technik und Proben-Stand.</dd>
  <dt>Proben-Stand</dt><dd>Kleine Datei nur mit Übe-Stand und Punkten der Band.</dd>
  <dt>Sicherung</dt><dd>Datei mit allen deinen Daten dieses Geräts – der Schutz gegen Datenverlust.</dd>
  <dt>Stand</dt><dd>Abgelegter Zustand: bei Setlisten von Hand („Stand festhalten“), für alles automatisch (Automatische Stände).</dd>
  <dt>Ablauf</dt><dd>Wer wo singt, wo Solos sind, welche Effekte gebraucht werden – gehört zum Song und gilt für die ganze Band.</dd>
  <dt>Stamm-Besetzung</dt><dd>Wer normalerweise was spielt. Beim Song stehen nur Abweichungen.</dd>
  <dt>Wing-Snapshot</dt><dd>Gespeicherte Einstellung des Mischpults (Behringer Wing) für einen Song.</dd>
  <dt>Soundwechsel</dt><dd>Stelle im Blatt, an der am Keyboard ein anderes Programm oder ein Handgriff kommt (Magenta-Balken).</dd>
</dl>`,
  },
];
