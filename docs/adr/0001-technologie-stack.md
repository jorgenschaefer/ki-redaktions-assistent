# ADR-0001: Technologie-Stack

**Status:** Angenommen · 2026-08-18 · **richtiggestellt 2026-08-20** · **Anbieter gewechselt 2026-08-20**
**Kontext:** die abgelöste erste Spezifikation (gelöscht, siehe Nachtrag)

> **Nachtrag 2026-08-20 — Versionsangabe und Begründung auf das Gebaute richtiggestellt.**
> Die Entscheidung selbst gilt unverändert; berichtigt sind zwei Angaben, die auf dieses
> Repository nie zutrafen. Die Entscheidungstabelle nannte „Vercel AI SDK v5“ — installiert
> ist `ai@7`, seit die Abhängigkeit überhaupt existiert. Und das offizielle
> `@anthropic-ai/sdk` war unter anderem deshalb verworfen worden, weil das Vercel-SDK
> „`streamText` + `tools` + `useChat` genau die Streaming-Chat-Mechanik mitbringt, die wir
> sonst von Hand bauen“ — keines der drei kommt im Code vor.

> **Nachtrag 2026-08-20 — Anbieter auf OpenAI gewechselt.**
> Anders als der Nachtrag darüber ist das **keine Richtigstellung, sondern eine neue
> Entscheidung**: die KI-Zeile und die Modellzeile der Tabelle nennen jetzt `@ai-sdk/openai`
> und `gpt-5`. Der Grund ist kein fachlicher — für dieses Projekt steht ein OpenAI-Schlüssel
> zur Verfügung und keiner von Anthropic, und ein Modell, das man nicht aufrufen kann, ist
> keine Wahl. Die Struktur der Entscheidung bleibt unberührt, und genau darauf war sie
> gebaut: der Wechsel kostete zwei Produktionsdateien, weil das Modell ein Argument ist und
> kein Import quer durch den Vorschlagsweg. `src/ai/test-models.ts` blieb unangetastet.

> **Nachtrag 2026-12-28 — Next.js auf Version 16 gehoben.**
> Die Entscheidung gilt unverändert; die Tabelle nennt die neue Hauptversion. Next baut jetzt
> mit Turbopack statt mit webpack.

## Kontext

Greenfield-Projekt. Naheliegend ist ein verbreiteter Stack aus Next.js und TypeScript; Abweichungen davon werden begründet.

Zwei Rahmenbedingungen dominieren:

- **Erwarteter Aufwand: 2–3 fokussierte Tage.** Jede Stunde, die in Infrastruktur statt in den Kern und das Produktgefühl fließt, ist eine verlorene Stunde.
- **Lokal startbar.** Wer das Repository klont, soll ohne Zusatzwerkzeuge starten können.

Abweichungen vom empfohlenen Stack kosten Begründungsaufwand gegenüber der Prüfung. Dieser Aufwand lohnt sich nur, wo er etwas einbringt.

## Entscheidung

| Ebene | Wahl |
|---|---|
| Anwendung | Next.js 16, App Router, TypeScript |
| Styling | Tailwind v4 auf eigenen Tokens; Radix-Primitive für den Dialog |
| Persistenz | Prisma mit SQLite (Datei) |
| KI | Vercel AI SDK v7 (`ai`) mit `@ai-sdk/openai` v4 |
| Modell | `gpt-5`, überschreibbar über die Umgebungsvariable `AI_MODEL` |
| Tests | Vitest für das Vorschlags-Modul und die Repository-Schicht, React Testing Library für die Oberfläche — kein Playwright |

Der Rich-Text-Editor ist bewusst nicht Teil dieser Entscheidung — siehe [ADR-0002](0002-editor-tiptap-prosemirror.md).

## Betrachtete Alternativen

**Postgres statt SQLite.** Verworfen. Postgres bedeutet Docker oder eine lokale Serverinstallation und damit einen Aufbau-Schritt vor dem ersten Start. SQLite ist eine Datei; `npm install && npx prisma migrate dev && npm run dev` genügt. Für genau einen lokalen Nutzer ohne Nebenläufigkeit gibt Postgres nichts zurück.

**Offizielles `openai`-SDK statt Vercel AI SDK.** Ernsthaft erwogen. Das offizielle SDK gibt mehr Kontrolle über Tool-Use, Thinking-Konfiguration und Streaming-Details. Verworfen, weil zwei Dinge es tragen, die wir tatsächlich benutzen. Erstens die **strukturierte Ausgabe**: `Output.object` führt die Antwort am Rand durch dasselbe Zod-Schema wie jede andere Fremdeingabe, statt sie von Hand zu zerlegen. Zweitens der **austauschbare Anbieter**: weil das Modell ein Argument ist, hängt der ganze Vorschlagsweg im Test an einem `MockLanguageModelV4` statt an einem echten Aufruf. Die Streaming-Chat-Mechanik des SDK ist ausdrücklich **kein** Grund — die Entscheidung lautet **ein Aufruf, kein Streaming**, und es gibt genau einen Modellaufruf: `generateText`.

**shadcn/ui vollständig übernehmen.** Verworfen. Es liefert schnell viel, aber mit einer sofort wiedererkennbaren Standardästhetik. Wir übernehmen die Radix-Primitiven darunter — Zugänglichkeit und Fokusverwaltung sind gelöste Probleme, die niemand nachbauen sollte — und gestalten alles Sichtbare auf eigenen Tokens.

**Kein Framework / reines React + Vite.** Verworfen. Wir brauchen Serverrouten für das Laden und Speichern der Drafts einschließlich des serverseitigen `reconcile` und später für die KI-Aufrufe (der API-Key darf den Server nicht verlassen) (siehe [ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)). Next.js liefert beides ohne eigene Serverkonfiguration.

## Konsequenzen

- **SQLite kennt keine parallelen Schreiber.** Für einen lokalen Einzelnutzer irrelevant. Ein späterer Mehrbenutzerbetrieb wäre ein Datenbankwechsel — durch Prisma weitgehend mechanisch, aber kein Nulltarif.
- **Das Vercel AI SDK ist eine Abstraktionsschicht über der OpenAI-API.** Wo wir ein Provider-Feature brauchen, das es nicht durchreicht, gibt es zwei Auswege: `providerOptions.openai` für Durchreichungen, oder für einen einzelnen Aufruf direkt auf das offizielle SDK gehen. Das ist bewusst in Kauf genommen und kein Grund, die Abstraktion vorsorglich zu meiden.
- **`gpt-5` ist das Standardmodell**, weil die Qualität deutscher Formulierungsvorschläge das Produkt ist. `AI_MODEL` erlaubt der Prüfung, auf ein günstigeres Modell zu wechseln, ohne Code anzufassen.
- **Der API-Key wird zwingend vorausgesetzt**; es gibt keinen Demo-Modus. Begründung und Absicherung gehören zu Spec 002 und stehen in den bekannten Einschränkungen der README. In Spec 001 gibt es keine KI, also auch keinen Key.
