---
id: 02
status: todo
depends_on: [01]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Drafts anlegen und auflisten

## Satisfies
- **US-1.1** – Liste mit Titel, Zielformat, relativer Zeitangabe, nach letzter Änderung sortiert
- **US-1.2** – Empty State ohne Drafts
- **US-2.1** – Anlegen mit Titel und Zielformat, danach steht die Editor-Seite
- **US-2.2** – leerer Titel wird am Feld abgewiesen
- **US-2.3** – Zielformat ist danach unveränderlich
- **C-13** – die neuen Endpunkte validieren ihre Eingabe
- **C-16** – die Listenseite funktioniert ab 1024 px

## Preconditions
- Ticket 01 hat Gerüst, Tokens, Bedienelemente und die geteilte Extension-Liste angelegt.

## Touches
- Das Prisma-Schema aus Ticket 01, das sein erstes Modell bekommt.

## Provides
- Das `Draft`-Aggregat mit Titel, Zielformat und Dokumentfeld, samt Datenzugriff zum Anlegen und Lesen. Ein neuer Draft bekommt sein leeres Dokument **aus dem geteilten Schema erzeugt**, nicht als handgeschriebenes Literal.
- **Die Endpunktform** — Next.js Server Actions als Controller, mit Zod-Validierung an der Grenze —, die jedes weitere Ticket für seine eigenen Endpunkte übernimmt.
- Den Kopfbereich der Editor-Seite mit Zielformat-Badge und Titelfeld. Ticket 03 macht ihn bearbeitbar, Ticket 12 hängt den Zeichenzähler an, Ticket 13 den Speicherstatus.
- Die Editor-Route je Draft, die den Draft serverseitig lädt und eine leere Textfläche zeigt — die Fläche für Ticket 12 und den Ladeweg für Ticket 11.

## Out of scope
- Umbenennen und Löschen. Ticket 03.
- Der Editor. Ticket 12.
- Threads, Nachrichten und Vorschläge im Datenmodell. Ticket 11.
- Zielformat nachträglich ändern — zurückgestellt; das Feld hat keine Bedienfläche.
- Ein Dokument-Thread beim Anlegen. ADR-0004 sieht ihn vor, die Non-Goals schließen ihn aus: er ist die KI-Oberfläche und gehört zu Spec 002.

## Verification
- **US-1.3** — dass die geöffnete Seite Dokument, Threads **und Vorschläge** zeigt — ist bewusst in Ticket 17 beansprucht. Vor der Seitenleiste gibt es nichts, wogegen sich das prüfen ließe.
