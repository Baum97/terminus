# Terminus

**Zettel knipsen. Termin steht.** Damit deine Daten deine bleiben.

Du fotografierst einen Elternbrief, ein Plakat, eine Einladung oder einen Chat-Screenshot, oder teilst ihn direkt aus WhatsApp an Terminus. Die App findet Datum, Uhrzeit, Ort, Mitbringliste und Kosten und trägt die Termine in deinen Kalender ein. Mit einem Tipp schickst du sie an andere (Oma, Partner, Tagesmutter). Wer den Link öffnet, übernimmt den Termin in den eigenen Kalender, auch ohne Terminus.

- **Android-App** als Hauptprodukt, **Web-Version** für iPhone und PC
- **Open Source** (EUPL-1.2, die Open-Source-Lizenz der EU)
- **Kostenlos**, ohne Konto, ohne Werbung, ohne Tracker
- **Unabhängig von US-Konzernen**: KI über Mistral (Paris) oder ein eigenes Modell. Es gibt auch einen Modus ganz ohne KI, in dem nichts das Gerät verlässt. Keine Google-Dienste, keine Google Fonts, keine CDNs.

## Funktionen

| Bereich | Android-App | Web-Version |
|---|---|---|
| Eingabe | Kamera, Galerie, **Teilen-Menü** (Bilder, Text, **PDFs, E-Mails, .ics**), **Spracheingabe** | Kamera, Bild, PDF, E-Mail (.eml), Text, Strg+V, Drag & Drop |
| Dokumente | **PDFs** (Elternbrief, Rechnung, Konzertkarte) werden auf dem Gerät gelesen, eingescannte PDFs per Texterkennung. **E-Mails**: Betreff und Text, Kalender-Anhänge direkt. **Bahntickets**: Zug, Gleis, Wagen/Platz, Umstiege, Hin- und Rückfahrt | gleich |
| Erkennung | viele Termine pro Dokument, mehrtägige Termine, Kalenderwoche, Prüfung von Wochentag und Datum | gleich |
| Kalender | einzelner Termin: Kalender-App öffnet sich ausgefüllt. Mehrere: **direkt eingetragen**, Kalender wählbar | `.ics`-Datei oder Google-Kalender-Link |
| Teilen | Android-Teilen-Menü, WhatsApp, E-Mail, gespeicherte Personen | WhatsApp, E-Mail, Teilen-Menü des Browsers |
| Einladen | Personen aus dem Adressbuch des Handys oder per .vcf-Import wählen, **Einladungs-Mail mit Kalendereinladung** über das eigene Mailprogramm | Personen per .vcf-Import, Kontaktauswahl (Chrome/Android) oder Adresse, Einladungs-Mail mit Link |
| Termin-Link | zeigt auf die Web-Version, der Termin steckt im `#`-Teil der Adresse und erreicht nie einen Server | gleich |

## Komfort im Alltag

| Funktion | Was passiert |
|---|---|
| **Fristen** | „Anmeldung bis 2.11.“ oder „12 € überweisen bis 6.11.“ werden eigene Einträge (ganztägig) mit Erinnerung am Vortag um 9 Uhr |
| **Vorabend-Erinnerung** | Steht eine Mitbringliste oder ein Betrag dabei, erinnert der Kalender am Vorabend um 19 Uhr: „Morgen: Laternenfest. Mitbringen: Laterne, Teelicht“ |
| **Serientermine** | „dienstags 16 Uhr“, „alle zwei Wochen“, „bis 23.03.“ oder „bis zu den Osterferien“ werden ein einziger wiederkehrender Termin |
| **Feiertage und Ferien** | Hinweis auf der Karte, wenn ein Termin auf einen Feiertag oder in die Schulferien des eingestellten Bundeslands fällt |
| **Doppelt und Überschneidung** | Abgleich mit dem Handykalender und den gemerkten Terminen: „Überschneidung: Zahnarzt 8:00–9:00“, „Steht schon in deinem Kalender“ |
| **Weg zum Ort** | Ort antippen öffnet die eigene Karten-App (OsmAnd, Organic Maps, Google Maps …), im Browser OpenStreetMap |
| **Schnellstart** | App-Icon lange drücken: „Zettel knipsen“ oder „Screenshot wählen“ |
| **Sprache** | Mit KI kommen Titel und Hinweise auf Deutsch, Englisch, Türkisch, Arabisch, Ukrainisch, Russisch, Polnisch, Rumänisch oder Persisch |
| **QR-Code** | Im Teilen-Dialog: Code mit Titel und Datum zum Ausdrucken. Wer ihn scannt, übernimmt den Termin |
| **Losfahren-Erinnerung** | „Wann losfahren?“ auf der Karte: Fahrzeit von der Startadresse (Auto, Rad, zu Fuß über die Routenplaner des FOSSGIS e.V.; Bus und Bahn über Transitous). Die Erinnerung „Losfahren“ kommt mit in den Kalender |
| **Ablauf-Wächter** | Ausweis, Pass, TÜV, Verträge, Garantie: Erinnerung rechtzeitig vorher, bei Verträgen vor dem letzten Kündigungstag. Datum auf Wunsch vom Foto gelesen (bleibt auf dem Handy) |
| **Spracheingabe** | Mikrofon neben der Schnelleingabe: „Donnerstag 15 Uhr Zahnarzt“. Nutzt die Spracherkennung des Handys, auch Open-Source-Erkenner wie FUTO Voice Input oder Kõnele |

## Gruppen: Terminfindung, Zusagen, Listen

| Funktion | Was passiert |
|---|---|
| **Wann können alle?** | Familie → „Termin abstimmen“: Vorschläge eintragen, Link in die Gruppe. Alle kreuzen an (passt / wenn nötig / geht nicht) und schicken ihre Antwort als Link zurück. Terminus zeigt den besten Termin; ein Tipp, und er steht im Kalender und kann an alle verschickt werden |
| **Zusagen** | Wer einen Termin-Link öffnet, kann „Ich komme / Vielleicht / Ich kann nicht“ zurückschicken. In der Termin-Ansicht steht dann „3 kommen, 1 vielleicht (Ben, Mia, …)“ |
| **Listen** | Aufgaben → Einkauf, Packliste, To-dos. Mit Tasks.org oder OpenTasks auf dem Handy über DAVx⁵ mit dem Anbieter abgeglichen, also mit der Familie geteilt. Ohne: lokal in Terminus, als Nachricht verschickbar |
| **Unterpunkte** | Eine Aufgabe kann eine Abhakliste haben, z. B. „Einkauf: Milch, Eier, Brot“. Tippen auf den Text klappt sie auf; sind alle Punkte abgehakt, ist die Aufgabe erledigt. Ein fotografierter Einkaufszettel wird eine Aufgabe mit Punkten (oder auf Wunsch einzelne Aufgaben). Bei Tasks.org/OpenTasks stehen die Punkte als Checkliste („- [ ] Milch“) in der Beschreibung, so zeigen auch Tasks.org und Nextcloud Tasks sie an |
| **Zu erledigen auf dem Start** | Fällige und überfällige Aufgaben aus allen Listen (auch Tasks.org) stehen auf der Startseite, sortiert nach überfällig, heute, morgen. Abhaken mit Rückgängig, Tippen öffnet die Aufgabe in ihrer Liste |
| **Datum und Wiederholung** | In der Liste einfach mittippen: „Formular abgeben bis Freitag“, „Arzt anrufen morgen“, „Müll rausbringen jeden Montag“, „Miete monatlich“. Aufgeklappt: Heute, Morgen, anderes Datum, Wiederholen (täglich bis jährlich). Eine wiederkehrende Aufgabe rückt beim Abhaken auf den nächsten Termin, ihre Unterpunkte sind wieder offen (Wocheneinkauf, Packliste). Bei Tasks.org als normale Wiederholungsregel gespeichert. Der Morgen-Überblick nennt fällige Aufgaben mit |
| **Updates** | Einstellungen → „Über Terminus“ zeigt die Version. „Nach neuer Version suchen“ und dann „Jetzt aktualisieren“: Terminus lädt die neue Version aus den GitHub-Releases, prüft sie (gleiche App, gleicher Schlüssel, neuer) und installiert sie selbst, ab Android 12 ohne weitere Nachfrage. Beim ersten Mal erlaubt man einmalig „Unbekannte Apps installieren“. Danach meldet eine Benachrichtigung „Terminus ist aktualisiert“. Auf Wunsch sucht Terminus beim Öffnen selbst (höchstens einmal am Tag); sonst fragt es GitHub nie |
| **Nur „belegt“ teilen** | Beim Teilen eines Kalenders: andere sehen, wann du keine Zeit hast, aber nicht wofür |

| **Gemeinsame Kasse** | Ausflug, WG, Kita-Kasse: Ausgaben eintragen, „Ben schuldet Mia 21,67 €“, Ausgleich mit wenigen Überweisungen. Mit IBAN gibt es einen **GiroCode**, den jede deutsche Banking-App scannt. Der Stand geht als Link in die Gruppe; wer ihn öffnet, trägt eigene Ausgaben ein und schickt zurück – Terminus führt alles zusammen |
| **Ämtchenplan** | „Müll rausbringen“ wöchentlich reihum: jede Person bekommt eine versetzte Serie mit „Zuständig“ im Familienkalender |
| **Woche als Bild** | Kalender → ⋯ → „Woche als Bild teilen“: die Woche (oder mit Personenfilter „Woche von Ben“) als Bild für die Familiengruppe oder den Status |

Alles ohne Server: Abstimmungen, Antworten, Zusagen, Listen und Kassen stecken im `#`-Teil des Links.

## Finden und Rückgängig

| Funktion | Was passiert |
|---|---|
| **Suche** | Kalender → Lupe: „Zahnarzt“, „Sommerfest“, „Mia“ – ein Jahr zurück und voraus, Treffer hervorgehoben, Serien nur einmal (nächster Termin) |
| **Als Nächstes** | In der App zeigt die Startseite, was heute und morgen ansteht, dazu offene Fristen der Woche. Ein Tipp öffnet den Termin |
| **Rückgängig** | Nach „In den Kalender“, beim Entfernen von Listeneinträgen, Ausgaben, Tickets, Karten u. a.: einige Sekunden lang „Rückgängig“ |
| **Mehrere Seiten** | Zweiseitiger Elternbrief oder Abfuhrplan: mehrere Bilder auf einmal wählen oder teilen, Terminus liest alle Seiten zusammen |

## Gemeinsam: alles an einem Ort

Der Bereich **Gemeinsam** (früher „Familie“) zeigt Kacheln statt langer Listen: Familie, Wann können alle?, Kasse, Ämtchen, Infokarte, Geschenkideen, Müll & Abos, Einrichtung. Im Einfach-Modus bleiben nur die wichtigsten. Beim ersten Start erklärt eine kurze Einführung in drei Schritten, was Terminus kann.

| Funktion | Was passiert |
|---|---|
| **Infokarte** | Kinderarzt, Allergien, Medikamente, Notfallkontakte je Person – Telefonnummern antippbar, als Link an Babysitter oder Großeltern. Mit Geburtsdatum schlägt Terminus die **U-Untersuchungen (U2–U9, J1)** als Erinnerungen vor |
| **Geschenkideen** | Ideen je Person übers Jahr sammeln (Geburtstage auch aus dem Adressbuch), jährliche Erinnerung eine Woche vorher mit den Ideen |
| **Abfuhrkalender** | Abfuhrplan fotografieren oder als PDF öffnen: Restmüll, Bio, Papier, Gelber Sack … werden Termine mit Erinnerung am Vorabend um 19 Uhr. Mit dem .ics-Link des Abfallbetriebs (Suche über Qwant) aktualisiert sich der Kalender von selbst. Eine bundesweite Schnittstelle gibt es nicht |
| **Listen-Widget** | Die gewählte Liste (z. B. Einkauf) auf dem Startbildschirm abhaken, mit Fälligkeit, Unterpunkten und Wiederholung. Tasks.org/OpenTasks-Listen liest das Widget frisch, so erscheint auch, was andere eintragen; bei lokalen Listen übernimmt Terminus die Häkchen beim nächsten Öffnen |
| **Sprachen** | Oberfläche auf Deutsch, Englisch, Türkisch, Arabisch (von rechts nach links) und Ukrainisch. Wer einen Termin-, Kalender- oder Abstimmungslink öffnet, bekommt automatisch die Sprache seines Handys. Übersetzt sind Start, Einführung, Empfangsseiten, Abstimmen und Zusagen; die übrigen Bereiche folgen |

## Pläne, Briefe, Urlaub, Tickets

| Funktion | Was passiert |
|---|---|
| **Dienstplan vom Foto** | Kürzel mit Legende („F = Frühdienst 6:00–14:00“), als Liste oder Tabelle, Nachtdienste über Mitternacht. Ohne KI |
| **Stundenplan vom Foto** | Wochentage als Spalten, Stunden als Zeilen: jedes Fach wird eine wöchentliche Serie bis zu den Sommerferien, Doppelstunden zusammengefasst, Ferien und Feiertage fallen aus |
| **Brief verstehen** | Bei jedem erkannten Text: Zusammenfassung in einfacher Sprache, was zu tun ist, wichtige Daten – auf Wunsch auf Türkisch, Arabisch, Ukrainisch, Englisch … und zum Vorlesen. Braucht die KI |
| **Brückentage** | Kalender → ⋯ → „Brückentage“: mit wie wenigen Urlaubstagen du wie viele Tage frei hast, fürs eingestellte Bundesland. Eintragen oder teilen |
| **Wallet** | Fahrkarten, Bordkarten, Eintrittskarten als PDF oder Bild ablegen, groß und mit voller Helligkeit zeigen. Ticket-PDFs landen mit einem Tipp gleichzeitig im Kalender und in der Wallet; im Termin steht dann „Ticket zeigen“. Für Tickets, die nur in der Anbieter-App gelten (z. B. Deutschlandticket), kann man die App hinterlegen und mit einem Tipp öffnen |

Feiertage berechnet die App selbst. Die Schulferien kommen von der [OpenHolidays-API](https://www.openholidaysapi.org) (offene Daten, EU-gefördert) und werden beim Build nach `www/data/ferien.json` geladen (`node scripts/ferien.mjs`), danach liegen sie offline in der App.

## Einrichtungsassistent

Beim ersten Start fragt Terminus, was du vorhast, und zeigt nur die nötigen Schritte:

- **Zettel in den Kalender:** 4 Schritte
- **Familie organisieren:** 10 Schritte
- **Unabhängig von Big Tech:** 13 Schritte, dazu eine optionale App-Liste

Jeder Schritt ist eine **Befehls-Karte**: eine kurze Erklärung, ein Code-Fenster „Was passiert“ (z. B. `Kopiere 214 Termine von: anna@gmail.com (Google) nach: „Familie“ (DAVx⁵)`) und ein Knopf **„Ausführen“**. Android fragt höchstens einmal nach, dann erkennt Terminus selbst, dass der Schritt erledigt ist.

| Schritt | Was Terminus selbst macht |
|---|---|
| Anbieter und Konto | findet die Server-Adressen und prüft Name und Passwort |
| DAVx⁵ | führt zur Installation (F-Droid, sonst Play Store) und erkennt sie |
| Verbinden | öffnet DAVx⁵ mit Server, Name und Passwort vorausgefüllt |
| Termine umziehen | kopiert Google-Termine direkt auf dem Gerät in den neuen Kalender, mit Serien, Ausnahmen und Erinnerungen, ohne Doppelte |
| Kontakte umziehen | kopiert Google-Kontakte in das DAVx⁵-Adressbuch (mit Fotos, Nummern, Adressen, Geburtstagen) |
| Google-Sync abschalten | springt direkt in die richtige Einstellung |
| Familie dazuholen | QR-Code oder Link ohne Passwort. Auf dem **iPhone** richtet ein Profil Kalender und Kontakte ein, auf **Android** führt Terminus durch den Beitritt und übernimmt Familie, Bundesland und Kalender. Oma und Opa bekommen den Einfach-Modus vorgeschlagen |
| Akku, Morgen-Überblick, Widget | je ein Tipp, Stand wird geprüft |
| Weitere Apps | Signal, Organic Maps, Thunderbird, Bitwarden … mit „✓ installiert“ oder direktem Link |

**Wiederholbar:** Jeder Schritt lässt sich jederzeit erneut ausführen, auch erledigte. **„Alles neu prüfen“** schaut direkt auf dem Handy nach, statt gespeicherten Häkchen zu vertrauen, und nennt je Schritt den Stand, z. B. „✗ 2 Google-Kalender synchronisieren noch“ oder „✓ 214 Termine im neuen Kalender“. Erreichbar über den Assistenten, die Einstellungen, „Familie“ und das Kalender-Menü („Einrichtung prüfen“).

**Leute einladen geht immer:** Der Knopf mit der Personenfigur oben öffnet sofort einen QR-Code. Kalender (alle, die DAVx⁵ synchronisiert) und Person sind wählbar, den Link gibt es auf Wunsch. Im Kalender-Menü (⋯) hat jeder teilbare Kalender seinen eigenen „Einladen“-Knopf. Ohne geteilten Kalender empfiehlt der Code einfach Terminus weiter, ein QR-Code ist also immer da.

Was Android nicht erlaubt, macht Terminus auch nicht heimlich: Apps installiert, bestätigt und meldet sich der Nutzer selbst an. Das Konto beim Anbieter legt man einmal selbst an. Der Assistent bleibt jederzeit über „Familie“ oder die Einstellungen erreichbar, auf dem Startbildschirm zeigt ein Hinweis den Stand („6 von 10 erledigt“).

## Kalender teilen: verschicken, abonnieren oder mitbearbeiten

Jeder Kalender lässt sich im Kalender-Menü (⋯ → „Teilen“) teilen. Verschickt wird immer **der ganze Kalender**, nicht einzelne Termine:

| | **Per Nachricht verschicken** | **Abo-Link über Server** | **Mitbearbeiten** |
|---|---|---|---|
| Für | Studiengang, Verein, Klasse, Kita | wie links, auch für Outlook/Google | Familie, kleines Orga-Team |
| Server nötig | **nein** | ja (Terminus-Server) | nein (Konto beim Anbieter) |
| Andere bekommen | nur diesen Kalender und nur die freigegebenen Felder | dasselbe | Zugang zum gemeinsamen Konto |
| Änderungen | per „Update senden“, ein Tipp beim Empfänger | kommen automatisch an | kommen automatisch an |
| Empfänger | Terminus (Android, Web); iPhone/Outlook einmalig als Datei | iPhone, Android (ICSx⁵), Outlook, Google | gleiches Konto |
| Beenden | Empfänger: ⋯ → „Beenden“; Absender: „Nicht mehr verschicken“ | „Link widerrufen“ | Passwort ändern |

**Datensparsam:** Titel und Zeit (mit Serien, Ausfällen und verschobenen Einzelterminen) werden immer geteilt. Ort, Notizen und Mitbringliste nur, wenn du sie anhakst. **Nie** geteilt werden „Für“, „Zuständig“, Häkchen, Erinnerungen und Gäste.

### Per Nachricht verschicken (ohne Server)

Beispiel: Die Fachschaft hat einen Kalender „Informatik WiSe 26/27“ und tippt auf „Kalender senden“. Terminus erzeugt einen Link und öffnet das Teilen-Menü; die Fachschaft schickt ihn in die Erstsemester-Gruppe (Signal, Threema, WhatsApp, E-Mail …). Wer ihn antippt, bekommt einen eigenen Kalender „Informatik WiSe 26/27“ mit allen Terminen. Ändert die Fachschaft später einen Raum, zeigt Terminus oben im Kalender „wurde geändert – Update senden“. Ein Tipp, und das Update steht in der Gruppe. Wer es antippt, hat den neuen Stand.

- **Neue Mitglieder** brauchen nur die letzte Nachricht. Jeder Link enthält den kompletten Stand, verpasste Updates sind egal.
- **Sicher:** Jedes Paket ist digital signiert (ECDSA P-256). Beim ersten Abonnieren merkt sich Terminus die Absender-Kennung (z. B. `EE42-18BA-14C6`). Updates mit anderer Kennung, veränderte Links und ältere Stände werden abgelehnt.
- **Klein:** Der Kalender wird komprimiert; ein Semester mit 20 Vorlesungsreihen und Klausuren passt in einen Link mit rund 1 300 Zeichen. Kurze Kalender gibt es zusätzlich als QR-Code.
- **Auf dem Android-Handy** legt Terminus je Abo einen eigenen, schreibgeschützten Kalender an. Ein Update ersetzt ihn komplett, die eigenen Termine bleiben unberührt. Er erscheint auch in jeder anderen Kalender-App.
- Der Signierschlüssel liegt nur auf dem Handy des Absenders und in seiner Sicherung. Wer die Sicherung auf einem neuen Handy einspielt, kann weiter Updates senden.

Technik: `#k=<Kopf>.<Inhalt>.<Signatur>`; Kopf = Kanal, Name, Absender, öffentlicher Schlüssel, Stand; Inhalt = deflate-komprimierte .ics-Datei (siehe `www/js/kanal.js`).

### Abo-Link über einen Server

Der Terminus-Server (`proxy/server.mjs`) speichert je Abo nur die freigegebene .ics-Datei unter einer zufälligen Adresse (128 Bit). Ändern und widerrufen darf nur, wer den Bearbeitungsschlüssel hat. Der bleibt auf dem Handy (und in der Sicherung), der Server kennt nur einen Hash davon. Terminus aktualisiert das Abo, sobald du in Terminus etwas änderst, und beim Öffnen der App höchstens stündlich, um Änderungen aus anderen Apps nachzuziehen. Zusätzlich gibt es „Als Kalenderdatei senden“: ein Schnappschuss, der sich nicht aktualisiert.

Server-Einstellungen: `ABO_DIR` (Speicherort, Standard `data/abo`), `PUBLIC_URL` (öffentliche Adresse, z. B. `https://terminus.beispiel.de`), `ABO_DAILY` (neue Abos pro IP und Tag, Standard 20). In der App trägt man die Adresse unter Einstellungen → „Terminus-Server für Abo-Links“ ein.

## Kalender, Aufgaben und Familie (ohne Big Tech)

Terminus ersetzt Google Kalender, ohne eigene Cloud. Synchronisiert wird über den offenen Standard **CalDAV**: Ein EU-Anbieter (mailbox.org, Posteo, Nextcloud, GMX …) speichert den Kalender, **DAVx⁵** bringt ihn auf Android-Handys, iPhones können CalDAV von Haus aus. Terminus liest und schreibt über den Android-Kalender und sieht damit alle Konten.

| Bereich | Was es kann |
|---|---|
| **Kalender** | Tag, Woche, Monat; Farben der Kalender, Feiertage und Ferien, Geburtstage aus den Kontakten, Filter nach Person, „+“ für neue Termine |
| **Termin-Details** | Mitbringliste abhaken, „Für“ und „Zuständig“ setzen, Ort in der Karten-App, teilen, löschen |
| **Aufgaben** | Fristen und Mitbringlisten aller Termine: überfällig, diese Woche, später, erledigt |
| **Familie** | Mitglieder (Kinder, Erwachsene), Familienkalender wählen, Anleitung für Android und iPhone an alle schicken |
| **Umzugshelfer** | EU-Anbieter mit Server-Adressen, DAVx⁵ einrichten, Google-Export (ZIP) oder .ics importieren, Kontakte mitnehmen, Google-Sync abschalten, Status („2 Kalender laufen noch über Google“) |
| **Widgets** | „Terminus“ mit Tabs für Termine, Aufgaben und Karten: oben Datum und Überblick, „Zettel fotografieren“ und „+“ (passend zum Tab). Tippen öffnet den Termin, das Ticket groß und hell oder hakt ab. Dazu „Heute“ (Datum und die Termine der Woche) und die Liste. Hell und dunkel in den Farben der App |
| **Sparsam** | Widgets wecken das Handy nicht: Sie zeichnen nur neu, wenn sich Kalender oder Tasks.org ändern, ein Termin beginnt oder endet oder ein neuer Tag anfängt. Geteilte Kalender werden nur hochgeladen, wenn sich etwas geändert hat |

**Wie die Familie Häkchen teilt:** Mitbringliste, „Für“ und „Zuständig“ stehen lesbar in der Terminbeschreibung (`☐ Laterne`, `Für: Mia`, `Zuständig: Papa`). Die Beschreibung wird per CalDAV an alle verteilt, und jede Kalender-App zeigt sie verständlich an. Erledigte Fristen bekommen ein „✓“ vor den Titel. So braucht es keinen eigenen Server und keine eigene Datenbank.

In der Web-Version zeigt der Kalender die gemerkten Termine. Der Import landet ebenfalls dort.

## Alltag

| Funktion | Was passiert |
|---|---|
| **Schnelleingabe** | Eine Zeile tippen oder mit dem Tastatur-Mikrofon diktieren: „Mi 16 Uhr Zahnarzt Ben“, „morgen 8:30 Elterngespräch @ Schule“, „dienstags 16 Uhr Schwimmkurs Mia bis 26.01.“. Namen aus der Familie werden zu „Für“ |
| **Morgen-Überblick** | Jeden Tag zur gewählten Uhrzeit eine Benachrichtigung: Termine von heute, offene Mitbringsachen, Fristen von heute und morgen, fällige und überfällige Aufgaben (auch aus Tasks.org). Läuft auch nach einem Neustart weiter |
| **Kalender abonnieren** | Müllabfuhr, Schule, Verein per Link (.ics/webcal). Auf Android übernimmt ICSx⁵ (Open Source, vom DAVx⁵-Team) das regelmäßige Aktualisieren |
| **Serien setzen in den Ferien aus** | Schwimmkurs oder Training fallen in den Schulferien und an Feiertagen des Bundeslands automatisch aus (als Ausnahmen der Serie, auch in anderen Kalender-Apps sichtbar) |
| **Termine bearbeiten** | Titel, Datum, Uhrzeit und Ort direkt in Terminus ändern, bei Serien wahlweise nur diesen Termin oder alle; einzelne Serientermine absagen |
| **Einfach-Modus** | Große Schrift, nur „Erfassen“ und „Heute“, etwa für Oma und Opa |
| **Sicherung** | Personen, Familie, gemerkte Termine und Einstellungen als Datei sichern und auf einem neuen Handy einlesen (ohne API-Schlüssel) |
| **App-Sperre** | Fingerabdruck oder Display-Sperre beim Öffnen und nach einer Minute im Hintergrund |

## Personen einladen

Auf jeder Terminkarte öffnet der Knopf mit der Personenfigur die Auswahl. Woher die Kontakte kommen:

- **Adressbuch des Handys** (App): Darin stehen die Kontakte aller synchronisierten Konten, also Google, Samsung und auch GMX, Web.de, Posteo oder mailbox.org, wenn sie per CardDAV eingebunden sind (z. B. mit der Open-Source-App DAVx⁵).
- **vCard-Import** (App und Web): Thunderbird: Adressbuch → Exportieren → vCard. GMX/Web.de: Adressbuch → Kontakte exportieren → vCard.
- **Adresse eintippen**: wird für das nächste Mal gemerkt.

„Einladung senden“ öffnet das eigene Mailprogramm mit allen Empfängern, einem Einladungstext und dem Termin-Link. In der App hängt zusätzlich eine Kalenderdatei an. Ist in den Einstellungen die eigene E-Mail hinterlegt, ist das eine echte Kalendereinladung: Outlook, Thunderbird oder Gmail zeigen dann Zusagen und Absagen an. Die Mail geht von der eigenen Adresse raus, Terminus selbst verschickt nichts.

## Drei Arten der Erkennung

Die Texterkennung läuft immer auf dem Handy. Mit KI geht danach nur der erkannte Text an ein kleines Modell (Ministral 8B), ein paar hundert Zeichen statt eines Fotos. Das geht schnell über Mobilfunk und kostet wenig. Nur wenn auf dem Foto kaum Text zu erkennen ist (Handschrift), geht das Bild an ein größeres Modell. Das lässt sich in den Einstellungen abschalten.

| Modus | Datenschutz | Qualität | Kosten |
|---|---|---|---|
| **Ohne KI**: Tesseract-Texterkennung auf dem Gerät plus deutsche Regeln für Datum, Fristen und Wiederholungen | nichts verlässt das Gerät | gut bei gedruckten, geraden Zetteln | 0 € |
| **Terminus-Server**: der Betreiber stellt die KI bereit (Mistral oder eigenes Modell) | nur der erkannte Text geht an den Server und an Mistral, nichts wird gespeichert | sehr gut, auch Chats und ungewöhnliche Formate | Bruchteile eines Cents pro Zettel |
| **Eigener Schlüssel / eigenes Modell**: in den Einstellungen | je nach Anbieter | sehr gut | je nach Anbieter |

## Android-App installieren (Test-Version)

1. Auf dem Handy <https://github.com/baum97/terminus/releases/latest> öffnen und unter „Assets“ `terminus.apk` antippen. Direkter Link zur neuesten Version: <https://github.com/baum97/terminus/releases/latest/download/terminus.apk>. Jeder Merge auf `main` wird automatisch ein eigenes Release mit APK, die Änderungen stehen im Release-Text.
2. Die APK auf dem Handy öffnen und „Installation aus unbekannten Quellen“ für den Browser bzw. Dateimanager erlauben.
3. Neue Versionen installiert Terminus danach selbst: Einstellungen → „Nach neuer Version suchen“ → „Jetzt aktualisieren“. Die Daten bleiben erhalten.

## Web-Version

Die Web-Version wird bei jeder Änderung in `www/` automatisch auf GitHub Pages veröffentlicht: https://baum97.github.io/terminus/

Einmalig nötig: im Repo unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ auswählen.

## Server mit KI

Voraussetzung: Node.js 18 oder neuer, keine weiteren Abhängigkeiten.

```bash
# Nur Erkennung auf dem Gerät
npm start

# Mit KI über Mistral (Schlüssel von console.mistral.ai)
MISTRAL_API_KEY=dein-schluessel npm start

# Mit eigenem Modell, z. B. Ollama (ollama pull mistral-small3.2)
LLM_URL=http://localhost:11434/v1/chat/completions LLM_MODEL=mistral-small3.2 npm start
```

Danach http://localhost:8080 öffnen. Modelle: `LLM_TEXT_MODEL` für Text (Standard `ministral-8b-latest`) und `LLM_MODEL` für Fotos (Standard `mistral-small-latest`). Weitere Einstellungen: `PORT`, `DAILY_LIMIT` (Fotos pro IP und Tag, Standard 30) und `CORS_ORIGINS` (Standard: die Android-App).

Damit auch die Android-App den Server nutzt, die Adresse in `www/js/config.js` bei `serverUrl` eintragen. Für den Betrieb eignet sich ein kleiner Server bei einem deutschen Anbieter (Hetzner, netcup) mit Caddy als Reverse Proxy für HTTPS.

## Selbst bauen

```bash
npm install
npm test
npm start               # Entwicklung: www/ direkt, ohne Build
npm run start:dist      # gebaute Fassung (wie in der App) unter http://localhost:8080
npm run android:build   # baut dist/ und die APK; braucht Android SDK und Java 21
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

**Leichtgewicht:** `npm run build` bündelt und verkleinert den Code nach `dist/` (esbuild). Selten genutzte Bereiche (Kasse, Wallet, Abstimmungen, Assistent, Übersetzungen, QR-Codes, PDF-Leser …) laden erst beim ersten Gebrauch. Gemessen auf einem gedrosselten Handy (4× langsamere CPU, 1,6 Mbit/s): Start in rund 1 Sekunde, 92 KB statt 577 KB, 13 statt 57 Dateien. Der eigene Server liefert komprimiert (gzip) aus.

**Bedienqualität:** Die Zurück-Taste schließt Fenster und geht Ansicht für Ansicht zurück. Löschen geht sofort, mit „Rückgängig“. Geprüft mit axe-core gegen WCAG 2.2 AA (inkl. Größe der Tippflächen) in hellem und dunklem Design: keine Verstöße.

## Aufbau

```
www/                      Web-App, wird auch in die Android-App gepackt
  js/app.js               Ablauf und Ansichten
  js/parse.js             Erkennung ohne KI (deutsche Datums-, Zeit-, Orts- und Mitbring-Regeln)
  js/llm.js               KI-Anbindung (OpenAI-kompatibel: Mistral, Ollama, vLLM, …)
  js/ocr.js               Texterkennung auf dem Gerät (Tesseract, liegt in www/vendor/)
  js/ics.js               Kalenderdatei und Google-Link
  js/share.js             Termin-Links, WhatsApp, E-Mail, Einladungstext
  js/contacts.js          vCard-Import und Kontaktliste
  js/holidays.js          Feiertage (berechnet) und Schulferien
  js/hub.js               Kalender, Aufgaben, Familie, Umzugshelfer
  js/calendar.js          Einträge vereinheitlichen, Serien aufklappen, Geburtstage
  js/desc.js              gemeinsame Angaben in der Terminbeschreibung
  js/icsimport.js         .ics-Import mit Zeitzonen
  js/unzip.js             ZIP-Leser für den Google-Export
  js/quick.js             Schnelleingabe
  js/backup.js            Sicherung
  js/setup.js             Einrichtungsassistent und Beitritt
  js/setupdata.js         Anbieter, App-Empfehlungen, Beitrittslinks, iPhone-Profil
  js/abo.js               Kalender teilen, Abo-Seite, automatisches Aktualisieren
  js/aboexport.js         Abo-Datei mit Feldauswahl
  js/kanal.js             Kalender-Pakete: komprimieren, signieren, prüfen
  js/kanalui.js           Kalender per Nachricht senden, empfangen, Update-Hinweis
  js/dokument.js          E-Mails (.eml) und Bahntickets lesen
  js/pdf.js               PDFs lesen (pdf.js, liegt in www/vendor/)
  js/umfrage.js           Terminfindung und Zusagen: Links kodieren, auszählen
  js/umfrageui.js         Abstimmen, Ergebnisse, Zusagen
  js/listen.js            Listen: Schnelleingabe, Unterpunkte, Fälligkeit, Zettel, Text, Link
  js/listenui.js          Listen über Tasks.org/OpenTasks oder lokal
  js/update.js            Versionsprüfung gegen GitHub-Releases (nur auf Knopfdruck)
  js/ablauf.js            Ablauf-Wächter: Vorlauf, Kündigungsfristen
  js/ablaufui.js          Ablauf-Wächter im Aufgaben-Bereich
  js/unterwegs.js         Fahrzeit über OpenStreetMap-Dienste
  js/plan.js              Dienstpläne und Stundenpläne lesen
  js/aemtchen*.js         Ämtchenplan (reihum)
  js/kasse*.js            Gemeinsame Kasse, Ausgleich, GiroCode
  js/bruecken*.js         Brückentage-Planer
  js/wallet*.js           Wallet (IndexedDB auf dem Gerät)
  js/wochenbild.js        Woche als Bild
  js/hubui.js             Bereich „Gemeinsam“ mit Kacheln
  js/nav.js               Zurück-Taste und Verlauf
  js/ask.js               Rückfragen im App-Stil
  js/qr.js                QR-Bibliothek bei Bedarf laden
  js/i18n.js              Übersetzungen (de, en, tr, ar, uk)
  js/muell.js             Abfuhrkalender lesen
  js/infokarte*.js        Infokarte und U-Untersuchungen
  js/geschenke*.js        Geschenkideen
  datenschutz.html        Datenschutzerklärung (vor Veröffentlichung Namen eintragen)
  data/ferien.json        Schulferien, beim Build erzeugt
  js/native.js            Brücke zur Android-App
  js/config.js            öffentliche Adressen (Web-Version, Server)
android/                  Android-Projekt (Capacitor)
  …/TerminusPlugin.java   Teilen-Menü, Kalender lesen/schreiben, Adressbuch, Geburtstage, Einladungs-Mail
  …/HubWidget.java        Startbildschirm-Widget mit Tabs (Termine, Aufgaben, Karten)
  …/TerminusWidget.java   Startbildschirm-Widget: Heute
  …/WidgetService.java    Zeilen der Widget-Listen; WidgetData.java liest Kalender, Liste, Wallet
  …/Widgets.java          Neu zeichnen ohne Wecken (WidgetSync: Änderungen, WidgetTick: Tageswechsel)
  …/MorningBrief.java     Morgen-Überblick (Wecker, Neustart, Benachrichtigung)
  …/ListWidget.java       Startbildschirm-Widget: Liste zum Abhaken
  …/Tasks.java            Listen über die OpenTasks-Schnittstelle (Tasks.org, OpenTasks)
  …/Setup.java            Umzug von Kalendern und Kontakten auf dem Gerät, Zugangsprüfung
docs/VEROEFFENTLICHEN.md  Anleitung: Schlüssel, Release, F-Droid, Play Store, Rechtliches, Server
fastlane/                 Store-Texte (F-Droid, IzzyOnDroid, Play Store)
Dockerfile                optionaler Server als Container
docs/ROADMAP.md           Merkzettel für spätere Ausbaustufen (Listen über VTODO)
proxy/server.mjs          Server: liefert die Web-App aus, reicht KI-Anfragen weiter, hostet Kalender-Abos
proxy/abo.mjs             Speicher für Abo-Links (zufällige Adressen, Bearbeitungsschlüssel als Hash)
scripts/ferien.mjs        lädt die Schulferien aller Bundesländer
scripts/build.mjs         baut dist/ (gebündelt, verkleinert, Offline-Liste)
scripts/version.mjs       Versionsnummer: <Basis aus package.json>.<Zahl der Commits>
scripts/release-notes.mjs Release-Text aus den Commit-Nachrichten
.github/workflows/        APK bauen, Web-Version veröffentlichen
```

## Bekannte Grenzen

- Die APK ist mit einem öffentlichen Test-Schlüssel signiert. Für Play Store und F-Droid braucht es einen eigenen, geheimen Schlüssel.
- **iPhone**: Die Web-Version kann nicht im iOS-Teilen-Menü erscheinen. Dort Screenshot machen und in Terminus „Bild oder Screenshot“ wählen.
- **WhatsApp** öffnet sich mit fertiger Nachricht, absenden muss man selbst.
- **Per Nachricht verschickte Kalender** aktualisieren sich erst, wenn man das Update antippt. iPhone-Nutzer ohne Terminus bekommen nur einen Schnappschuss als Datei; für automatische Updates dort braucht es einen Abo-Link über einen Server.
- Die Erkennung ohne KI kann keine Handschrift lesen, versteht keine relativen Angaben wie „nächsten Freitag“ und übersetzt nicht.
- Feiertage einzelner Gemeinden (z. B. Fronleichnam in Teilen Sachsens) fehlen.

## Nächste Schritte

1. Veröffentlichung: Schritt-für-Schritt-Anleitung in [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md)
2. Test auf echten Handys (Listen über Tasks.org, Spracheingabe, geteilte PDFs)
3. Mailversand mit echter Einladung über einen EU-Mailanbieter
4. Unterstützung per Spende (Liberapay, Open Collective) oder Pro-Funktionen für Vereine und Kitas

## Lizenz

Terminus steht unter der [EUPL-1.2](LICENSE). Mitgelieferte Bibliotheken: Tesseract und tesseract.js (Apache-2.0), Capacitor (MIT), qrcode-generator von Kazuhiko Arase (MIT), siehe `www/vendor/`.
