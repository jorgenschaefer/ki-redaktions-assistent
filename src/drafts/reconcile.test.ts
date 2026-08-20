import { describe, expect, it } from 'vitest'
import type { Suggestion } from '@/suggestions/suggestion'
import {
  blockTypeChanged,
  bold,
  bulletList,
  deleted,
  documentOf,
  heading,
  inserted,
  paragraph,
  text,
} from '@/suggestions/test-documents'
import { editorSchema } from '@/editor/extensions'
import type { EditorDocument } from '@/editor/document'
import type { Thread } from '@/threads/thread'
import { reconcile } from './reconcile'

const angelegt = new Date('2026-08-19T10:00:00Z')

function documentJSON(...blocks: Parameters<typeof documentOf>): EditorDocument {
  return documentOf(...blocks).toJSON()
}

/** Ein Anker im Text: dieselbe Marke wie im Editor, nur von Hand gesetzt. */
function anchored(value: string, threadId: string) {
  return editorSchema.text(value, [editorSchema.marks.threadAnchor.create({ threadId })])
}

function pending(id: string): Suggestion {
  return { id, reason: 'Genauer.', status: 'pending', createdAt: angelegt, decision: null }
}

function accepted(id: string): Suggestion {
  return {
    ...pending(id),
    status: 'accepted',
    decision: { kind: 'delete', deletedText: 'pflege' },
  }
}

function threadWith(...suggestions: Suggestion[]): Thread {
  return { id: 't1', quotedText: 'Baum', createdAt: angelegt, messages: [], suggestions }
}

describe('offene Vorschlagszeile ohne Auszeichnung', () => {
  it('wird beim Laden gelöscht', () => {
    const reconciled = reconcile(documentJSON(paragraph(text('Baumpflege'))), [
      threadWith(pending('s1')),
    ])

    expect(reconciled.threads[0].suggestions).toEqual([])
    expect(reconciled.changed).toBe(true)
  })
})

describe('offener Blockart-Vorschlag', () => {
  /** Er trägt als einziger keine Marke — wer nur nach Marken sucht, löscht ihn beim Laden. */
  it('überlebt, obwohl er nur ein Attribut trägt', () => {
    const suggestions = [pending('s1')]

    const reconciled = reconcile(documentJSON(blockTypeChanged('s1', text('Baumpflege'))), [
      threadWith(...suggestions),
    ])

    expect(reconciled.threads[0].suggestions).toEqual(suggestions)
    expect(reconciled.changed).toBe(false)
  })
})

describe('Auszeichnung ohne Zeile', () => {
  it('wird aus dem Dokument genommen, ohne den Text anzutasten', () => {
    const withMarkup = documentJSON(
      paragraph(text('Baum'), deleted('pflege', 's9'), inserted('betrieb', 's9')),
    )

    const reconciled = reconcile(withMarkup, [threadWith()])

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflegebetrieb'))))
    expect(reconciled.changed).toBe(true)
  })

  it('nimmt auch das Attribut eines Blockart-Vorschlags fort', () => {
    const reconciled = reconcile(documentJSON(blockTypeChanged('s9', text('Baumpflege'))), [
      threadWith(),
    ])

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflege'))))
    expect(reconciled.changed).toBe(true)
  })
})

describe('entschiedene Vorschlagszeile', () => {
  /** Sie bleibt als Protokoll stehen, auch wenn im Dokument nichts mehr von ihr steht. */
  it('bleibt ohne Auszeichnung erhalten', () => {
    const suggestions = [accepted('s1')]

    const reconciled = reconcile(documentJSON(paragraph(text('Baum'))), [threadWith(...suggestions)])

    expect(reconciled.threads[0].suggestions).toEqual(suggestions)
    expect(reconciled.changed).toBe(false)
  })

  it('verliert ihre etwa noch vorhandene Auszeichnung im Dokument', () => {
    const reconciled = reconcile(
      documentJSON(paragraph(text('Baum'), deleted('pflege', 's1'))),
      [threadWith(accepted('s1'))],
    )

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflege'))))
    expect(reconciled.threads[0].suggestions).toEqual([accepted('s1')])
    expect(reconciled.changed).toBe(true)
  })
})

describe('Auszeichnung ohne Kennung', () => {
  /**
   * Sie gehört zu nichts: keine Zeile kann sie je beanspruchen, und keine Karte sie
   * entscheiden. Bliebe sie stehen, stünde durchgestrichener Text für immer im Dokument.
   */
  it('wird aus dem Dokument genommen', () => {
    const orphanMark = editorSchema.text('pflege', [
      editorSchema.marks.deletion.create({ suggestionId: null, quotedText: 'pflege' }),
    ])

    const reconciled = reconcile(documentJSON(paragraph(text('Baum'), orphanMark)), [threadWith()])

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflege'))))
    expect(reconciled.changed).toBe(true)
  })

  it('nimmt auch ein unvollständiges Blockart-Attribut fort', () => {
    const incomplete = editorSchema.nodes.paragraph.create(
      { blockTypeChange: { suggestionId: 's1', to: 'heading2' } },
      text('Baumpflege'),
    )

    const reconciled = reconcile(documentJSON(incomplete), [threadWith(pending('s1'))])

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflege'))))
    expect(reconciled.changed).toBe(true)
  })

  /**
   * Die Auszeichnung geht, die Zeile muss mit: was im Dokument nicht mehr steht, ist keine
   * offene Zeile mehr. Blieb sie stehen, zeigte die Seitenleiste eine Karte, deren Textstelle
   * gelöscht ist — und der nächste Ladevorgang räumte sie erst auf. Zwei gleiche Ladevorgänge
   * ergäben dann Verschiedenes.
   */
  it('nimmt die offene Zeile mit dem unvollständigen Attribut fort', () => {
    const incomplete = editorSchema.nodes.paragraph.create(
      { blockTypeChange: { suggestionId: 's1', to: 'heading2' } },
      text('Baumpflege'),
    )

    const once = reconcile(documentJSON(incomplete), [threadWith(pending('s1'))])
    const twice = reconcile(once.doc, once.threads)

    expect(once.threads[0].suggestions).toEqual([])
    expect(twice.changed).toBe(false)
  })
})

describe('Threads', () => {
  /**
   * Der wichtigste Fall: `threadAnchor` ist eine Auszeichnung wie die anderen, trägt aber die
   * Thread- statt der Vorschlagskennung. Wer beide gegeneinander abgleicht, streift beim
   * ersten Laden jeden Anker ab — und kein Thread hätte danach noch eine Stelle.
   */
  it('behält einen Thread mit Anker unverändert', () => {
    const withAnchor = documentJSON(paragraph(text('Baum'), anchored('pflege', 't1')))

    const reconciled = reconcile(withAnchor, [threadWith()])

    expect(reconciled.doc).toEqual(withAnchor)
    expect(reconciled.threads).toEqual([threadWith()])
    expect(reconciled.changed).toBe(false)
  })

  /** Ein Thread ohne Anker hat seine Stelle verloren — gelöscht wird er deswegen nie. */
  it('behält einen Thread ohne Anker', () => {
    const reconciled = reconcile(documentJSON(paragraph(text('Baumpflege'))), [threadWith()])

    expect(reconciled.threads).toEqual([threadWith()])
    expect(reconciled.changed).toBe(false)
  })

  it('nimmt einen Anker ohne Thread-Zeile aus dem Dokument', () => {
    const reconciled = reconcile(
      documentJSON(paragraph(text('Baum'), anchored('pflege', 't9'))),
      [threadWith()],
    )

    expect(reconciled.doc).toEqual(documentJSON(paragraph(text('Baumpflege'))))
    expect(reconciled.changed).toBe(true)
  })
})

describe('ein zweiter Ladevorgang', () => {
  it('findet nichts mehr zu bereinigen', () => {
    const inconsistent = documentJSON(
      paragraph(text('Baum'), deleted('pflege', 's9'), inserted('betrieb', 's1')),
    )
    const threads = [threadWith(pending('s1'), accepted('s2'), pending('s3'))]

    const once = reconcile(inconsistent, threads)
    const twice = reconcile(once.doc, once.threads)

    expect(once.changed).toBe(true)
    expect(twice.changed).toBe(false)
    expect(twice).toEqual({ ...once, changed: false })
  })
})

describe('das Schema, mit dem das Dokument wieder entsteht', () => {
  /** Kursiv ist die einzige Marke ohne Baustein — sie kommt sonst in keiner Vorlage vor. */
  function italic(value: string) {
    return editorSchema.text(value, [editorSchema.marks.italic.create()])
  }

  /**
   * Es ist dasselbe, aus dem der Editor entsteht. Belegt an einem Dokument, das jede Blockart
   * und jede Textmarke des Editors trägt, statt am Vergleich zweier Schema-Objekte: eine
   * zweite Extension-Liste, der eine davon fehlt, käme durch jede andere Vorlage hier
   * hindurch und fiele erst beim Laden eines echten Drafts auf. Die Vorschlagsmarken selbst
   * stehen schon in den Vorlagen darüber.
   */
  it('kennt jede Blockart und jede Textmarke, die der Editor anbietet', () => {
    const everything = documentJSON(
      heading(2, text('Baumpflege')),
      paragraph(text('Die '), bold('Pflege'), text(' geht '), italic('weiter')),
      bulletList(paragraph(text('Erster Punkt')), paragraph(text('Zweiter Punkt'))),
    )

    const reconciled = reconcile(everything, [])

    expect(reconciled.doc).toEqual(everything)
    expect(reconciled.changed).toBe(false)
  })
})
