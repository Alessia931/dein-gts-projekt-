# Dein GTS Projekt

Statische Website für die GTS-Projektwahl. Schüler*innen können je Halbjahr
drei Projektwünsche abgeben; Lehrkräfte verwalten Angebote und Zuteilungen im
geschützten Dashboard.

## Supabase einrichten

1. Die Schul-IT richtet Microsoft/Azure unter **Supabase → Authentication →
   Providers** ein und beschränkt die Entra-Anwendung auf den Schul-Mandanten.
   Client-ID und Client-Secret gehören nur in Supabase, niemals in diese Website.
2. Unter **Authentication → URL Configuration** die Website-Adresse als Site
   URL und Redirect URL eintragen. Für GitHub Pages ist sie
   `https://alessia931.github.io/dein-gts-projekt-/`.
3. Den vollständigen Inhalt von `supabase/schema.sql` im Supabase SQL Editor
   ausführen. Das Skript erstellt bzw. migriert `projects` und
   `projekt_wuensche`, richtet Semester, Projektstatus und Kapazitäten ein und
   aktiviert Row Level Security. Vorhandene Klassenstufen werden einmalig von
   6–9 auf 5–8 umgestellt; die voreingestellten Projekte werden aktualisiert.
   Das Skript muss nach Änderungen erneut
   ausgeführt werden, um die Datenbank auf den aktuellen Stand zu bringen.
4. `supabase-config.js` muss die Project URL und den **publishable** key genau
   dieses Projekts enthalten. Diese Werte dürfen im Browser stehen. Niemals den
   `service_role`-Key oder ein Microsoft-App-Secret veröffentlichen.
5. Die Schul-IT muss Lehrkräften vertrauenswürdig `app_metadata.role = teacher`
   zuweisen. Die Rolle darf nicht aus bearbeitbaren Benutzermetadaten oder aus
   einem Formular stammen. Konten mit dieser vertrauenswürdig gesetzten Rolle
   können sich mit ihrer eingerichteten Authentifizierung anmelden und Projekte
   verwalten sowie Schülerdaten lesen; die Datenbank prüft den Zugriff
   zusätzlich zur Website-Oberfläche mit RLS.
6. Prüfen: Projektlisten sind öffentlich nur für freigegebene aktive Projekte
   lesbar. Schülerkonten können nur die eigenen Wünsche lesen und bearbeiten.
   Anonyme Testeinträge sind nur einfügbar, nicht lesbar oder änderbar.
   Lehrkräfte sollten beide Halbjahre, Projektfreigabe, Zuteilung und CSV-Export
   testen.

## Funktionen

- Wahl-Enddatum und dynamische Schuljahresanzeige werden oben in `app.js` über
  `CONFIG.votingDeadline` verwaltet. Das Formular wird nach diesem Datum
  automatisch geschlossen; das Schuljahr wechselt jeweils im August.
- Schüler*innen geben Name, Klasse und drei Wünsche ohne Passwort ab. Diese
  öffentlichen Einträge sind nur einfügbar und können von Schüler*innen nicht
  gelesen oder geändert werden. Die Namens-/Klassenprüfung verhindert gleiche
  Mehrfacheinträge, verifiziert aber nicht die Identität; die Schul-IT sollte
  deshalb den Wahl-Link schützen oder eine verifizierte Schüleranmeldung
  einrichten, bevor echte personenbezogene Daten gesammelt werden.
- Projektvorschläge können ebenfalls ohne Konto übermittelt werden; Name und
  Klasse der vorschlagenden Person werden zur schulischen Prüfung gespeichert.
  Das Enddatum steht zentral in `CONFIG.votingDeadline` in `app.js`. Der
  Wahlstatus muss zusätzlich in `gts_settings` geöffnet sein; das Enddatum
  allein ändert den Supabase-Status nicht.
- Der Verwaltungsbereich wird nur bei aktiver Supabase-Session und
  vertrauenswürdiger `app_metadata.role = teacher` angezeigt. Lehrkräfte können
  sich abmelden und das Schülerwahlformular mit ihrem eigenen Konto testen.
  Dafür muss die Schul-IT dieses aktualisierte Schema erneut ausführen.
- Lehrkräfte können Projekte anlegen, aktivieren/deaktivieren, Kapazitäten
  bearbeiten, Vorschläge freigeben oder ablehnen, Wünsche je Halbjahr ansehen,
  Räume/Treffpunkte hinterlegen, Wahlzeiträume öffnen/schließen, Teilnehmende
  zuteilen und Projektlisten als CSV herunterladen.
- Die automatische Zuteilung berücksichtigt Erst-, Zweit- und Drittwünsche
  nacheinander, hält die Kapazität ein und lässt bestehende manuelle Zuteilungen
  unangetastet. Weitere manuelle Änderungen bleiben möglich. CSV-Exporte sind
  Excel-kompatibel (UTF-8-BOM) und enthalten Teilnehmerlisten je Projekt sowie
  eine nach Klasse sortierte Gesamtliste; das Dashboard zeigt Wahlzahlen nach
  Klasse.
- Das Dashboard erstellt druckfertige Klassen- und Projektlisten, kopiert
  Tabellen für Word/E-Mail, zeigt einen druckbaren QR-Code, ermöglicht
  Lehrer-Nachträge und bietet einen geschützten Schuljahres-Reset.
- Zuteilungen und Kapazitätsgrenzen werden auch in der Datenbank geprüft, um
  unberechtigte Änderungen und Überbelegung zu verhindern.
- Fotos und Videos, die über die Projektkarten ausgewählt werden, sind nur
  lokale Vorschauen im aktuellen Browser und werden nicht auf Supabase
  gespeichert.

Die anonyme INSERT-Richtlinie kann Spam und erfundene Namen nicht verhindern.
Für echte Schülerdaten sollte die Schule eine geprüfte Schüleridentität sowie
angemessene Datenschutz- und Missbrauchsbegrenzungen einrichten. Klassenstufen
und Namen aus einem Browserformular sind keine verifizierte Schülerliste.
Das Löschen nach Abschluss erfolgt durch eine Lehrkraft im Dashboard über
„Schuljahr zurücksetzen“; es gibt keine automatische zeitgesteuerte Löschung.

## Vorschau

`index.html` direkt öffnen oder mit einem statischen Webserver bereitstellen.
GitHub Pages veröffentlicht aus dem Stammverzeichnis des `main`-Branches.
