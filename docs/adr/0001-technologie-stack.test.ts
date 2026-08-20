import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

/**
 * Ein Entscheidungsprotokoll, das andere Hauptversionen nennt als die installierten, ist die
 * einzige Quelle, die ein Leser für die Absicht hat — und sie widerspräche dem Gebauten. Von
 * Hand fällt das niemandem auf: eine Aktualisierung der Abhängigkeit fasst das Dokument nicht an.
 */
describe('ADR-0001 über den Technologie-Stack', () => {
  it.each([
    { dependency: 'ai', named: /Vercel AI SDK v(\d+)/ },
    { dependency: '@ai-sdk/anthropic', named: /`@ai-sdk\/anthropic` v(\d+)/ },
  ])('nennt dieselbe Hauptversion von „$dependency“, die installiert ist', async ({
    dependency,
    named,
  }) => {
    const packageJson = JSON.parse(await repoFile('package.json'))

    expect(named.exec(await aiDecisionRow())?.[1]).toBe(majorOf(packageJson.dependencies[dependency]))
  })
})

/**
 * Gelesen wird allein die Zeile der Entscheidungstabelle. Über das ganze Dokument gesucht,
 * fände die Suche auch die alte Fassung, die der Nachtrag zitiert, und meldete den Nachtrag
 * als Fehler.
 */
async function aiDecisionRow(): Promise<string> {
  const row = /^\| KI \|.*$/m.exec(await repoFile('docs/adr/0001-technologie-stack.md'))?.[0]

  if (!row) throw new Error('ADR-0001 hat keine KI-Zeile in der Entscheidungstabelle')

  return row
}

/** `^7.0.70` wird zu `7`. Nennt die Zeile gar keine Version, scheitert der Vergleich — so gehört es. */
function majorOf(range: string): string {
  return range.replace(/^\D*/, '').split('.')[0]
}

/** Die Namen sind vom Wurzelverzeichnis aus gelesen; diese Datei liegt zwei Ebenen darunter. */
async function repoFile(name: string): Promise<string> {
  return readFile(new URL(`../../${name}`, import.meta.url), 'utf8')
}
