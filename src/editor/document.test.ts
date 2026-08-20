import { readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  conformingEditorDocumentSchema,
  createEmptyDocument,
  transferableDocument,
} from './document'
import { editorSchema } from './extensions'

afterEach(() => vi.restoreAllMocks())

describe('leeres Dokument', () => {
  it('ist unter dem geteilten Schema gültig und enthält keinen Text', () => {
    const document = editorSchema.nodeFromJSON(createEmptyDocument())

    expect(document.type.name).toBe('doc')
    expect(document.textContent).toBe('')
    expect(document.check()).toBeUndefined()
  })

  it('entsteht aus dem Schema, nicht aus geschriebenem JSON', async () => {
    const source = await readFile(new URL('./document.ts', import.meta.url), 'utf8')

    expect(source).toMatch(/editorSchema/)
    expect(source).not.toMatch(/'doc'|"doc"/)
  })
})

describe('Dokument auf dem Schreibweg', () => {
  it('nimmt an, was das geteilte Schema hergibt — samt Auszeichnungen', () => {
    const marked = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { blockTypeChange: { suggestionId: 's1', from: 'paragraph', to: 'heading2' } },
          content: [
            {
              type: 'text',
              marks: [{ type: 'deletion', attrs: { suggestionId: 's2', quotedText: 'Baum' } }],
              text: 'Baum',
            },
          ],
        },
      ],
    }

    expect(conformingEditorDocumentSchema.safeParse(createEmptyDocument()).success).toBe(true)
    expect(conformingEditorDocumentSchema.safeParse(marked).success).toBe(true)
  })

  it('weist eine Knotenart zurück, die das Schema nicht kennt', () => {
    const foreign = { type: 'doc', content: [{ type: 'blockquote' }] }

    const parsed = conformingEditorDocumentSchema.safeParse(foreign)

    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0].message).toBe('Das Dokument passt nicht zum Editor-Schema.')
  })

  /**
   * `nodeFromJSON` allein baut auch Kinder, die an dieser Stelle nicht stehen dürfen. Ließe man
   * sie durch, stürbe nicht dieser Weg, sondern später der Ladeweg.
   */
  it('weist einen Inhalt zurück, den das Schema an dieser Stelle nicht zulässt', () => {
    const misplaced = { type: 'doc', content: [{ type: 'text', text: 'ohne Absatz' }] }

    expect(conformingEditorDocumentSchema.safeParse(misplaced).success).toBe(false)
  })

  /**
   * Geprüft wird an einer Projektion: die Grobprüfung reicht jedes unbekannte Feld durch, und
   * `nodeFromJSON` sieht nur, was es kennt. Zurückgegeben gehört deshalb, was das Schema
   * daraus macht — sonst stünde in der Spalte, was der Browser geschickt hat, mitsamt
   * Feldern, die keine Regel je wieder zu Gesicht bekommt.
   */
  it('gibt das Dokument in der Gestalt des Schemas zurück, nicht die rohe Nutzlast', () => {
    const raw = {
      type: 'doc',
      unbekannt: 'dazu',
      content: [
        {
          type: 'paragraph',
          unbekannt: 42,
          content: [
            {
              type: 'text',
              text: 'Baum',
              marks: [
                { type: 'deletion', attrs: { suggestionId: 's1', quotedText: 'Baum', extra: 'y' } },
              ],
            },
          ],
        },
      ],
    }

    const parsed = conformingEditorDocumentSchema.parse(raw)

    expect(parsed).toEqual(editorSchema.nodeFromJSON(raw).toJSON())
    expect(JSON.stringify(parsed)).not.toContain('unbekannt')
    expect(JSON.stringify(parsed)).not.toContain('extra')
  })

  /**
   * Die Prüfung sagt nur, *dass* das Dokument nicht passt — der Grund steckt in dem, was
   * ProseMirror wirft, und ohne diese Zeile verschwindet er im Fang. Am Aufrufer kommt
   * schlicht `{ ok: false }` an, und im Zugriffsprotokoll steht ein POST mit Status 200.
   */
  it('schreibt den Grund ins Protokoll, statt ihn zu verschlucken', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

    conformingEditorDocumentSchema.safeParse({ type: 'doc', content: [{ type: 'blockquote' }] })

    expect(logged.mock.calls.flat().join(' ')).toContain('blockquote')
  })

  it('weist zurück, was gar kein Dokument ist', () => {
    expect(conformingEditorDocumentSchema.safeParse({ type: 'paragraph' }).success).toBe(false)
    expect(conformingEditorDocumentSchema.safeParse('kein Dokument').success).toBe(false)
  })
})

describe('Dokument auf dem Weg zum Server', () => {
  /** Ein Dokument, dessen Knoten und Marken durchweg Attribute tragen. */
  const marked = editorSchema.nodeFromJSON({
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: {
          level: 2,
          blockTypeChange: { suggestionId: 's1', from: 'paragraph', to: 'heading2' },
        },
        content: [
          {
            type: 'text',
            marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
            text: 'Baumpflege',
          },
        ],
      },
    ],
  })

  /**
   * Der Grund, aus dem es diesen Weg gibt: ProseMirror legt jedes Attributobjekt mit
   * `Object.create(null)` an. React hält so eines nicht für gewöhnlich und ersetzt es beim
   * Aufruf einer Server Action durch einen Verweis, der serverseitig bei jedem Zugriff wirft.
   */
  it('bekommt von ProseMirror Attribute ohne Prototyp', () => {
    const fromProseMirror = marked.toJSON()

    expect(Object.getPrototypeOf(fromProseMirror.content[0].attrs)).toBeNull()
  })

  it('gibt jedes Attributobjekt mit gewöhnlichem Prototyp zurück', () => {
    const transferable = transferableDocument(marked.toJSON())

    expect(withoutPrototype(transferable)).toEqual([])
  })

  it('lässt den Inhalt, wie er war', () => {
    const fromProseMirror = marked.toJSON()

    expect(transferableDocument(fromProseMirror)).toEqual(fromProseMirror)
  })
})

/** Die Pfade zu allen Objekten, die keinen gewöhnlichen Prototyp haben. */
function withoutPrototype(value: unknown, path = 'doc'): string[] {
  if (typeof value !== 'object' || value === null) return []
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => withoutPrototype(item, `${path}[${index}]`))
  }

  const here = Object.getPrototypeOf(value) === Object.prototype ? [] : [path]

  return here.concat(
    Object.entries(value).flatMap(([key, item]) => withoutPrototype(item, `${path}.${key}`)),
  )
}
