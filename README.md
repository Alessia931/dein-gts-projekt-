# Dein GTS Projekt

Eine statische Vorschau-Seite für GTS-Projektangebote und Schülerwünsche.

## Einrichtung: Supabase und Microsoft-Schulkonten

Die Schüler*innen-Anmeldung kann mit Microsoft/Azure-Konto oder im
anmeldefreien **Testmodus** abgesendet werden. Sie speichert Name,
Klassenstufe, drei Erstwünsche, Begründung und den Wunsch fürs zweite Halbjahr.
Die Tabelle `projekt_wuensche` enthält dafür zusätzlich `user_id`,
`klassenstufe`, die drei Erstwunsch-Spalten und `updated_at`. Angemeldete
Einträge sind pro Azure-Konto beschränkt. Testmodus-Einträge haben keine
`user_id`, können nicht durch Schüler*innen abgerufen oder bearbeitet werden,
und sind für Projektbetreiber*innen der Datenbank sichtbar. Anonyme Einträge
werden öffentlich akzeptiert; verwende den Modus nur für freigegebene Tests,
nicht für echte Schülerdaten.

1. Die Schul-IT erstellt ein Supabase-Projekt und richtet unter
   **Authentication → Providers → Azure** die Microsoft-Anmeldung ein. Die
   Microsoft Entra-Anwendung muss auf den Schul-Mandanten beschränkt sein. Die
   angezeigte Supabase-Callback-URL (`https://<project-ref>.supabase.co/auth/v1/callback`)
   muss als Redirect URI in der Entra-Anwendung eingetragen werden. Client-ID und
   Client-Secret gehören nur in die Supabase-Dashboard-Einstellungen, nie in die
   Website.
2. Unter **Authentication → URL Configuration** die Site URL und erlaubte
   Redirect-URL auf
   `https://alessia931.github.io/school-project-registration/` setzen.
3. `supabase/schema.sql` einmal im Supabase SQL Editor ausführen. Das richtet
   den Projektkatalog, die Tabelle `projekt_wuensche` und Row Level Security
   (RLS) ein. Angemeldete Azure-Nutzer können nur ihren eigenen Datensatz
   lesen oder ändern. Anonyme Besucher können ausschließlich neue Datensätze
   ohne `user_id` einfügen. Anonyme Besucher können keine Datensätze lesen,
   bearbeiten oder löschen.
   Die Klassenstufe wird in diesem Grundgerüst vom Schülerformular übermittelt.
   Vor einem echten Schulbetrieb muss die Schul-IT Klassenstufen aus einer
   geprüften Schülerliste serverseitig zuordnen; Browser-Eingaben allein sind
   dafür keine verlässliche Berechtigungsquelle.
4. `supabase-config.js` enthält die angegebene Projekt-URL und den
   **publishable** key. Prüfe im Supabase-Dashboard unter **Project Settings →
   API**, dass diese Projekt-URL genau zu diesem Projekt gehört. Supabase URLs
   haben normalerweise das Format `https://<project-ref>.supabase.co`; falls
   `https://supabase.co` nur die allgemeine Website ist, ersetze sie durch die
   dort angezeigte Project URL. Publishable keys werden im Browser verwendet;
   **niemals** den `service_role`-Key oder ein Microsoft-App-Secret in die
   Website oder ins Repository schreiben.
5. Die anonyme INSERT-Richtlinie ermöglicht öffentlichen Zugriff auf das
   Absenden. Sie kann Spam und erfundene Namen nicht verhindern. Für echte
   Schülerdaten erst die Freigabe der Schul-IT und eine geeignete
   Missbrauchsbegrenzung ergänzen. Teste anonymes Einfügen sowie den
   ausgeschlossenen Lesezugriff und teste angemeldetes Speichern mit Azure.

Die echte Lehreransicht für gespeicherte Schülerwünsche ist absichtlich nicht
freigeschaltet. Schule und IT müssen erst festlegen, wie Lehrkräfte zuverlässig
erkannt und autorisiert werden. Die öffentliche Lehrer-Demo zeigt nur erfundene
Beispieldaten.

## Demo-Hinweise

- Projektbeschreibungen, Klassenstufen, freie Plätze und Lehrer-Demodaten sind Beispiele.
- Ohne Supabase-Projektkonfiguration werden keine Projektwünsche gespeichert.
- Anonyme Testeinträge lassen sich nicht durch das Formular abrufen oder ändern.
- Ausgewählte Fotos und Videos werden nur lokal im aktuellen Browser angezeigt; sie werden nicht hochgeladen.

## Lokale Vorschau

`index.html` direkt im Browser öffnen oder einen einfachen statischen Webserver verwenden.

Die statische Website wird über GitHub Pages aus dem `main`-Branch und dem Stammverzeichnis veröffentlicht.
